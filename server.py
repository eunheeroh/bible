"""개역한글판 성경 웹앱 — 로컬 실행용 서버 (Python 표준 라이브러리만 사용)

실행:  python server.py        → http://localhost:8000
옵션:  python server.py 9000   → 포트 변경
API 로직은 bible_api.py 에 있습니다. Vercel 배포는 build_deploy.py 를 보세요.
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import bible_api

STATIC = Path(__file__).resolve().parent / "static"


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".webmanifest": "application/manifest+json", ".js": "text/javascript"}

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(STATIC), **kw)

    def do_GET(self):
        url = urlparse(self.path)
        if not url.path.startswith("/api/"):
            return super().do_GET()
        status, body = bible_api.handle(url.path, url.query)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"성경 웹앱 실행 중 → http://localhost:{port}  (종료: Ctrl+C)")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
