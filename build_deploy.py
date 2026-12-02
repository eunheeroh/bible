"""Vercel 배포 폴더 만들기

사용:  python build_deploy.py      → vercel/ 폴더를 새로 만듦 (이전 내용은 지움)

만들어지는 구조
  vercel/
    public/            화면 파일 (static/ 복사, AI 그림 폴더 제외)
    api/index.py       Vercel 파이썬 함수 — 모든 /api/* 요청 처리
    api/_bible_api.py  API 로직 (bible_api.py 복사; '_' 로 시작해 별도 함수가 되지 않음)
    data/              krv_bible.db, kjv_bible.db, hebrew_bible.db, meta.json
    vercel.json        라우팅·함수 설정
    THIRD_PARTY_NOTICES.md, README.md
"""
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "vercel"
EXCLUDE_DIRS = {"drawings", "__pycache__"}          # 삭제한 AI 그림 기능의 그림들은 배포하지 않음
EXCLUDE_FILES = {".DS_Store", "Thumbs.db", "desktop.ini"}

INDEX_PY = '''"""Vercel 파이썬 함수: /api/* 요청을 _bible_api.handle 로 넘김"""
import os
import sys
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlencode, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("BIBLE_DATA_DIR", os.path.join(HERE, "..", "data"))
sys.path.insert(0, HERE)
import _bible_api as core  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        # vercel.json 의 rewrite 가 /api/chapter → /api/index?route=chapter 로 넘겨 줌
        route = (q.pop("route", [""])[0] or url.path.rstrip("/").rsplit("/", 1)[-1]).strip("/")
        status, body = core.handle("/api/" + route, urlencode(q, doseq=True))
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        cache = "public, s-maxage=86400, max-age=3600" if status == 200 and route not in ("random",) else "no-store"
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)
'''

VERCEL_JSON = {
    "$schema": "https://openapi.vercel.sh/vercel.json",
    "functions": {
        "api/index.py": {"includeFiles": "data/**", "maxDuration": 20}
    },
    "rewrites": [
        {"source": "/api/:route", "destination": "/api/index?route=:route"}
    ],
    "headers": [
        {"source": "/sw.js", "headers": [{"key": "Cache-Control", "value": "no-cache"}, {"key": "Service-Worker-Allowed", "value": "/"}]},
        {"source": "/manifest.webmanifest", "headers": [{"key": "Content-Type", "value": "application/manifest+json"}]},
        {"source": "/.well-known/assetlinks.json", "headers": [{"key": "Content-Type", "value": "application/json"}]},
        {"source": "/img/(.*)", "headers": [{"key": "Cache-Control", "value": "public, max-age=604800"}]},
        {"source": "/vendor/(.*)", "headers": [{"key": "Cache-Control", "value": "public, max-age=604800"}]}
    ]
}

README = """# 개역한글 성경 웹앱 — Vercel 배포본

이 폴더는 `python build_deploy.py` 로 자동 생성됩니다. 직접 고치지 말고 원본(상위 폴더)을 고친 뒤 다시 생성하세요.

## 배포 방법

### 방법 A. Vercel CLI (가장 간단)
```
npm i -g vercel
cd vercel
vercel          # 처음: 로그인 후 질문에 Enter (Framework: Other)
vercel --prod   # 실제 주소로 배포
```

### 방법 B. GitHub 연결
1. 이 `vercel` 폴더 내용을 GitHub 저장소에 올립니다(또는 저장소 안의 하위 폴더로 두고 Root Directory 를 `vercel` 로 지정).
2. vercel.com → Add New → Project → 저장소 선택
3. Framework Preset: **Other**, Build Command: 비움, Output Directory: `public`
4. Deploy

## 구조
- `public/` 화면(HTML/CSS/JS, 이미지, 라이브러리)
- `api/index.py` 모든 `/api/*` 요청을 처리하는 파이썬 함수 (표준 라이브러리만 사용, requirements 불필요)
- `data/` 성경 DB (읽기 전용): 개역한글, KJV, 히브리어 구약(OSHB)·신약(델리치 번역)
- 단어 뜻 캐시는 서버리스 환경이라 `/tmp` 에 저장되어 함수가 다시 시작되면 사라집니다(뜻은 다시 찾아옴).

## 저작권·라이선스
`THIRD_PARTY_NOTICES.md` 를 보세요.
"""

NOTICES = """# 사용한 자료와 라이선스 (Third-party notices)

| 항목 | 출처 | 라이선스 / 상태 |
|---|---|---|
| 성경 본문(한국어) | 성경전서 개역한글판, 대한성서공회 (1961) | **퍼블릭 도메인** — 저작재산권 보호기간 만료(성경전서판 2011.12.31, 관주판 2012.12.31). 출처 표기, 본문 임의 변경 금지(동일성 유지) |
| 성경 본문(영어) | King James Version (1769 Oxford 판), 데이터: github.com/thiagobodruk/bible | **퍼블릭 도메인**(영국 제외 — 영국에서는 왕실 특허(Crown Letters Patent)로 관리). 데이터 저장소의 MIT 라이선스는 파일 구조에만 해당 |
| 배경 그림 | David Roberts, *Jerusalem from the Mount of Olives* (1839), The Cleveland Museum of Art, 1927.124 | **CC0** (Open Access) |
| 지도 배경 | Natural Earth — Natural Earth I with Shaded Relief, Water, and Drainages | **퍼블릭 도메인** (naturalearthdata.com) |
| 지도 라이브러리 | Leaflet 1.9.4 | BSD-2-Clause — `vendor/leaflet/LICENSE` |
| 책장 넘김 라이브러리 | StPageFlip (page-flip) 2.0.7 | MIT — `vendor/page-flip.LICENSE` |
| 글꼴 | Noto Serif KR, Noto Sans KR (Google Fonts에서 불러옴) | SIL Open Font License 1.1 |
| 히브리어 구약 본문 | Westminster Leningrad Codex — Open Scriptures Hebrew Bible(OSHB), github.com/openscriptures/morphhb | 본문은 **퍼블릭 도메인**. 원형(lemma)·문법(morphology) 분석은 **CC BY 4.0** — "Original work of the Open Scriptures Hebrew Bible available at https://github.com/openscriptures/morphhb" |
| 히브리어 신약 번역 | Franz Delitzsch 히브리어 신약 번역 — eBible.org 'heb' (ebible.org/details.php?id=heb) | **퍼블릭 도메인**. 모음·원형·문법은 이 앱이 구약 데이터로 추정해 붙인 것 |
| 히브리어 사전 | Strong's Hebrew Dictionary (1894) — OSHB HebrewLexicon의 HebrewStrong.xml, github.com/openscriptures/HebrewLexicon | 사전 본문은 **퍼블릭 도메인**, 파일은 **CC BY 4.0** (Open Scriptures Hebrew Bible Project) |
| 히브리어 글꼴 | Noto Serif Hebrew (Google Fonts에서 불러옴) | SIL Open Font License 1.1 |
| 영어 단어 뜻 | MyMemory (Translated srl) 무료 API — 실행 중 서버가 단어 하나씩 조회 | 서비스 이용약관 적용(재판매 금지, 무료 한도 하루 약 5,000자) |
| 음성 읽기 | 브라우저 내장 Web Speech API | 사용자 기기의 음성 사용 |
| 지도·인물·역사 설명, 고어 단어장, 히브리어 낱말 한국어 뜻(hebrew_glosses_ko.tsv, hebrew_nt_glosses_ko.tsv)·문법 설명·한글 읽기 규칙 | 이 앱을 위해 새로 작성 | 앱 제작자 소유 |
"""

PAGEFLIP_LICENSE = """MIT License

Copyright (c) 2020 Nodlik

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""

LEAFLET_LICENSE = """BSD 2-Clause License

Copyright (c) 2010-2023, Vladimir Agafonkin
Copyright (c) 2010-2011, CloudMade
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
"""


def main():
    # 폴더 자체는 두고 안의 내용만 비움 (다른 프로그램이 폴더를 열어 두어도 실패하지 않도록)
    OUT.mkdir(exist_ok=True)
    for child in OUT.iterdir():
        if child.name == ".vercel":
            continue
        shutil.rmtree(child) if child.is_dir() else child.unlink()
    (OUT / "api").mkdir()
    (OUT / "data").mkdir()

    # 화면 파일
    shutil.copytree(ROOT / "static", OUT / "public",
                    ignore=lambda d, names: [n for n in names if n in EXCLUDE_DIRS or n in EXCLUDE_FILES])
    (OUT / "public" / "vendor" / "page-flip.LICENSE").write_text(PAGEFLIP_LICENSE, encoding="utf-8")
    (OUT / "public" / "vendor" / "leaflet" / "LICENSE").write_text(LEAFLET_LICENSE, encoding="utf-8")

    # 데이터: DB 세 개 + 작은 meta.json (7MB 짜리 krv_bible.json 대신)
    for name in ("krv_bible.db", "kjv_bible.db", "hebrew_bible.db"):
        if (ROOT / name).exists():
            shutil.copy2(ROOT / name, OUT / "data" / name)
    meta = json.loads((ROOT / "krv_bible.json").read_text(encoding="utf-8"))
    (OUT / "data" / "meta.json").write_text(json.dumps(
        {k: meta[k] for k in ("version", "license", "attribution", "note", "stats")}, ensure_ascii=False, indent=2),
        encoding="utf-8")

    # 함수
    shutil.copy2(ROOT / "bible_api.py", OUT / "api" / "_bible_api.py")
    (OUT / "api" / "index.py").write_text(INDEX_PY, encoding="utf-8")

    (OUT / "vercel.json").write_text(json.dumps(VERCEL_JSON, indent=2), encoding="utf-8")
    (OUT / "README.md").write_text(README, encoding="utf-8")
    (OUT / "THIRD_PARTY_NOTICES.md").write_text(NOTICES, encoding="utf-8")
    (OUT / ".gitignore").write_text(".vercel\n__pycache__/\n", encoding="utf-8")

    total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    count = sum(1 for f in OUT.rglob("*") if f.is_file())
    print(f"vercel/ 생성 완료: 파일 {count}개, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
