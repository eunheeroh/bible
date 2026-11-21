"""Vercel 파이썬 함수: /api/* 요청을 _bible_api.handle 로 넘김"""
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
