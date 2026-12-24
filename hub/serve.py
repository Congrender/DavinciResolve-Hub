#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
serve.py - Mở Resolve Hub trên máy này, kèm khung đọc manual.

    python serve.py              # chạy và mở trình duyệt
    python serve.py --no-open    # chỉ chạy

Chỉ máy này truy cập được (127.0.0.1). Hai file PDF được đọc tại chỗ, không chép vào web/,
nên đưa thư mục web/ lên mạng thì không kèm tài liệu của Blackmagic Design.
"""

import argparse
import json
import re
import sys
import threading
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

HUB = Path(__file__).resolve().parent
WEB = HUB / "web"
ROOT = HUB.parent
# Đổi cổng là trình duyệt coi như trang khác, tiến độ học cũ sẽ không hiện ra.
PORT = 5180
APP_ID = "resolve-hub"
# Tên nguồn phải trùng pdfUrls trong web/js/config.js.
PDFS = {
    "manual": ROOT / "DaVinci_Resolve_21.1_Reference_Manual.pdf",
    "new_features": ROOT / "DaVinci_Resolve_21_New_Features_Guide.pdf",
}
MAX_HITS = 60
TOC_LINE = re.compile(r"\.\.\. ?\d+$", re.M)

_index = None
_index_lock = threading.Lock()


def available():
    return [name for name, path in PDFS.items() if path.is_file()]


def text_index():
    """{nguồn: [(trang, chữ, tiêu đề, là mục lục)]}, lấy từ kết quả của extract_manual.py."""
    global _index
    with _index_lock:
        if _index is None:
            by_file = {path.name: name for name, path in PDFS.items()}
            pages = {name: {} for name in PDFS}
            for path in sorted((ROOT / "output" / "modules").glob("*.json")):
                data = json.loads(path.read_text(encoding="utf-8"))
                source = by_file.get(data.get("source_pdf"))
                for page in data.get("pages", []) if source else []:
                    pages[source][page["pdf_page"]] = page.get("text") or ""
            _index = {}
            for source, items in pages.items():
                rows = []
                for number, text in sorted(items.items()):
                    heads = " \n ".join(line.lstrip("# ") for line in text.splitlines() if line.startswith("#"))
                    flat = re.sub(r"\s+", " ", re.sub(r"^#+ ", "", text, flags=re.M))
                    rows.append((number, flat, heads.lower(), len(TOC_LINE.findall(text)) > 4))
                _index[source] = rows
        return _index


def search(source, query):
    """Tìm nguyên cụm trước; không có thì tìm trang chứa đủ các từ."""
    query = " ".join(query.lower().split())[:100]
    rows = text_index().get(source, [])
    if len(query) < 2:
        return {"total": 0, "hits": [], "ready": bool(rows)}
    words = query.split()
    found = [(row, row[1].lower().find(query)) for row in rows]
    found = [item for item in found if item[1] >= 0]
    exact = bool(found)
    if not exact and len(words) > 1:
        found = [(row, row[1].lower().find(words[0])) for row in rows
                 if all(word in row[1].lower() for word in words)]
    # Trang có cụm từ trong tiêu đề lên trước, trang mục lục xuống cuối.
    found.sort(key=lambda item: (2 if item[0][3] else 0 if query in item[0][2] else 1, item[0][0]))
    hits = []
    for (number, text, _, _), at in found[:MAX_HITS]:
        start = max(0, at - 50)
        hits.append({"page": number, "text": ("…" if start else "") + text[start:at + 110].strip() + "…"})
    return {"total": len(found), "hits": hits, "exact": exact, "ready": bool(rows)}


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    # Khai báo rõ, vì Windows có thể trả sai loại file .js và .mjs.
    extensions_map = {
        ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
        ".wasm": "application/wasm", ".txt": "text/plain; charset=utf-8", "": "application/octet-stream",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def do_GET(self):
        self.route()

    def do_HEAD(self):
        self.route()

    def route(self):
        # Chặn trang web lạ trỏ tên miền của họ về máy này để đọc dữ liệu.
        if (self.headers.get("Host") or "").rsplit(":", 1)[0] not in ("127.0.0.1", "localhost"):
            return self.send_error(403)
        url = urlsplit(self.path)
        if url.path in ("/", "/index.html"):
            html = (WEB / "index.html").read_text(encoding="utf-8")
            # Báo cho trang biết PDF nào đọc được tại chỗ.
            return self.send_bytes(html.replace("<html ", f'<html data-local-pdf="{" ".join(available())}" ', 1).encode(),
                                   "text/html; charset=utf-8")
        if url.path == "/_local/ping":
            return self.send_json({"app": APP_ID})
        if url.path == "/_local/search":
            args = parse_qs(url.query)
            return self.send_json(search(args.get("source", [""])[0], args.get("q", [""])[0]))
        for name in available():
            if url.path == f"/_local/{name}.pdf":
                return self.send_pdf(PDFS[name])
        if self.command == "HEAD":
            return super().do_HEAD()
        return super().do_GET()

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        if not getattr(self, "cached", False):
            self.send_header("Cache-Control", "no-cache")   # bài mới build là thấy ngay
        super().end_headers()

    def send_bytes(self, body, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_json(self, value):
        self.send_bytes(json.dumps(value, ensure_ascii=False).encode(), "application/json")

    def send_pdf(self, path):
        """Gửi đúng đoạn được hỏi, để mở trang bất kỳ mà không phải đọc cả file 183 MB."""
        size = path.stat().st_size
        start, end, status = 0, size - 1, 200
        asked = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range") or "")
        if asked and any(asked.groups()):
            first, last = asked.groups()
            if first:
                start, end = int(first), min(int(last or size - 1), size - 1)
            else:
                start = max(0, size - int(last))
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                return self.end_headers()
            status = 206
        self.send_response(status)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if self.command == "HEAD":
            return
        left = end - start + 1
        with path.open("rb") as file:
            file.seek(start)
            while left:
                block = file.read(min(left, 1 << 18))
                if not block:
                    break
                self.wfile.write(block)
                left -= len(block)

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # Trên Windows, True cho phép hai chương trình giành cùng một cổng.
    allow_reuse_address = False

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):   # trình duyệt ngắt giữa chừng là bình thường
            super().handle_error(request, client_address)


def already_running(address):
    try:
        with urllib.request.urlopen(f"{address}/_local/ping", timeout=2) as reply:
            return json.load(reply).get("app") == APP_ID
    except (OSError, ValueError, AttributeError):
        return False


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Mở Resolve Hub trên máy này.")
    parser.add_argument("--no-open", action="store_true", help="không tự mở trình duyệt")
    args = parser.parse_args()
    address = f"http://127.0.0.1:{PORT}"
    if already_running(address):
        print("Resolve Hub đang chạy sẵn.")
        if not args.no_open:
            webbrowser.open(address)
        return
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"[LỖI] Cổng {PORT} đang bị chương trình khác dùng. Hãy tắt chương trình đó rồi mở lại.")
    print(f"Resolve Hub đang chạy tại {address}")
    print("Giữ cửa sổ này mở khi học. Đóng cửa sổ là tắt Hub.")
    for name, path in PDFS.items():
        if not path.is_file():
            print(f"[LƯU Ý] Không thấy {path.name}, số trang của tài liệu này sẽ mở trên trang của hãng.")
    threading.Thread(target=text_index, daemon=True).start()   # chuẩn bị sẵn phần tìm chữ
    if not args.no_open:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
