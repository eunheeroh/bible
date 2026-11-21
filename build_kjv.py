"""영어 성경(KJV, 흠정역 1769판 · 퍼블릭 도메인) SQLite DB 만들기

사용:  python build_kjv.py               → 인터넷에서 받아서 kjv_bible.db 생성
       python build_kjv.py en_kjv.json   → 이미 받은 JSON 파일로 생성

출처 데이터: https://github.com/thiagobodruk/bible (json/en_kjv.json)
구조는 krv_bible.db 와 같아서 book_order·chapter·verse 로 한국어와 JOIN 할 수 있습니다.
"""
import json
import sqlite3
import sys
import urllib.request
from pathlib import Path

URL = "https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json"
OUT = Path(__file__).resolve().parent / "kjv_bible.db"

if len(sys.argv) > 1:
    raw = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
else:
    with urllib.request.urlopen(URL) as r:
        raw = r.read().decode("utf-8-sig")
data = json.loads(raw)
assert len(data) == 66, "66권이 아닙니다"

if OUT.exists():
    OUT.unlink()
con = sqlite3.connect(OUT)
con.executescript("""
CREATE TABLE books(
  book_order INTEGER PRIMARY KEY,
  name       TEXT NOT NULL
);
CREATE TABLE verses(
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  book_order INTEGER NOT NULL REFERENCES books(book_order),
  chapter    INTEGER NOT NULL,
  verse      INTEGER NOT NULL,
  text       TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_ref ON verses(book_order, chapter, verse);
""")
for order, book in enumerate(data, 1):
    con.execute("INSERT INTO books VALUES (?, ?)", (order, book["name"]))
    for ch, verses in enumerate(book["chapters"], 1):
        con.executemany(
            "INSERT INTO verses(book_order, chapter, verse, text) VALUES (?, ?, ?, ?)",
            [(order, ch, v, t.strip()) for v, t in enumerate(verses, 1)])
con.commit()
n = con.execute("SELECT COUNT(*) FROM verses").fetchone()[0]
con.close()
print(f"{OUT.name} 생성 완료: 66권 {n:,}절")
