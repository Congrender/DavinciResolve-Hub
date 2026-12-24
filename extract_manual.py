#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
extract_manual.py - Tiền xử lý DaVinci Resolve 21.1 Reference Manual cho web app tự học.

Cài đặt :  pip install pymupdf
Cách chạy:
    python extract_manual.py              # làm tất cả (mục lục + tách module)
    python extract_manual.py --toc        # chỉ xuất mục lục và bảng đối chiếu số trang
    python extract_manual.py --extract    # chỉ tách module, chia chunk, ghi manifest.json
    python extract_manual.py --extract --only 03_edit 05_color
    python extract_manual.py --toc --scan # ép quét tiêu đề theo cỡ chữ dù PDF có bookmark

Quy ước: "trang PDF" luôn đếm từ 1 (số hiển thị trong Acrobat/trình duyệt).
Chỉ số 0-indexed (dùng trong code PyMuPDF) = trang PDF - 1.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import time
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

try:
    import pymupdf  # PyMuPDF >= 1.24
except ImportError:
    try:
        import fitz as pymupdf  # tên module ở các bản PyMuPDF cũ
    except ImportError:
        sys.exit("[LỖI] Chưa có PyMuPDF. Hãy chạy:  pip install pymupdf")


# =============================================================================
# 1. CẤU HÌNH - phần bạn có thể chỉnh
# =============================================================================

SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_PDF = "DaVinci_Resolve_21.1_Reference_Manual.pdf"

# "pages": (trang đầu, trang cuối) theo TRANG PDF đếm từ 1, tính cả hai đầu.
#          None = toàn bộ file.
# "pdf"  : (tùy chọn) mẫu tên file nếu module lấy từ một PDF KHÁC đặt cùng thư mục.
# Các dải dưới đây khớp với bookmark cấp 1 của manual 21.1 (4351 trang).
MODULES = {
    "01_overview": {
        "title": "Tổng quan, giao diện, thiết lập & Color Management",
        "pages": (1, 340),
    },
    "02_media_cut": {
        "title": "Media, Photo & Cut",
        "pages": (341, 790),
    },
    "03_edit": {
        "title": "Edit, Effects & Transitions",
        "pages": (791, 1276),
    },
    "04_fusion": {
        "title": "Fusion Fundamentals & Fusion Page Effects",
        "pages": (1277, 3031),
    },
    "05_color": {
        "title": "Color, Color Page Effects & Resolve FX",
        "pages": (3032, 3744),
    },
    "06_fairlight": {
        "title": "Fairlight",
        "pages": (3745, 4087),
    },
    "07_deliver": {
        "title": "Deliver",
        "pages": (4088, 4169),
    },
    # Reference Manual 21.1 KHÔNG có chương "What's New". Nội dung này nằm trong
    # "New Features Guide" riêng; đặt PDF đó cạnh script thì module tự được tạo.
    "08_whats_new_21_1": {
        "title": "What's New",
        "pages": None,
        "pdf": "*New_Features_Guide*.pdf",
    },
    "09_cloud_collab_advanced": {
        "title": "Blackmagic Cloud, Collaboration, Immersive/VR, Advanced & Menu",
        "pages": (4170, 4351),
    },
}

# Giới hạn mỗi chunk: chạm ngưỡng nào trước thì cắt ở ngưỡng đó.
MAX_CHUNK_PAGES = 80
MAX_CHUNK_CHARS = 150_000
# Khi chunk đã đầy từ mức này trở lên mà gặp đầu chương mới thì cắt sớm tại đó.
CHAPTER_BREAK_RATIO = 0.6

# Mốc cần dò khi đối chiếu trang bằng tiêu đề. Dùng đúng tên phần trong manual:
# Media là "Ingest and Organize Media", Fusion là "Fusion Fundamentals".
LANDMARKS = [
    "Welcome", "Getting Started",
    "DaVinci Resolve Interface", "Setup and Workflows",
    "Ingest and Organize Media", "Photo", "Cut", "Edit",
    "Fusion Fundamentals", "Fusion Page Effects", "Color", "Resolve FX Overview",
    "Fairlight", "Deliver", "Blackmagic Cloud", "Menu Descriptions",
    "What's New", "New Features",
]

# Vùng lề (tỉ lệ theo khổ trang) nơi header/footer/tab điều hướng có thể xuất hiện.
# Nằm trong vùng này CHƯA đủ để bị xóa: dòng còn phải là số trang, khớp mẫu
# running footer, hoặc lặp lại trên nhiều trang. Nhờ vậy chú thích ảnh nằm sát
# chân trang vẫn được giữ.
TOP_ZONE = 0.07
BOTTOM_ZONE = 0.93
RIGHT_ZONE = 0.88
MIN_REPEAT_HEADER_FOOTER = 3
MIN_REPEAT_SIDE_TAB = 3  # tính theo cùng chữ VÀ cùng vị trí trên trang

# Footer của manual có dạng "Edit | Chapter 47 Text Based Editing".
FOOTER_PATTERN = re.compile(r"^\S.{0,120}\s\|\s.{1,160}$")


# =============================================================================
# 2. TIỆN ÍCH VĂN BẢN
# =============================================================================

ROMAN = re.compile(r"^(?=[ivxlcdm])m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$", re.I)
ROMAN_VALUES = {"i": 1, "v": 5, "x": 10, "l": 50, "c": 100, "d": 500, "m": 1000}

# Font của manual ánh xạ dấu bullet thành ký tự điều khiển U+0082.
BULLET = re.compile(r"^\s*[\x82\u2022\u25cf\u25aa]\s*")
NUMBERED = re.compile(r"^\s*(\d{1,2})\t\s*")
# Dấu chấm dẫn trong mục lục: "....", hoặc chuỗi ký tự không giải mã được.
LEADERS = re.compile(r"[\x08]?(?:\.{4,}|[\x10\x1a\x1e\ufffd]{2,})")
CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u00ad\u200b\ufeff]")
SPACES = re.compile(r"[ \t\r\n\u00a0\u2000-\u200a\u202f\u3000]+")


def log(message: str) -> None:
    print(f"[{datetime.now():%H:%M:%S}] {message}", flush=True)


def clean_text(text: str) -> str:
    """Bỏ ký tự điều khiển, gộp khoảng trắng. Không đổi từ ngữ của bản gốc."""
    text = LEADERS.sub(" ... ", text)
    text = CONTROL.sub("", text.replace("\t", " "))
    text = text.replace("\u2011", "-")  # gạch nối không ngắt -> gạch nối thường
    return SPACES.sub(" ", unicodedata.normalize("NFC", text)).strip()


def match_key(text: str) -> str:
    """Dạng rút gọn để so khớp tiêu đề: bỏ hoa/thường, khoảng trắng, kiểu nháy."""
    text = clean_text(text).replace("\u2019", "'").replace("\u2018", "'")
    return re.sub(r"\s+", "", text).casefold()


def roman_to_int(text: str) -> int:
    values = [ROMAN_VALUES[c] for c in text.lower()]
    return sum(-v if i + 1 < len(values) and v < values[i + 1] else v
               for i, v in enumerate(values))


def is_page_number(text: str) -> bool:
    return bool(re.fullmatch(r"\d{1,5}", text) or ROMAN.match(text))


# =============================================================================
# 3. ĐỌC PDF
# =============================================================================

@dataclass
class Line:
    raw: str      # văn bản gốc, giữ khoảng trắng cuối dòng để biết dòng bị ngắt mềm
    x0: float
    y0: float
    size: float


@dataclass
class Page:
    number: int                 # trang PDF, đếm từ 1
    lines: list                 # list[Line] sau khi bỏ header/footer
    printed: str = ""           # số in trên trang ("" nếu trang không in số)
    headings: list = field(default_factory=list)  # [(cấp, tiêu đề)]
    part: str = ""              # phần lớn (bookmark cấp 1)
    chapter: str = ""           # chương (bookmark cấp 2)


@dataclass
class Manual:
    path: Path
    pages: list
    toc: list                   # [(cấp, tiêu đề, trang PDF)]
    toc_source: str             # "bookmark" hoặc "scan"
    removed: Counter            # các dòng nhiễu đã bỏ, để kiểm tra lại


def open_pdf(path: Path):
    try:
        doc = pymupdf.open(str(path))
    except Exception as exc:
        sys.exit(f"[LỖI] Không mở được {path.name}: {exc}")
    if doc.needs_pass:
        sys.exit(f"[LỖI] {path.name} có mật khẩu, hãy gỡ mật khẩu trước.")
    return doc


def read_lines(page) -> list:
    """Đọc các dòng theo thứ tự gốc trong PDF (đúng thứ tự đọc của manual này)."""
    lines = []
    for block in page.get_text("dict", flags=pymupdf.TEXTFLAGS_TEXT)["blocks"]:
        for item in block.get("lines", []):
            raw = "".join(span["text"] for span in item["spans"])
            if raw.strip():
                size = max(s["size"] for s in item["spans"])
                lines.append(Line(raw, item["bbox"][0], item["bbox"][1], size))
    return lines


def margin_zone(line: Line, width: float, height: float) -> str:
    if line.y0 >= height * BOTTOM_ZONE or line.y0 <= height * TOP_ZONE:
        return "edge"
    if line.x0 >= width * RIGHT_ZONE:
        return "side"
    return ""


def repeat_key(line: Line, zone: str) -> tuple:
    """Khóa đếm lặp. Tab lề phải luôn nằm cố định nên khóa gồm cả tọa độ."""
    text = re.sub(r"\d+", "#", clean_text(line.raw)).casefold()
    return (zone, text, round(line.x0), round(line.y0)) if zone == "side" else (zone, text)


def load_manual(path: Path, force_scan: bool = False) -> Manual:
    """Đọc toàn bộ PDF một lần, nhận diện nhiễu, số trang in và mục lục."""
    log(f"Đang mở {path.name}")
    doc = open_pdf(path)
    total = doc.page_count
    bookmarks = [(lv, clean_text(t), pg) for lv, t, pg in doc.get_toc() if clean_text(t)]
    log(f"  {total} trang, {len(bookmarks)} bookmark")

    # Lượt 1: đọc dòng và đếm xem mỗi dòng ở vùng lề xuất hiện trên bao nhiêu trang.
    raw_pages, repeats = [], Counter()
    for index in range(total):
        page = doc[index]
        width, height = page.rect.width, page.rect.height
        tagged = [(ln, margin_zone(ln, width, height)) for ln in read_lines(page)]
        repeats.update({repeat_key(ln, zone) for ln, zone in tagged if zone})
        raw_pages.append((tagged, page.get_label()))
        if (index + 1) % 500 == 0 or index + 1 == total:
            log(f"  đã đọc {index + 1}/{total} trang")
    doc.close()

    # Lượt 2: bỏ nhiễu, ghi lại số trang in và mọi dòng đã bỏ.
    pages, removed = [], Counter()
    for number, (tagged, label) in enumerate(raw_pages, start=1):
        kept, printed = [], ""
        for line, zone in tagged:
            text = clean_text(line.raw)
            if zone == "edge" and is_page_number(text):
                printed = text
                removed["<số trang>"] += 1
                continue
            count = repeats[repeat_key(line, zone)] if zone else 0
            if zone == "edge" and (FOOTER_PATTERN.match(text) or count >= MIN_REPEAT_HEADER_FOOTER):
                removed[text] += 1
                continue
            if zone == "side" and count >= MIN_REPEAT_SIDE_TAB:
                removed[f"<tab lề phải> {text}"] += 1
                continue
            kept.append(line)
        pages.append(Page(number, kept, printed or label))

    if bookmarks and not force_scan:
        toc, source = bookmarks, "bookmark"
    else:
        reason = "theo yêu cầu --scan" if bookmarks else "PDF không có bookmark"
        log(f"  Quét tiêu đề theo cỡ chữ ({reason})")
        toc, source = scan_headings(pages), "scan"

    attach_toc(pages, toc)
    return Manual(path, pages, toc, source, removed)


def scan_headings(pages: list) -> list:
    """Dự phòng khi không có bookmark: coi dòng có cỡ chữ lớn hơn hẳn thân bài là tiêu đề."""
    weight = Counter()
    for page in pages:
        for line in page.lines:
            weight[round(line.size * 2) / 2] += len(line.raw)
    if not weight:
        return []
    body = weight.most_common(1)[0][0]

    # Gộp các dòng lớn liền nhau cùng cỡ (tiêu đề dài bị ngắt dòng).
    found = []
    for page in pages:
        current = None
        for line in page.lines:
            size = round(line.size * 2) / 2
            text = clean_text(line.raw)
            if size < body * 1.4 or not re.search(r"[^\W\d_]", text):
                current = None
            elif current and current[0] == size and line.y0 - current[3] < size * 1.6:
                current[1] += " " + text
                current[3] = line.y0
            else:
                current = [size, text, page.number, line.y0]
                found.append(current)

    # Cỡ chữ càng lớn thì cấp càng cao; tối đa 4 cấp.
    sizes = sorted({item[0] for item in found}, reverse=True)
    level = {size: min(rank, 4) for rank, size in enumerate(sizes, start=1)}
    return [(level[size], text[:200], number) for size, text, number, _ in found]


def attach_toc(pages: list, toc: list) -> None:
    """Gắn phần/chương/tiêu đề cho từng trang dựa trên mục lục."""
    by_page = {}
    for level, title, number in toc:
        if 1 <= number <= len(pages):
            by_page.setdefault(number, []).append((level, title))
    part = chapter = ""
    for page in pages:
        page.headings = by_page.get(page.number, [])
        for level, title in page.headings:
            if level == 1:
                part, chapter = title, ""
            elif level == 2:
                chapter = title
        page.part, page.chapter = part, chapter


# =============================================================================
# 4. DỰNG VĂN BẢN MARKDOWN
# =============================================================================

def locate_headings(page: Page) -> dict:
    """Tìm dòng tương ứng với từng tiêu đề. Trả về {dòng đầu: (số dòng, cấp, tiêu đề)}."""
    keys = [match_key(line.raw) for line in page.lines]
    located, used = {}, set()
    for level, title in page.headings:
        target, best = match_key(title), None
        for start in range(len(keys)):
            joined = ""
            for end in range(start, min(start + 5, len(keys))):
                joined += keys[end]
                if joined == target and used.isdisjoint(range(start, end + 1)):
                    # Trùng nhiều nơi thì lấy chỗ có cỡ chữ lớn nhất.
                    if best is None or page.lines[start].size > page.lines[best[0]].size + 0.1:
                        best = (start, end - start + 1)
                    break
                if not target.startswith(joined):
                    break
        if best:
            located[best[0]] = (best[1], level, title)
            used.update(range(best[0], best[0] + best[1]))
    return located


def is_soft_wrap(previous: Line, line: Line) -> bool:
    """True nếu `line` là phần nối tiếp của cùng một đoạn văn."""
    gap = line.y0 - previous.y0
    return (previous.raw[-1:] in (" ", "-", "\u2011", "/", "\u2014", "\u00a0")
            and abs(line.size - previous.size) < 0.6
            and 0 < gap <= previous.size * 1.45
            and abs(line.x0 - previous.x0) < 30
            and not BULLET.match(line.raw)
            and not NUMBERED.match(line.raw))


def render_page(page: Page) -> str:
    """Ghép dòng thành đoạn, đánh dấu tiêu đề/bullet. Không tóm tắt, không bỏ chữ."""
    headings = locate_headings(page)
    items = []            # [loại, văn bản, y của dòng đầu, x của dòng đầu]
    previous = None       # dòng liền trước, None nếu không được phép nối
    index = 0
    while index < len(page.lines):
        line = page.lines[index]
        if index in headings:
            count, level, title = headings[index]
            items.append(["heading", f"{'#' * min(level, 6)} {title}", line.y0, line.x0])
            index, previous = index + count, None
            continue

        text = clean_text(BULLET.sub("", line.raw))
        same_row = previous is not None and abs(line.y0 - items[-1][2]) < 3 and line.x0 > items[-1][3]
        if previous is not None and is_soft_wrap(previous, line):
            glue = "" if previous.raw[-1:] in ("-", "\u2011", "/", "\u2014") else " "
            items[-1][1] += glue + text
        elif same_row and items[-1][0] == "number" and items[-1][1].endswith("."):
            items[-1][1] += " " + text           # "1<tab>" và nội dung nằm ở hai dòng
        elif BULLET.match(line.raw):
            items.append(["bullet", f"- {text}", line.y0, line.x0])
        elif NUMBERED.match(line.raw):
            number = NUMBERED.match(line.raw).group(1)
            rest = clean_text(NUMBERED.sub("", line.raw))
            items.append(["number", f"{number}. {rest}".rstrip(), line.y0, line.x0])
        elif same_row and text:
            items[-1][1] += " | " + text         # các ô trên cùng một hàng của bảng
            items[-1][3] = line.x0
        elif text:
            items.append(["text", text, line.y0, line.x0])
        previous = line if items else None
        index += 1

    # Các mục danh sách liền nhau cách một dòng, còn lại cách một dòng trống.
    output = ""
    for position, (kind, text, _, _) in enumerate(items):
        if position:
            tight = kind in ("bullet", "number") and items[position - 1][0] == kind
            output += "\n" if tight else "\n\n"
        output += text
    return output


def page_marker(page: Page) -> str:
    """Mốc trang; chỉ ghi thêm số in khi nó khác số trang PDF."""
    if page.printed and page.printed != str(page.number):
        return f"--- PAGE {page.number} --- (printed: {page.printed})"
    return f"--- PAGE {page.number} ---"


# =============================================================================
# 5. MỤC LỤC & ĐỐI CHIẾU SỐ TRANG
# =============================================================================

def page_offsets(pages: list) -> list:
    """Gom các trang liền nhau có cùng kiểu đánh số và cùng độ lệch thành từng đoạn."""
    segments = []
    for page in pages:
        if page.printed.isdigit():
            kind, value = "Ả Rập", int(page.printed)
        elif ROMAN.match(page.printed or "-"):
            kind, value = "La Mã", roman_to_int(page.printed)
        else:
            continue
        offset = page.number - value
        if segments and segments[-1]["kind"] == kind and segments[-1]["offset"] == offset:
            segments[-1].update(last=page.number, last_printed=page.printed)
        else:
            segments.append(dict(kind=kind, offset=offset, first=page.number, last=page.number,
                                 first_printed=page.printed, last_printed=page.printed))
    return segments


def find_landmarks(pages: list) -> list:
    """Dò các mốc ở LANDMARKS: dòng trùng khớp có cỡ chữ lớn nhất trong toàn tài liệu."""
    wanted = {match_key(name): name for name in LANDMARKS}
    best = {}
    for page in pages:
        for start, line in enumerate(page.lines):
            # Bỏ qua thân bài và các dòng nằm giữa một tiêu đề nhiều dòng.
            if line.size < 12 or (start and abs(page.lines[start - 1].size - line.size) < 0.6):
                continue
            joined = ""
            for follow in page.lines[start:start + 5]:
                if abs(follow.size - line.size) > 0.6:
                    break
                joined += match_key(follow.raw)
            if joined in wanted and (joined not in best or line.size > best[joined][1] + 0.1):
                best[joined] = (page, line.size)
    return [(name, *best.get(key, (None, 0))) for key, name in wanted.items()]


def write_toc(manual: Manual, out_dir: Path) -> None:
    pages, segments = manual.pages, page_offsets(manual.pages)
    rows = [
        f"MỤC LỤC: {manual.path.name}",
        f"Tổng số trang PDF: {len(pages)}",
        "Nguồn: " + ("bookmark trong PDF" if manual.toc_source == "bookmark"
                     else "quét tiêu đề theo cỡ chữ (dự phòng, cần đối chiếu lại)"),
        "",
        "ĐỘ LỆCH SỐ TRANG (trang PDF - số in trên trang)",
    ]
    if segments:
        for seg in segments:
            rows.append(f"  PDF {seg['first']}-{seg['last']}: số {seg['kind']} "
                        f"{seg['first_printed']}-{seg['last_printed']}, lệch {seg['offset']:+d}")
    else:
        rows.append("  Không đọc được số in trên trang nào.")

    rows += ["", "MỐC DÒ THEO TIÊU ĐỀ TRÊN TRANG",
             f"  {'PDF(1-idx)':>10} {'0-idx':>6} {'Số in':>6}  Tiêu đề"]
    for name, page, _ in find_landmarks(pages):
        if page:
            rows.append(f"  {page.number:>10} {page.number - 1:>6} {page.printed or '-':>6}  {name}")
        else:
            rows.append(f"  {'-':>10} {'-':>6} {'-':>6}  {name} (không thấy tiêu đề này)")

    rows += ["", "MỤC LỤC CHI TIẾT", f"  {'PDF(1-idx)':>10} {'0-idx':>6} {'Số in':>6}  Tiêu đề"]
    entries = []
    for level, title, number in manual.toc:
        valid = 1 <= number <= len(pages)
        printed = pages[number - 1].printed if valid else ""
        shown = (number, number - 1) if valid else ("?", "?")
        rows.append(f"  {shown[0]:>10} {shown[1]:>6} {printed or '-':>6}  {'    ' * (level - 1)}{title}")
        entries.append({"level": level, "title": title, "pdf_page": number if valid else None,
                        "pdf_index": number - 1 if valid else None, "printed_page": printed or None})

    write_text(out_dir / "toc.txt", "\n".join(rows) + "\n")
    write_json(out_dir / "toc.json", entries)
    with open(out_dir / "page_map.csv", "w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["pdf_page", "pdf_index", "printed_page", "part", "chapter"])
        writer.writerows([p.number, p.number - 1, p.printed, p.part, p.chapter] for p in pages)

    log(f"Đã ghi toc.txt, toc.json ({len(entries)} mục) và page_map.csv")
    for seg in segments[:10]:
        log(f"  Độ lệch: PDF {seg['first']}-{seg['last']} = {seg['kind']} "
            f"{seg['first_printed']}-{seg['last_printed']} ({seg['offset']:+d})")


# =============================================================================
# 6. TÁCH MODULE & CHIA CHUNK
# =============================================================================

def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Ký tự surrogate lẻ (hiếm) sẽ làm hỏng UTF-8 nên được thay bằng dấu "?".
    path.write_bytes(text.encode("utf-8", errors="replace"))


def write_json(path: Path, data) -> None:
    write_text(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def split_chunks(pages: list, bodies: list, max_pages: int, max_chars: int) -> list:
    """Chia theo trang nguyên vẹn; ưu tiên cắt ở đầu chương. Trả về list các list chỉ số."""
    chunks, current, size = [], [], 0
    for index, (page, body) in enumerate(zip(pages, bodies)):
        length = len(body) + 2
        too_big = len(current) + 1 > max_pages or size + length > max_chars
        fill = max(len(current) / max_pages, size / max_chars)
        new_chapter = any(level <= 2 for level, _ in page.headings)
        if current and (too_big or (new_chapter and fill >= CHAPTER_BREAK_RATIO)):
            chunks.append(current)
            current, size = [], 0
        current.append(index)
        size += length
    if current:
        # Phần đuôi ngắn thì gộp vào chunk trước nếu vẫn trong giới hạn.
        if chunks and len(chunks[-1]) + len(current) <= max_pages and \
                sum(len(bodies[i]) + 2 for i in chunks[-1] + current) <= max_chars:
            chunks[-1].extend(current)
        else:
            chunks.append(current)
    return chunks


def check_ranges(manual: Manual) -> list:
    """Cảnh báo dải trang chồng lấn, bỏ sót, hoặc không bắt đầu ở bookmark cấp 1."""
    warnings, total = [], len(manual.pages)
    ranges = sorted((cfg["pages"], name) for name, cfg in MODULES.items()
                    if cfg["pages"] and not cfg.get("pdf"))
    level_one = {number for level, _, number in manual.toc if level == 1}
    expected = 1
    for (first, last), name in ranges:
        if not 1 <= first <= last <= total:
            sys.exit(f"[LỖI] {name}: dải trang {first}-{last} không hợp lệ (PDF có {total} trang).")
        if first > expected:
            warnings.append(f"Trang {expected}-{first - 1} chưa thuộc module nào")
        elif first < expected:
            warnings.append(f"{name} chồng lấn ở trang {first}-{min(last, expected - 1)}")
        if manual.toc_source == "bookmark" and first != 1 and first not in level_one:
            warnings.append(f"{name} bắt đầu ở trang {first}, không trùng bookmark cấp 1 nào")
        expected = max(expected, last + 1)
    if expected <= total:
        warnings.append(f"Trang {expected}-{total} chưa thuộc module nào")
    return warnings


def export_module(name: str, config: dict, manual: Manual, out_dir: Path, args) -> dict:
    first, last = config["pages"] or (1, len(manual.pages))
    pages = manual.pages[first - 1:last]
    texts = [render_page(page) for page in pages]
    bodies = [f"{page_marker(page)}\n\n{text}".rstrip() for page, text in zip(pages, texts)]

    header = f"<!-- {name} | {config['title']} | {manual.path.name} | PDF {first}-{last} -->\n\n"
    content = header + "\n\n".join(bodies) + "\n"
    write_text(out_dir / "modules" / f"{name}.md", content)
    files = {"md": f"modules/{name}.md"}

    if not args.no_json:
        write_json(out_dir / "modules" / f"{name}.json", {
            "module": name, "title": config["title"], "source_pdf": manual.path.name,
            "pdf_page_start": first, "pdf_page_end": last,
            "pages": [{"pdf_page": p.number, "printed_page": p.printed or None, "part": p.part,
                       "chapter": p.chapter,
                       "headings": [{"level": lv, "title": t} for lv, t in p.headings],
                       "text": text} for p, text in zip(pages, texts)],
        })
        files["json"] = f"modules/{name}.json"

    chunk_info = []
    if not args.no_chunks:
        # Chừa chỗ cho dòng ghi chú đầu chunk để cả file không vượt giới hạn.
        groups = split_chunks(pages, bodies, args.max_pages, args.max_chars - 600)
        for order, group in enumerate(groups, start=1):
            start, end = pages[group[0]], pages[group[-1]]
            chapters = list(dict.fromkeys(pages[i].chapter or pages[i].part for i in group))
            note = f"<!-- {name} | part {order}/{len(groups)} | PDF {start.number}-{end.number} -->\n\n"
            text = note + "\n\n".join(bodies[i] for i in group) + "\n"
            filename = f"chunks/{name}_part{order:02d}_p{start.number:04d}-{end.number:04d}.md"
            write_text(out_dir / filename, text)
            if len(text) > args.max_chars:
                log(f"  [CẢNH BÁO] {filename}: riêng một trang đã vượt giới hạn ký tự")
            chunk_info.append({"file": filename, "pdf_page_start": start.number,
                               "pdf_page_end": end.number, "page_count": len(group),
                               "char_count": len(text), "chapters": [c for c in chapters if c]})

    log(f"  {name}: trang {first}-{last}, {len(pages)} trang, "
        f"{len(content):,} ký tự, {len(chunk_info)} chunk")
    return {"module": name, "title": config["title"], "status": "ok",
            "source_pdf": manual.path.name, "pdf_page_start": first, "pdf_page_end": last,
            "page_count": len(pages), "char_count": len(content),
            "empty_pages": [p.number for p, t in zip(pages, texts) if not t],
            "files": files, "chunks": chunk_info}


def remove_stale_chunks(out_dir: Path, manifest: dict) -> None:
    """Xóa chunk của lần chạy trước không còn dùng (chỉ các file ghi trong manifest cũ)."""
    try:
        old = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    current = {c["file"] for m in manifest["modules"] for c in m.get("chunks", [])}
    rebuilt = {m["module"] for m in manifest["modules"]}
    for module in old.get("modules", []):
        if module["module"] not in rebuilt:
            continue
        for chunk in module.get("chunks", []):
            name = Path(chunk["file"]).name
            if f"chunks/{name}" not in current:
                try:
                    (out_dir / "chunks" / name).unlink()
                except FileNotFoundError:
                    pass
                except OSError as exc:
                    log(f"  [CẢNH BÁO] Không xóa được chunk cũ {name}: {exc}")


def write_removed(manual: Manual, out_dir: Path) -> None:
    """Liệt kê mọi dòng đã bị coi là nhiễu để bạn kiểm tra không mất nội dung thật."""
    rows = [f"CÁC DÒNG ĐÃ BỎ KHỎI {manual.path.name} (số lần - nội dung)", ""]
    rows += [f"{count:>6}  {text}" for text, count in manual.removed.most_common()]
    write_text(out_dir / f"removed_lines_{manual.path.stem}.txt", "\n".join(rows) + "\n")


def extract_modules(manual: Manual, out_dir: Path, args) -> None:
    warnings = check_ranges(manual)
    for warning in warnings:
        log(f"[CẢNH BÁO] {warning}")

    log("Đang tách module")
    write_removed(manual, out_dir)
    results, extra = [], {}
    for name, config in MODULES.items():
        if args.only and name not in args.only:
            continue
        source = manual
        if config.get("pdf"):
            matches = [p for p in sorted(manual.path.parent.glob(config["pdf"])) if p != manual.path]
            if not matches:
                log(f"  {name}: BỎ QUA, chưa có file khớp '{config['pdf']}' cạnh manual")
                results.append({"module": name, "title": config["title"], "status": "skipped",
                                "reason": f"Không có file {config['pdf']}", "chunks": []})
                continue
            path = matches[-1]
            if path not in extra:
                extra[path] = load_manual(path)
                write_removed(extra[path], out_dir)
            source = extra[path]
        results.append(export_module(name, config, source, out_dir, args))

    manifest = {
        "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "source_pdf": manual.path.name,
        "pdf_page_count": len(manual.pages),
        "page_numbering": "pdf_page đếm từ 1; pdf_index = pdf_page - 1",
        "page_offsets": page_offsets(manual.pages),
        "chunk_limits": {"max_pages": args.max_pages, "max_chars": args.max_chars},
        "warnings": warnings,
        "modules": results,
    }
    remove_stale_chunks(out_dir, manifest)
    if args.only:  # chạy một phần: giữ lại thông tin các module khác từ manifest cũ
        try:
            old = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
            fresh = {m["module"]: m for m in results}
            merged = {m["module"]: m for m in old.get("modules", [])} | fresh
            manifest["modules"] = [merged[n] for n in MODULES if n in merged]
        except (OSError, ValueError):
            pass
    write_json(out_dir / "manifest.json", manifest)
    done = [m for m in results if m["status"] == "ok"]
    log(f"Đã ghi manifest.json: {len(done)} module, {sum(len(m['chunks']) for m in done)} chunk")


# =============================================================================
# 7. DÒNG LỆNH
# =============================================================================

def positive_int(value: str) -> int:
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("phải lớn hơn 0")
    return number


def main() -> None:
    # Terminal Windows mặc định có thể không phải UTF-8, dễ lỗi khi in tiếng Việt.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(
        description="Tách DaVinci Resolve Reference Manual thành module/chunk cho LLM.")
    parser.add_argument("--toc", action="store_true", help="chỉ xuất mục lục và bảng số trang")
    parser.add_argument("--extract", action="store_true", help="chỉ tách module và chunk")
    parser.add_argument("--scan", action="store_true", help="quét tiêu đề thay vì dùng bookmark")
    parser.add_argument("--pdf", type=Path, default=SCRIPT_DIR / DEFAULT_PDF, help="đường dẫn PDF")
    parser.add_argument("--out", type=Path, default=SCRIPT_DIR / "output", help="thư mục đầu ra")
    parser.add_argument("--only", nargs="+", choices=list(MODULES), metavar="MODULE",
                        help="chỉ xử lý các module này")
    parser.add_argument("--max-pages", type=positive_int, default=MAX_CHUNK_PAGES)
    parser.add_argument("--max-chars", type=positive_int, default=MAX_CHUNK_CHARS)
    parser.add_argument("--no-chunks", action="store_true", help="không chia chunk")
    parser.add_argument("--no-json", action="store_true", help="không xuất JSON từng module")
    args = parser.parse_args()
    if args.max_chars < 5000:
        parser.error("--max-chars tối thiểu là 5000")

    pdf_path = args.pdf.expanduser().absolute()
    if not pdf_path.is_file():
        sys.exit(f"[LỖI] Không thấy file: {pdf_path}\n"
                 f"      Đặt PDF cạnh script hoặc dùng --pdf \"đường/dẫn/file.pdf\"")
    out_dir = args.out.expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    started = time.time()
    run_all = not (args.toc or args.extract)
    manual = load_manual(pdf_path, force_scan=args.scan)
    if args.toc or run_all:
        write_toc(manual, out_dir)
    if args.extract or run_all:
        extract_modules(manual, out_dir, args)
    log(f"Hoàn tất sau {time.time() - started:.0f} giây. Kết quả ở: {out_dir}")


if __name__ == "__main__":
    main()
