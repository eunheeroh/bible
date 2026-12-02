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
    build_nt(con, src, rows)
    con.commit()
    con.execute("VACUUM")
    nw = con.execute("SELECT COUNT(*) FROM words").fetchone()[0]
    nv = con.execute("SELECT COUNT(*) FROM (SELECT DISTINCT book_order, chapter, verse FROM words)").fetchone()[0]
    nko = con.execute("SELECT COUNT(*) FROM lexicon WHERE ko IS NOT NULL").fetchone()[0]
    cov = con.execute("SELECT SUM(count) FROM lexicon WHERE ko IS NOT NULL").fetchone()[0] or 0
    con.close()
    print(f"{OUT.name} 생성 완료: 구약 39권 {nv:,}절, 낱말 {nw:,}개, 사전 {len(lex_rows):,}개 "
          f"(한국어 뜻 {nko}개 = 본문 낱말의 {cov / nw:.0%})")


# ---------- 신약: 델리치(Franz Delitzsch) 히브리어 번역 ----------
# eBible.org 'heb' (Public Domain) 의 USFM. 모음 부호가 없는 본문이라, 낱말마다 구약 원문에서
# 철자(자음)가 같은 낱말을 찾아 원형·문법·모음 붙인 꼴을 '추정'해 붙입니다.
NT_URL = "https://ebible.org/Scriptures/heb_usfm.zip"
NT_BOOKS = [  # (USFM 코드, 히브리어 이름, 한글 읽기) — book_order 40~66
    ("MAT", "מַתַּי", "마타이"), ("MRK", "מַרְקוֹס", "마르코스"), ("LUK", "לוּקָס", "루카스"),
    ("JHN", "יוֹחָנָן", "요하난"), ("ACT", "מַעֲשֵׂי הַשְּׁלִיחִים", "마아세 하셸리힘"),
    ("ROM", "אֶל־הָרוֹמִיִּים", "엘 하로미임"), ("1CO", "אֶל־הַקּוֹרִנְתִּיִּים א", "엘 하코린티임 1"),
    ("2CO", "אֶל־הַקּוֹרִנְתִּיִּים ב", "엘 하코린티임 2"), ("GAL", "אֶל־הַגָּלָטִיִּים", "엘 하갈라티임"),
    ("EPH", "אֶל־הָאֶפֶסִיִּים", "엘 하에페시임"), ("PHP", "אֶל־הַפִּילִפִּיִּים", "엘 하필리피임"),
    ("COL", "אֶל־הַקּוֹלָסִיִּים", "엘 하콜로시임"), ("1TH", "אֶל־הַתַּסְלוֹנִיקִים א", "엘 하테살로니킴 1"),
    ("2TH", "אֶל־הַתַּסְלוֹנִיקִים ב", "엘 하테살로니킴 2"), ("1TI", "אֶל־טִימוֹתִיּוֹס א", "엘 티모티오스 1"),
    ("2TI", "אֶל־טִימוֹתִיּוֹס ב", "엘 티모티오스 2"), ("TIT", "אֶל־טִיטוֹס", "엘 티토스"),
    ("PHM", "אֶל־פִילִימוֹן", "엘 필리몬"), ("HEB", "אֶל־הָעִבְרִים", "엘 하이브림"),
    ("JAS", "יַעֲקֹב", "야아코브"), ("1PE", "פֶּטְרוֹס א", "페트로스 1"), ("2PE", "פֶּטְרוֹס ב", "페트로스 2"),
    ("1JN", "יוֹחָנָן א", "요하난 1"), ("2JN", "יוֹחָנָן ב", "요하난 2"), ("3JN", "יוֹחָנָן ג", "요하난 3"),
    ("JUD", "יְהוּדָה", "예후다"), ("REV", "הַחִזָּיוֹן", "하히자욘"),
]
NT_MOVE = {(47, 13, 14): (47, 13, 13)}     # 개역한글은 고후 13:12~13 을 한 절로 합쳐 번호가 하나 적음
POINTS_RE = re.compile(r"[֑-ׇ]")  # 모음·강세 부호 (마켑 ־ U+05BE, 소프 파숙 ׃ U+05C3 포함)
ACCENT_RE = re.compile(r"[֑-ֽ֯׀׃ׅׄ]")   # 강세 부호만 (모음은 남김)
# 접두어(붙여 쓰는 짧은 낱말): 글자 → (OSHB 원형 코드, 문법 코드, 모음 붙인 꼴)
NT_PREFIX = {"ו": ("c", "C", "וְ"), "ה": ("d", "Td", "הַ"), "ב": ("b", "R", "בְּ"), "כ": ("k", "R", "כְּ"),
             "ל": ("l", "R", "לְ"), "מ": ("m", "R", "מִ"), "ש": ("s", "Tr", "שֶׁ")}


NT_SUFFIX = [  # (대명사 어미, 인칭 코드) — 긴 것부터. '' = 어미 없음
    ("יכם", "2mp"), ("יהם", "3mp"), ("ינו", "1cp"), ("יהן", "3fp"), ("כם", "2mp"), ("הם", "3mp"), ("כן", "2fp"),
    ("נו", "1cp"), ("יו", "3ms"), ("יך", "2ms"), ("ך", "2ms"), ("ם", "3mp"), ("ו", "3ms"), ("י", "1cs"),
    ("", ""),
]
NT_GLOSS_TSV = ROOT / "hebrew_nt_glosses_ko.tsv"
FINALS = str.maketrans("ךםןףץ", "כמנפצ")


def finals(s):
    """끝 글자 꼴(ך ם ן ף ץ)을 보통 꼴로 — 어미를 뗀 뒤에도 사전형과 비교할 수 있게"""
    return s.translate(FINALS)


def nt_extra(con):
    """hebrew_nt_glosses_ko.tsv: 구약에 없는 신약 낱말(9001~)을 사전에 넣고, 신약 철자 → 스트롱 번호 연결.
    칸: 번호 · 사전형 · 신약 철자들(쉼표) · 품사 · 한국어 뜻"""
    out = []
    if not NT_GLOSS_TSV.exists():
        return out
    for line in NT_GLOSS_TSV.read_text(encoding="utf-8").splitlines():
        p = [x.strip() for x in line.split("\t")]
        if len(p) < 5 or not p[0].isdigit():
            continue
        num, lemma, stems, pos, ko = int(p[0]), p[1], [s.strip() for s in p[2].split(",") if s.strip()], p[3], p[4]
        if num > 9000:
            con.execute("INSERT OR REPLACE INTO lexicon(strong, lemma, pos, lang, def, usage, ko, count) "
                        "VALUES (?,?,?,?,?,?,?,0)", (num, lemma, pos or None, "nt", "", "", ko))
        elif ko:
            con.execute("UPDATE lexicon SET ko=COALESCE(ko, ?) WHERE strong=?", (ko, num))
        out.append((num, lemma, stems + ([cons(lemma)] if num > 9000 else [])))
    return out


def cons(s):
    """자음만 (모음·강세·'/' 를 뺌)"""
    return POINTS_RE.sub("", s).replace("/", "")


def nt_verses(raw_zip, krv_refs):
    """USFM → {(book_order, 장, 절): 본문}. 두 절을 합친 표시 ]b-a[ 는 지우고,
    대괄호로 덧붙은 절 '[ (Romans 7:26) … ]' 은 개역한글에 그 절이 있으면 그 자리로, 없으면 앞 절에 이어 붙임"""
    import io
    import zipfile
    codes = [b[0] for b in NT_BOOKS]
    out = {}
    with zipfile.ZipFile(io.BytesIO(raw_zip)) as z:
        for name in z.namelist():
            if not name.endswith(".usfm"):
                continue
            t = z.read(name).decode("utf-8-sig")
            m = re.search(r"^\\id (\S+)", t, re.M)
            if not m or m.group(1) not in codes:
                continue
            b = 40 + codes.index(m.group(1))
            ch = 0
            for line in t.splitlines():
                cm = re.match(r"\\c (\d+)", line)
                if cm:
                    ch = int(cm.group(1))
                    continue
                vm = re.match(r"\\v (\d+)\S* (.*)", line)
                if not vm:
                    continue
                vs, text = int(vm.group(1)), vm.group(2)
                text = re.sub(r"\]\d+-\d+\[", " ", text)
                extra = re.search(r"\[\s*\(([^)]*?)(\d+):(\d+)\)\s*(.*?)\]", text)
                if extra:
                    text = text[:extra.start()]
                    ref = (b, int(extra.group(2)), int(extra.group(3)))
                    if ref in krv_refs:
                        out[ref] = extra.group(4)
                    else:
                        text += " " + extra.group(4)
                key = NT_MOVE.get((b, ch, vs), (b, ch, vs))
                if cons(text).strip() or key not in out:
                    out[key] = (out.get(key, "") + " " + text).strip() if key in NT_MOVE.values() else text
    return out


def build_nt(con, src, ot_rows):
    """신약 히브리어 번역을 nt_words 에 넣음 (구약과 같은 모양 + pointed, match 칸)"""
    try:
        raw = fetch(src, "heb_usfm.zip", NT_URL)
    except Exception as e:  # 신약 없이도 구약은 쓸 수 있게
        print("신약 히브리어 번역을 받지 못해 건너뜀:", e)
        return
    con.execute("""CREATE TABLE nt_words(
      id INTEGER PRIMARY KEY, book_order INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
      word_no INTEGER NOT NULL,
      text    TEXT NOT NULL,   -- 델리치 번역 본문 그대로(모음 없음). '/' 는 추정한 접두어·어미 경계
      after   TEXT NOT NULL,   -- ' ' 띄어쓰기, '־' 막헤프, '׃' 절 끝
      strong  INTEGER, lemma TEXT, morph TEXT,   -- 구약에서 철자가 같은 낱말로 추정한 원형·문법 (없으면 NULL)
      pointed TEXT,            -- 추정한 모음 붙인 꼴 (구약에 나오는 꼴)
      match   INTEGER NOT NULL -- 0 못 찾음, 1 구약에 같은 철자, 2 접두어를 떼고 찾음, 3 사전형으로, 4 동사 어근으로
    )""")
    con.execute("CREATE INDEX idx_nt_ref ON nt_words(book_order, chapter, verse)")
    # 구약의 철자(자음) → 가장 많이 나오는 분석
    stats = {}
    for r in ot_rows:
        k = cons(r[4])
        if k:
            stats.setdefault(k, Counter())[(r[4], r[6], r[7], r[8])] += 1
    best = {k: c.most_common(1)[0][0] for k, c in stats.items()}

    def analyse(tok):
        hit = by_lexicon(tok, over, [("", "")], ("ים", "ות"))   # 신약 낱말 사전에 적은 철자가 먼저 (접두어·복수 어미만 뗌)
        if hit:
            return hit
        if tok in best:
            text, strong, lemma, morph = best[tok]
            return [POINTS_RE.sub("", text), strong, lemma, morph, ACCENT_RE.sub("", text), 1]
        # 접두어를 1~2개 떼고 찾기 (וְ, הַ, בְּ …)
        for n in (1, 2):
            pre, rest = tok[:n], tok[n:]
            if len(rest) < 2 or not all(p in NT_PREFIX for p in pre) or rest not in best:
                continue
            if n == 2 and pre[0] not in "וש" and pre[1] != "ה":
                continue
            if pre[-1] == "ש" and rest[0] not in "בהכלמ":   # שׁ 는 שֶׁבַּ… 처럼 다른 접두어 앞에서만 (שאלים 오분석 방지)
                continue
            text, strong, lemma, morph = best[rest]
            ps = [NT_PREFIX[p] for p in pre]
            return ["/".join(list(pre) + [POINTS_RE.sub("", text)]), strong,
                    "/".join([p[0] for p in ps] + [lemma or ""]),
                    (morph or "H")[0] + "/".join([p[1] for p in ps] + [(morph or "H")[1:]]),
                    "/".join([p[2] for p in ps] + [ACCENT_RE.sub("", text)]), 2]
        return by_lexicon(tok, lex_key, NT_SUFFIX) or by_root(tok) or [tok, None, None, None, None, 0]

    # 4단계: 동사 — 앞뒤에 붙는 글자(인칭·시제·어간 표시)를 떼고 세 글자 어근을 동사 사전과 맞춤
    verb_key = {}
    for strong, lemma, pos in con.execute("SELECT strong, lemma, pos FROM lexicon WHERE pos LIKE 'v%' ORDER BY count"):
        k = finals(cons(lemma))
        if len(k) == 3:
            verb_key[k] = strong
    pre_f = ["להת", "הת", "ית", "תת", "נת", "את", "מת", "לה", "ל", "י", "ת", "א", "נ", "ה", "מ", ""]
    aff_f = ["תם", "תן", "נו", "תי", "ים", "ות", "הו", "ני", "ו", "ה", "ת", "י", "ם", "ן", ""]

    def by_root(tok):
        conj = "ו" if tok.startswith("ו") and len(tok) > 3 else ""
        t = tok[len(conj):]
        tries = []
        for pf in pre_f:
            for af in aff_f:
                if t.startswith(pf) and t.endswith(af) and len(t) - len(pf) - len(af) >= 2:
                    tries.append((len(pf) + len(af), pf, af, t[len(pf):len(t) - len(af)]))
        for _, pf, af, core in sorted(tries, key=lambda x: x[0]):
            cands = [core]
            if len(core) == 4 and core[2] in "יו":
                cands.append(core[:2] + core[3])          # 히필 י, 분사 ו (מזהיר → זהר)
            if len(core) == 4 and core[1] == "ו":
                cands.append(core[0] + core[2:])          # 칼 분사 (שומר → שמר)
            if len(core) == 2:
                cands += [core + "ה", "נ" + core, core[0] + "ו" + core[1], "י" + core]   # 약동사
            for k in cands:
                s = verb_key.get(finals(k))
                if s:
                    segs = ([conj] if conj else []) + [t]
                    return ["/".join(segs), s, "/".join((["c"] if conj else []) + [str(s)]),
                            "H" + "/".join((["C"] if conj else []) + ["V"]), None, 4]
        return None

    # 3단계: 접두어·어미를 떼고 사전형(구약 사전 + 신약 낱말 사전)과 맞춰 봄. 문법은 어미만 표시
    lex_key = {}
    for strong, lemma, count in con.execute("SELECT strong, lemma, count FROM lexicon ORDER BY count"):
        k = finals(cons(lemma))
        if k:
            lex_key[k] = (strong, lemma)            # 같은 철자면 많이 나오는 낱말이 이김
    over = {}
    for strong, lemma, stems in nt_extra(con):
        for k in stems:
            over[finals(k)] = (strong, lemma)
    lex_key.update(over)

    def by_lexicon(tok, table, suffixes, plurals=("ים", "ות", "י")):
        for npre in (0, 1, 2):
            pre, rest = tok[:npre], tok[npre:]
            if not all(p in NT_PREFIX for p in pre) or (npre == 2 and pre[0] not in "וש" and pre[1] != "ה"):
                continue
            if pre and pre[-1] == "ש" and rest[:1] not in tuple("בהכלמ"):
                continue
            for suf, code in suffixes:
                if not rest.endswith(suf) or len(rest) - len(suf) < 2:
                    continue
                base = rest[:len(rest) - len(suf)] if suf else rest
                pls = [(base[:-len(pl)], pl) for pl in plurals if base.endswith(pl)]
                for b2, plural in [(base, ""), *pls]:
                    hits = [b2 + "י", b2] if plural == "ים" else [b2]   # הצדוקים → צדוקי (…사람)
                    if b2.endswith("ת") and plurals:
                        hits.append(b2[:-1] + "ה")        # אמונת־ → אמונה
                    for h in hits:
                        e = table.get(finals(h))
                        if not e or len(h) < 2:
                            continue
                        strong, lemma = e
                        ps = [NT_PREFIX[p] for p in pre]
                        segs = list(pre) + [rest[:len(rest) - len(suf)] if suf else rest] + ([suf] if code else [])
                        morph = "H" + "/".join([p[1] for p in ps] + ["X"] + (["Sp" + code] if code else []))
                        lem = "/".join([p[0] for p in ps] + [str(strong)])
                        pointed = None
                        if not suf and not plural and h == b2 and finals(cons(lemma)) == finals(h):
                            pointed = "/".join([p[2] for p in ps] + [lemma])
                        return ["/".join(segs), strong, lem, morph, pointed, 3]
        return None

    krv = sqlite3.connect(ROOT / "krv_bible.db")
    krv_refs = set(krv.execute("SELECT book_order, chapter, verse FROM verses WHERE book_order>=40").fetchall())
    krv.close()
    verses = nt_verses(raw, krv_refs)
    for i, (code, name_he, name_ko) in enumerate(NT_BOOKS):
        con.execute("INSERT INTO books VALUES (?,?,?,?)", (40 + i, code, name_he, name_ko))
    rows, cache = [], {}
    for (b, ch, vs) in sorted(verses):
        text = verses[(b, ch, vs)]
        toks = re.findall(r"([א-ת'׳]+)([^א-ת'׳]*)", POINTS_RE.sub(
            lambda m: m.group(0) if m.group(0) in "־׃" else "", text))
        for n, (tok, sep) in enumerate(toks, 1):
            after = "׃" if "׃" in sep else "־" if "־" in sep else " "
            if tok not in cache:
                cache[tok] = analyse(tok)
            a = cache[tok]
            rows.append((b, ch, vs, n, a[0], after, a[1], a[2], a[3], a[4], a[5]))
    con.executemany("INSERT INTO nt_words(book_order,chapter,verse,word_no,text,after,strong,lemma,morph,pointed,match) "
                    "VALUES (?,?,?,?,?,?,?,?,?,?,?)", rows)
    hit = Counter(r[10] for r in rows)
    print(f"신약 {len({r[:3] for r in rows}):,}절, 낱말 {len(rows):,}개 — 같은 철자 {hit[1] / len(rows):.0%}, "
          f"접두어 뗌 {hit[2] / len(rows):.0%}, 사전형 {hit[3] / len(rows):.0%}, 동사 어근 {hit[4] / len(rows):.0%}, "
          f"못 찾음 {hit[0] / len(rows):.1%}")


if __name__ == "__main__":
    main()
