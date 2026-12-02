"""히브리어 구약 성경(SQLite) 만들기 — 낱말마다 원형(스트롱 번호)·문법 분석이 붙은 히브리어 본문

사용:  python build_hebrew.py               → 인터넷에서 받아서 hebrew_bible.db 생성
       python build_hebrew.py 받은폴더       → 이미 받은 파일로 생성 (폴더 안에 wlc/*.xml, HebrewStrong.xml)

출처 데이터
  - 본문·원형·문법: Open Scriptures Hebrew Bible (OSHB) — https://github.com/openscriptures/morphhb
      Westminster Leningrad Codex 본문은 퍼블릭 도메인, 원형·문법 분석은 CC BY 4.0
  - 사전: OSHB HebrewLexicon 의 HebrewStrong.xml — https://github.com/openscriptures/HebrewLexicon
      Strong's 사전 본문은 퍼블릭 도메인, 파일은 CC BY 4.0
  - 한국어 뜻: hebrew_glosses_ko.tsv (이 앱을 위해 새로 작성, 자주 나오는 낱말 위주)

히브리어 성경은 장·절 나눔이 영어/한국어 성경과 조금 다른 곳이 있습니다(시편 표제, 말라기 4장 등).
OSHB 의 VerseMap.xml 로 KJV(=개역한글) 장·절 번호에 맞춰 저장하므로 book_order·chapter·verse 로
krv_bible.db, kjv_bible.db 와 바로 JOIN 됩니다. 원래 히브리어 성경 번호는 verse_map 테이블에 있습니다.
"""
import re
import sqlite3
import sys
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "hebrew_bible.db"
GLOSS_TSV = ROOT / "hebrew_glosses_ko.tsv"
WLC_URL = "https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/{}.xml"
LEX_URL = "https://raw.githubusercontent.com/openscriptures/HebrewLexicon/master/HebrewStrong.xml"

# (OSIS 코드, 히브리어 이름, 한글 읽기) — 개역한글 순서(book_order 1~39)
BOOKS = [
    ("Gen", "בְּרֵאשִׁית", "베레쉬트"), ("Exod", "שְׁמוֹת", "셰모트"), ("Lev", "וַיִּקְרָא", "바이크라"),
    ("Num", "בְּמִדְבַּר", "베미드바르"), ("Deut", "דְּבָרִים", "데바림"), ("Josh", "יְהוֹשֻׁעַ", "예호슈아"),
    ("Judg", "שֹׁפְטִים", "쇼프팀"), ("Ruth", "רוּת", "루트"), ("1Sam", "שְׁמוּאֵל א", "셰무엘 1"),
    ("2Sam", "שְׁמוּאֵל ב", "셰무엘 2"), ("1Kgs", "מְלָכִים א", "멜라킴 1"), ("2Kgs", "מְלָכִים ב", "멜라킴 2"),
    ("1Chr", "דִּבְרֵי הַיָּמִים א", "디브레 하야밈 1"), ("2Chr", "דִּבְרֵי הַיָּמִים ב", "디브레 하야밈 2"),
    ("Ezra", "עֶזְרָא", "에즈라"), ("Neh", "נְחֶמְיָה", "네헤므야"), ("Esth", "אֶסְתֵּר", "에스테르"),
    ("Job", "אִיּוֹב", "이요브"), ("Ps", "תְּהִלִּים", "테힐림"), ("Prov", "מִשְׁלֵי", "미쉴레"),
    ("Eccl", "קֹהֶלֶת", "코헬레트"), ("Song", "שִׁיר הַשִּׁירִים", "쉬르 하쉬림"), ("Isa", "יְשַׁעְיָהוּ", "예샤야후"),
    ("Jer", "יִרְמְיָהוּ", "이르메야후"), ("Lam", "אֵיכָה", "에카"), ("Ezek", "יְחֶזְקֵאל", "예헤즈켈"),
    ("Dan", "דָּנִיֵּאל", "다니엘"), ("Hos", "הוֹשֵׁעַ", "호셰아"), ("Joel", "יוֹאֵל", "요엘"),
    ("Amos", "עָמוֹס", "아모스"), ("Obad", "עֹבַדְיָה", "오바드야"), ("Jonah", "יוֹנָה", "요나"),
    ("Mic", "מִיכָה", "미카"), ("Nah", "נַחוּם", "나훔"), ("Hab", "חֲבַקּוּק", "하바쿡"),
    ("Zeph", "צְפַנְיָה", "체판야"), ("Hag", "חַגַּי", "학가이"), ("Zech", "זְכַרְיָה", "제카르야"),
    ("Mal", "מַלְאָכִי", "말아키"),
]
NS = {"o": "http://www.bibletechnologies.net/2003/OSIS/namespace"}
SEP = {"x-maqqef": "־", "x-sof-pasuq": "׃", "x-paseq": "׀"}   # 낱말 뒤에 붙는 표시


def fetch(src_dir, rel, url):
    if src_dir:
        return (Path(src_dir) / rel).read_bytes()
    print("받는 중:", url)
    with urllib.request.urlopen(url, timeout=120) as r:
        return r.read()


def strip_ns(tag):
    return tag.rsplit("}", 1)[-1]


def lemma_number(lemma):
    """'c/d/776' → 776, '1254 a' → 1254, 'b/7225' → 7225 (마지막 조각이 낱말의 원형)"""
    m = re.search(r"(\d+)\s*[a-z]?\s*\+?$", (lemma or "").split("/")[-1].strip())
    return int(m.group(1)) if m else None


def load_versemap(raw):
    """히브리어(WLC) 장·절 → KJV 장·절. 한 절이 둘로 나뉜 곳(!a/!b)은 앞부분 기준으로 통째로 옮김"""
    root = ET.fromstring(raw)
    mp = {}
    for v in root.iter():
        if strip_ns(v.tag) != "verse":
            continue
        w, k = v.get("wlc"), v.get("kjv")
        wb, wk = w.split("!")[0], k.split("!")[0]
        if w.endswith("!b") and wb in mp:          # 뒷부분 조각은 앞에서 이미 정함
            continue
        mp.setdefault(wb, wk)
    return mp


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    vmap = load_versemap(fetch(src, "wlc/VerseMap.xml", WLC_URL.format("VerseMap")))

    if OUT.exists():
        OUT.unlink()
    con = sqlite3.connect(OUT)
    con.executescript("""
    CREATE TABLE books(
      book_order INTEGER PRIMARY KEY,   -- krv_bible.db 와 같은 번호 (1~39, 구약만)
      osis       TEXT NOT NULL,         -- OSIS 코드 (Gen, Exod …)
      name_he    TEXT NOT NULL,         -- 히브리어 이름
      name_he_ko TEXT NOT NULL          -- 히브리어 이름 한글 읽기
    );
    CREATE TABLE words(
      id         INTEGER PRIMARY KEY,   -- 성경 순서대로
      book_order INTEGER NOT NULL REFERENCES books(book_order),
      chapter    INTEGER NOT NULL,      -- 개역한글/KJV 장 번호
      verse      INTEGER NOT NULL,      -- 개역한글/KJV 절 번호
      word_no    INTEGER NOT NULL,      -- 절 안에서 몇 번째 낱말
      text       TEXT NOT NULL,         -- 히브리어 (모음·강세 부호 포함, '/' 는 접두어·어미 경계)
      after      TEXT NOT NULL,         -- 뒤에 붙는 것: ' ' 띄어쓰기, '־' 막헤프, '׃' 절 끝
      strong     INTEGER,               -- 원형의 스트롱 번호 → lexicon.strong
      lemma      TEXT,                  -- OSHB 원형 표기 (예: c/d/776 = 접속사+관사+776)
      morph      TEXT                   -- OSHB 문법 코드 (예: HVqp3ms = 히브리어 동사 칼 완료 3인칭 남성 단수)
    );
    CREATE INDEX idx_words_ref ON words(book_order, chapter, verse);
    CREATE INDEX idx_words_strong ON words(strong);
    CREATE TABLE lexicon(
      strong INTEGER PRIMARY KEY,       -- 스트롱 번호 (H 를 뺀 숫자)
      lemma  TEXT NOT NULL,             -- 사전형 히브리어
      xlit   TEXT,                      -- 로마자 표기
      pron   TEXT,                      -- 영어식 발음 표기
      pos    TEXT,                      -- 품사 (n-m 남성명사, v 동사 …)
      lang   TEXT,                      -- heb 히브리어 / arc 아람어 / x-pn 고유명사
      def    TEXT,                      -- 영어 뜻 (Strong's)
      usage  TEXT,                      -- KJV 번역에 쓰인 말
      ko     TEXT,                      -- 한국어 뜻 (hebrew_glosses_ko.tsv)
      count  INTEGER NOT NULL DEFAULT 0 -- 구약에 나오는 횟수
    );
    CREATE TABLE verse_map(             -- 히브리어 성경과 장·절 번호가 다른 곳
      book_order INTEGER, chapter INTEGER, verse INTEGER,   -- 개역한글/KJV 번호
      wlc_chapter INTEGER, wlc_verse INTEGER,               -- 히브리어 성경 번호
      PRIMARY KEY(book_order, chapter, verse)
    );
    """)

    rows, vmap_rows, seen_ref = [], [], set()
    for order, (osis, name_he, name_ko) in enumerate(BOOKS, 1):
        con.execute("INSERT INTO books VALUES (?,?,?,?)", (order, osis, name_he, name_ko))
        root = ET.fromstring(fetch(src, f"wlc/{osis}.xml", WLC_URL.format(osis)))
        for v in root.iterfind(".//o:verse", NS):
            wid = v.get("osisID")
            kid = vmap.get(wid, wid)
            _, ch, vs = kid.split(".")
            ch, vs = int(ch), int(vs)
            _, wch, wvs = wid.split(".")
            if (order, ch, vs) not in seen_ref and (int(wch), int(wvs)) != (ch, vs):
                vmap_rows.append((order, ch, vs, int(wch), int(wvs)))
            seen_ref.add((order, ch, vs))
            n = 0
            # 절 안의 낱말(w)과 표시(seg)를 순서대로. 난외 읽기(note 안의 qere)는 건너뜀
            for el in v:
                tag = strip_ns(el.tag)
                if tag == "w":
                    n += 1
                    rows.append([order, ch, vs, n, "".join(el.itertext()).strip(), " ",
                                 lemma_number(el.get("lemma")), el.get("lemma"), el.get("morph")])
                elif tag == "seg" and rows and rows[-1][0] == order and rows[-1][3] and n:
                    t = el.get("type")
                    if t in SEP:
                        rows[-1][5] = SEP[t]
        print(f"{order:2} {osis:5} 완료")

    # 한 절이 여러 히브리어 절에서 온 경우 번호를 다시 매김
    last, k = None, 0
    for r in rows:
        key = tuple(r[:3])
        k = k + 1 if key == last else 1
        last = key
        r[3] = k
    con.executemany("INSERT INTO words(book_order,chapter,verse,word_no,text,after,strong,lemma,morph) "
                    "VALUES (?,?,?,?,?,?,?,?,?)", rows)
    con.executemany("INSERT OR IGNORE INTO verse_map VALUES (?,?,?,?,?)", vmap_rows)

    # 사전
    counts = Counter(r[6] for r in rows if r[6])
    ko = {}
    if GLOSS_TSV.exists():
        for line in GLOSS_TSV.read_text(encoding="utf-8").splitlines():
            if line.strip() and not line.startswith("#"):
                parts = line.split("\t")
                if len(parts) >= 2 and parts[0].strip().isdigit():
                    ko[int(parts[0])] = parts[-1].strip()
    lex = ET.fromstring(fetch(src, "HebrewStrong.xml", LEX_URL))
    lex_rows = []
    for e in lex:
        if strip_ns(e.tag) != "entry":
            continue
        num = int(e.get("id")[1:])
        w = next((c for c in e if strip_ns(c.tag) == "w"), None)
        meaning = next((c for c in e if strip_ns(c.tag) == "meaning"), None)
        usage = next((c for c in e if strip_ns(c.tag) == "usage"), None)
        text = lambda el: re.sub(r"\s+", " ", "".join(el.itertext())).strip() if el is not None else ""
        lang = w.get("{http://www.w3.org/XML/1998/namespace}lang") if w is not None else None
        lex_rows.append((num, (w.text or "").strip() if w is not None else "", w.get("xlit") if w is not None else None,
                         w.get("pron") if w is not None else None, w.get("pos") if w is not None else None, lang,
                         text(meaning), text(usage), ko.get(num), counts.get(num, 0)))
    con.executemany("INSERT OR REPLACE INTO lexicon VALUES (?,?,?,?,?,?,?,?,?,?)", lex_rows)
    con.commit()
    con.execute("VACUUM")
    nw = con.execute("SELECT COUNT(*) FROM words").fetchone()[0]
    nv = con.execute("SELECT COUNT(*) FROM (SELECT DISTINCT book_order, chapter, verse FROM words)").fetchone()[0]
    nko = con.execute("SELECT COUNT(*) FROM lexicon WHERE ko IS NOT NULL").fetchone()[0]
    cov = con.execute("SELECT SUM(count) FROM lexicon WHERE ko IS NOT NULL").fetchone()[0] or 0
    con.close()
    print(f"{OUT.name} 생성 완료: 39권 {nv:,}절, 낱말 {nw:,}개, 사전 {len(lex_rows):,}개 "
          f"(한국어 뜻 {nko}개 = 본문 낱말의 {cov / nw:.0%})")


if __name__ == "__main__":
    main()
