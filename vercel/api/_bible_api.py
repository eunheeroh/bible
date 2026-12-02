"""성경 웹앱 API — 개역한글(SQLite) + KJV(SQLite) + 히브리어 구약(SQLite) 조회, 검색, 영어 단어 뜻, 히브리어 낱말
로컬 서버(server.py)와 Vercel 함수(vercel/api/index.py)가 함께 씁니다. Python 표준 라이브러리만 사용.
"""
import json
import os
import random
import re
import sqlite3
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import parse_qs, quote

# 데이터 위치: 기본은 이 파일이 있는 폴더, 환경변수 BIBLE_DATA_DIR 로 바꿀 수 있음(Vercel 배포용)
BASE = Path(os.environ.get("BIBLE_DATA_DIR") or Path(__file__).resolve().parent)
DB_PATH = BASE / "krv_bible.db"
KJV_PATH = BASE / "kjv_bible.db"          # 영어(KJV) — build_kjv.py 로 생성
HAS_EN = KJV_PATH.exists()
HEB_PATH = BASE / "hebrew_bible.db"       # 히브리어 구약(OSHB) — build_hebrew.py 로 생성
HAS_HE = HEB_PATH.exists()
# 쓰기 가능한 캐시 위치 (Vercel 은 /tmp 만 쓸 수 있음)
CACHE_DIR = Path(os.environ.get("BIBLE_CACHE_DIR") or ("/tmp" if os.environ.get("VERCEL") else BASE))

# 버전/라이선스 정보: meta.json(배포용, 작음)이 있으면 그것을, 없으면 krv_bible.json 에서 읽기
_meta_file = BASE / "meta.json"
_meta = json.loads((_meta_file if _meta_file.exists() else BASE / "krv_bible.json").read_text(encoding="utf-8"))
META = {k: _meta[k] for k in ("version", "license", "attribution", "note", "stats")}
META["english"] = "King James Version (KJV, 1769) · Public Domain" if HAS_EN else None
META["hebrew"] = ("Westminster Leningrad Codex (Public Domain) · 원형·문법: Open Scriptures Hebrew Bible (CC BY 4.0) · "
                  "사전: Strong's Hebrew Dictionary, OSHB HebrewLexicon (CC BY 4.0)") if HAS_HE else None
META["hebrew_nt"] = None
if HAS_HE:   # 신약 히브리어 번역(델리치)이 DB에 들어 있으면
    with sqlite3.connect(f"file:{HEB_PATH.as_posix()}?mode=ro", uri=True) as _c:
        if _c.execute("SELECT 1 FROM sqlite_master WHERE name='nt_words'").fetchone():
            META["hebrew_nt"] = "신약: Franz Delitzsch 히브리어 번역 (eBible.org, Public Domain) · 원형·문법·모음은 구약에서 추정"
    _c.close()
del _meta, _meta_file


def db():
    conn = sqlite3.connect(f"file:{DB_PATH.as_posix()}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    if HAS_EN:  # 영어 DB를 'en' 이라는 이름으로 붙여서 JOIN 가능하게
        conn.execute("ATTACH DATABASE ? AS en", (f"file:{KJV_PATH.as_posix()}?mode=ro",))
    return conn


def rows(cur):
    return [dict(r) for r in cur.fetchall()]


def api_meta(_q):
    return META


def api_books(_q):
    with db() as c:
        if HAS_EN:
            return rows(c.execute(
                "SELECT b.*, e.name AS name_en FROM books b "
                "LEFT JOIN en.books e ON e.book_order=b.book_order ORDER BY b.book_order"))
        return rows(c.execute("SELECT * FROM books ORDER BY book_order"))


def api_chapter(q):
    book = int(q.get("book", ["1"])[0])
    chapter = int(q.get("chapter", ["1"])[0])
    with db() as c:
        b = c.execute("SELECT * FROM books WHERE book_order=?", (book,)).fetchone()
        if not b:
            return {"error": "book not found"}, 404
        ko = {r["verse"]: r["text"] for r in c.execute(
            "SELECT verse, text FROM verses WHERE book_order=? AND chapter=?", (book, chapter))}
        en = {}
        if HAS_EN:
            en = {r["verse"]: r["text"] for r in c.execute(
                "SELECT verse, text FROM en.verses WHERE book_order=? AND chapter=?", (book, chapter))}
        if not ko:
            return {"error": "chapter not found"}, 404
        # 번역본마다 절 나눔이 조금 다른 곳이 있어 두 쪽 절 번호를 합쳐서 돌려줌
        verses = [{"verse": n, "text": ko.get(n, ""), "en": en.get(n, "")} for n in sorted(set(ko) | set(en))]
        return {"book": dict(b), "chapter": chapter, "verses": verses}


def api_search(q):
    term = q.get("q", [""])[0].strip()
    if not term:
        return {"total": 0, "results": [], "by_book": []}
    testament = q.get("testament", [""])[0]
    book = q.get("book", [""])[0]
    page = max(1, int(q.get("page", ["1"])[0]))
    size = 50
    english = HAS_EN and any("a" <= ch.lower() <= "z" for ch in term)  # 영문자가 있으면 영어 본문 검색

    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    where = [("e.text" if english else "v.text") + " LIKE ? ESCAPE '\\'"]
    args = [f"%{escaped}%"]
    if testament in ("구약", "신약"):
        where.append("b.testament=?")
        args.append(testament)
    if book.isdigit():
        where.append("b.book_order=?")
        args.append(int(book))
    w = " AND ".join(where)
    if english:
        base = ("FROM en.verses e JOIN books b ON b.book_order=e.book_order "
                "LEFT JOIN verses v ON v.book_order=e.book_order AND v.chapter=e.chapter AND v.verse=e.verse "
                f"WHERE {w}")
        sel, order = "e.chapter, e.verse, COALESCE(v.text,'') AS text, e.text AS en", "e.id"
    elif HAS_EN:
        base = ("FROM verses v JOIN books b ON b.book_order=v.book_order "
                "LEFT JOIN en.verses e ON e.book_order=v.book_order AND e.chapter=v.chapter AND e.verse=v.verse "
                f"WHERE {w}")
        sel, order = "v.chapter, v.verse, v.text, COALESCE(e.text,'') AS en", "v.id"
    else:
        base = f"FROM verses v JOIN books b ON b.book_order=v.book_order WHERE {w}"
        sel, order = "v.chapter, v.verse, v.text, '' AS en", "v.id"

    with db() as c:
        total = c.execute(f"SELECT COUNT(*) {base}", args).fetchone()[0]
        results = rows(c.execute(
            f"SELECT b.book_order, b.code, b.name, {sel} {base} "
            f"ORDER BY {order} LIMIT ? OFFSET ?", args + [size, (page - 1) * size]))
        by_book = rows(c.execute(
            f"SELECT b.book_order, b.name, COUNT(*) AS n {base} "
            f"GROUP BY b.book_order ORDER BY b.book_order", args))
    return {"total": total, "page": page, "size": size, "lang": "en" if english else "ko",
            "results": results, "by_book": by_book}


VERSE_SQL = (
    "SELECT b.book_order, b.code, b.name, v.chapter, v.verse, v.text, {en} AS en "
    "FROM verses v JOIN books b ON b.book_order=v.book_order {join}")


def _verse_sql():
    if HAS_EN:
        return VERSE_SQL.format(en="COALESCE(e.text,'')", join=(
            "LEFT JOIN en.verses e ON e.book_order=v.book_order AND e.chapter=v.chapter AND e.verse=v.verse"))
    return VERSE_SQL.format(en="''", join="")


def api_verses(q):
    """여러 구절 한 번에: /api/verses?refs=43:3:16,19:23:1"""
    refs = []
    for part in q.get("refs", [""])[0].split(",")[:100]:
        bits = part.split(":")
        if len(bits) == 3 and all(x.isdigit() for x in bits):
            refs.append(tuple(int(x) for x in bits))
    out = []
    with db() as c:
        for b, ch, v in refs:
            r = c.execute(_verse_sql() + " WHERE v.book_order=? AND v.chapter=? AND v.verse=?", (b, ch, v)).fetchone()
            if r:
                out.append(dict(r))
    return out


def api_random(q):
    maxlen = q.get("maxlen", [""])[0]
    if maxlen.isdigit() and HAS_EN:  # 영어 공부용: 영어 본문이 짧은 구절 중에서 무작위
        with db() as c:
            r = c.execute(_verse_sql() + " WHERE length(e.text) BETWEEN 25 AND ? ORDER BY random() LIMIT 1",
                          (int(maxlen),)).fetchone()
            return dict(r)
    with db() as c:
        n = c.execute("SELECT MAX(id) FROM verses").fetchone()[0]
        en_col = ", COALESCE(e.text,'') AS en" if HAS_EN else ", '' AS en"
        en_join = ("LEFT JOIN en.verses e ON e.book_order=v.book_order AND e.chapter=v.chapter "
                   "AND e.verse=v.verse ") if HAS_EN else ""
        r = c.execute(
            f"SELECT b.book_order, b.code, b.name, v.chapter, v.verse, v.text{en_col} "
            f"FROM verses v JOIN books b ON b.book_order=v.book_order {en_join}WHERE v.id=?",
            (random.randint(1, n),)).fetchone()
        return dict(r)


# ---------- 영어 단어 뜻 (영어공부 단어장용) ----------
# 무료 번역 API MyMemory(키 없음, 하루 사용량 제한)로 한국어 뜻을 찾고, 찾은 뜻은 word_cache.db 에 저장해 다시 씁니다.
WORD_CACHE = CACHE_DIR / "word_cache.db"
WORD_RE = re.compile(r"^[a-z][a-z'\-]{0,29}$")


def _word_cache():
    conn = sqlite3.connect(WORD_CACHE)
    conn.execute("CREATE TABLE IF NOT EXISTS meanings(word TEXT PRIMARY KEY, ko TEXT NOT NULL, at INTEGER)")
    return conn


def api_meaning(q):
    word = q.get("w", [""])[0].strip().lower().replace("’", "'")
    if not WORD_RE.match(word):
        return {"error": "영어 단어가 아닙니다"}, 400
    with _word_cache() as c:
        row = c.execute("SELECT ko FROM meanings WHERE word=?", (word,)).fetchone()
        if row:
            return {"w": word, "ko": row[0], "cached": True}
    url = f"https://api.mymemory.translated.net/get?q={quote(word)}&langpair=en|ko"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "BibleWebApp/1.0 (classroom)"})
        with urllib.request.urlopen(req, timeout=12) as r:
            data = json.loads(r.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        return {"error": f"사전 서비스에 연결할 수 없습니다 ({e})"}, 502
    if data.get("quotaFinished"):
        return {"error": "오늘 무료 사전 사용량을 다 썼어요. 내일 다시 시도해 주세요."}, 429
    # 대표 번역 + 비슷한 번역 몇 개 (짧고 신뢰도 높은 것만)
    found = []
    for t in [(data.get("responseData") or {}).get("translatedText", "")] + [
            m.get("translation", "") for m in data.get("matches", []) if float(m.get("match") or 0) >= 0.85]:
        t = re.sub(r"\s+", " ", t or "").strip(" .")
        if t and t.lower() != word and len(t) <= 16 and not re.search(r"[A-Za-z]{3,}", t) and t not in found:
            found.append(t)
    ko = ", ".join(found[:3])
    if not ko:
        return {"w": word, "ko": "", "cached": False}
    with _word_cache() as c:
        c.execute("INSERT OR REPLACE INTO meanings VALUES (?, ?, ?)", (word, ko, int(time.time())))
    return {"w": word, "ko": ko, "cached": False}


# ---------- 히브리어 구약 (히브리어 공부용) ----------
# hebrew_bible.db: words(낱말마다 원형·문법), lexicon(스트롱 사전 + 한국어 뜻), verse_map(히브리어 성경 장·절 번호)
LEX_COLS = "strong, lemma, xlit, pron, pos, lang, def, ko, count"


def heb_db():
    conn = sqlite3.connect(f"file:{HEB_PATH.as_posix()}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    conn.execute("ATTACH DATABASE ? AS ko", (f"file:{DB_PATH.as_posix()}?mode=ro",))
    if HAS_EN:
        conn.execute("ATTACH DATABASE ? AS en", (f"file:{KJV_PATH.as_posix()}?mode=ro",))
    return conn


def _heb_has_nt(c):
    return c.execute("SELECT 1 FROM sqlite_master WHERE name='nt_words'").fetchone() is not None


def _heb_pack(c, where, args, nt=False):
    """조건에 맞는 절들의 낱말 + 한국어/영어 본문 + 쓰인 낱말의 사전 항목
    구약: 낱말 = [본문, 뒤표시, 스트롱, 원형, 문법]
    신약(델리치 번역, 모음 없음): 위 + [추정한 모음 붙인 꼴, 추정 방법(0 못 찾음 1 같은 철자 2 접두어 뗌 3 사전형)]"""
    verses, order, strongs = {}, [], set()
    if nt and not _heb_has_nt(c):
        return [], {}
    cols = "book_order, chapter, verse, text, after, strong, lemma, morph" + (", pointed, match" if nt else "")
    for r in c.execute(f"SELECT {cols} FROM {'nt_words' if nt else 'words'} WHERE {where} ORDER BY id", args):
        key = (r["book_order"], r["chapter"], r["verse"])
        if key not in verses:
            verses[key] = []
            order.append(key)
        w = [r["text"], r["after"], r["strong"], r["lemma"], r["morph"]]
        if nt:
            w += [r["pointed"], r["match"]]
        verses[key].append(w)
        if r["strong"]:
            strongs.add(r["strong"])
    out = []
    for b, ch, v in order:
        ko = c.execute("SELECT text FROM ko.verses WHERE book_order=? AND chapter=? AND verse=?", (b, ch, v)).fetchone()
        en = c.execute("SELECT text FROM en.verses WHERE book_order=? AND chapter=? AND verse=?",
                       (b, ch, v)).fetchone() if HAS_EN else None
        wlc = None if nt else c.execute("SELECT wlc_chapter, wlc_verse FROM verse_map "
                                        "WHERE book_order=? AND chapter=? AND verse=?", (b, ch, v)).fetchone()
        out.append({"book_order": b, "chapter": ch, "verse": v, "words": verses[(b, ch, v)],
                    "text": ko[0] if ko else "", "en": en[0] if en else "",
                    "wlc": f"{wlc[0]}:{wlc[1]}" if wlc else None})
    lex = {}
    if strongs:
        ids = sorted(strongs)
        for i in range(0, len(ids), 500):
            part = ids[i:i + 500]
            for r in c.execute(f"SELECT {LEX_COLS} FROM lexicon WHERE strong IN ({','.join('?' * len(part))})", part):
                lex[r["strong"]] = dict(r)
    return out, lex


def api_hebrew(q):
    """/api/hebrew?book=1&chapter=1  또는  /api/hebrew?refs=1:1:1,43:3:16 (개역한글 장·절 번호)
    구약 1~39권은 히브리어 원문(WLC), 신약 40~66권은 델리치 히브리어 번역(nt: true)"""
    if not HAS_HE:
        return {"error": "히브리어 데이터가 없습니다 (python build_hebrew.py)"}, 404
    with heb_db() as c:
        if q.get("refs"):
            refs = []
            for part in q["refs"][0].split(",")[:60]:
                bits = part.split(":")
                if len(bits) == 3 and all(x.isdigit() for x in bits):
                    refs.append(tuple(int(x) for x in bits))
            verses, lex = [], {}
            for ref in refs:
                v, l = _heb_pack(c, "book_order=? AND chapter=? AND verse=?", ref, nt=ref[0] > 39)
                verses += [dict(x, nt=ref[0] > 39) for x in v]
                lex.update(l)
            return {"verses": verses, "lex": lex}
        book = int(q.get("book", ["1"])[0])
        chapter = int(q.get("chapter", ["1"])[0])
        nt = book > 39
        b = c.execute("SELECT * FROM books WHERE book_order=?", (book,)).fetchone()
        if not b or (nt and not _heb_has_nt(c)):
            return {"error": "이 책은 히브리어 본문이 없습니다"}, 404
        verses, lex = _heb_pack(c, "book_order=? AND chapter=?", (book, chapter), nt=nt)
        return {"book": dict(b, nt=nt), "chapter": chapter, "verses": verses, "lex": lex, "nt": nt}


def api_hebword(q):
    """낱말 하나(스트롱 번호): 사전 항목, 자주 나오는 꼴, 나오는 구절 예시 — /api/hebword?s=7225&page=1"""
    if not HAS_HE:
        return {"error": "히브리어 데이터가 없습니다"}, 404
    s = int(q.get("s", ["0"])[0])
    page = max(1, int(q.get("page", ["1"])[0]))
    size = 20
    with heb_db() as c:
        e = c.execute(f"SELECT {LEX_COLS}, usage FROM lexicon WHERE strong=?", (s,)).fetchone()
        if not e:
            return {"error": "사전에 없는 번호입니다"}, 404
        forms = rows(c.execute("SELECT text, morph, COUNT(*) AS n FROM words WHERE strong=? "
                               "GROUP BY text, morph ORDER BY n DESC LIMIT 12", (s,)))
        books = rows(c.execute("SELECT w.book_order, b.name_he, COUNT(*) AS n FROM words w "
                               "JOIN books b ON b.book_order=w.book_order WHERE strong=? "
                               "GROUP BY w.book_order ORDER BY n DESC LIMIT 8", (s,)))
        refs = c.execute("SELECT book_order, chapter, verse, MIN(word_no) AS word_no, MIN(text) AS form FROM words "
                         "WHERE strong=? GROUP BY book_order, chapter, verse ORDER BY MIN(id) LIMIT ? OFFSET ?",
                         (s, size, (page - 1) * size)).fetchall()
        nverses = c.execute("SELECT COUNT(*) FROM (SELECT DISTINCT book_order, chapter, verse FROM words "
                            "WHERE strong=?)", (s,)).fetchone()[0]
        examples = []
        for r in refs:
            ko = c.execute("SELECT text FROM ko.verses WHERE book_order=? AND chapter=? AND verse=?",
                           (r["book_order"], r["chapter"], r["verse"])).fetchone()
            examples.append({"book_order": r["book_order"], "chapter": r["chapter"], "verse": r["verse"],
                             "form": r["form"], "text": ko[0] if ko else ""})
    return {"entry": dict(e), "forms": forms, "books": books, "examples": examples,
            "verses": nverses, "page": page, "size": size}


def api_hebvocab(q):
    """자주 나오는 낱말 목록 (빈도순) — /api/hebvocab?limit=300&names=0
    cover: 이 낱말까지 다 알면 구약 본문 낱말의 몇 % 를 아는지 (누적)"""
    if not HAS_HE:
        return {"error": "히브리어 데이터가 없습니다"}, 404
    limit = min(2000, max(1, int(q.get("limit", ["300"])[0])))
    names = q.get("names", ["0"])[0] == "1"
    with heb_db() as c:
        total = c.execute("SELECT COUNT(*) FROM words").fetchone()[0]
        where = "" if names else "WHERE lang IS NOT 'x-pn' AND pos NOT LIKE 'n-pr%'"
        out, acc = [], 0
        for r in c.execute(f"SELECT {LEX_COLS} FROM lexicon {where} ORDER BY count DESC, strong LIMIT ?", (limit,)):
            d = dict(r)
            acc += d["count"]
            d["def"] = (d["def"] or "")[:90]
            d["cover"] = round(acc / total * 100, 1)
            out.append(d)
    return {"total_words": total, "words": out}


ROUTES = {  # 주소 → 함수
    "/api/meta": api_meta,
    "/api/books": api_books,
    "/api/chapter": api_chapter,
    "/api/search": api_search,
    "/api/random": api_random,
    "/api/verses": api_verses,
    "/api/meaning": api_meaning,
    "/api/hebrew": api_hebrew,
    "/api/hebword": api_hebword,
    "/api/hebvocab": api_hebvocab,
}




def handle(path, query):
    """경로와 쿼리 문자열을 받아 (상태코드, JSON 바이트) 를 돌려줌. 로컬 서버와 Vercel 이 함께 씀."""
    fn = ROUTES.get(path)
    if not fn:
        return 404, json.dumps({"error": "not found"}).encode("utf-8")
    status = 200
    try:
        result = fn(parse_qs(query))
        if isinstance(result, tuple):
            result, status = result
    except (ValueError, sqlite3.Error) as e:
        result, status = {"error": str(e)}, 400
    return status, json.dumps(result, ensure_ascii=False).encode("utf-8")
