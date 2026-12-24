#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dữ liệu tra cứu cho web app: Danh mục, mục lục tài liệu, phím tắt, điểm mới, nhóm tra nhanh.
Được gọi bởi `python hub_tool.py build`, không cần chạy riêng.

Chỉ lấy TÊN mục và SỐ TRANG từ tài liệu của Blackmagic. Không bao giờ ghi nội dung nguyên văn ra web.
"""

import json
import re
import sys
from pathlib import Path

HUB = Path(__file__).resolve().parent
CONTENT = HUB / "content"
OUTPUT = HUB.parent / "output"
STUDIO = re.compile(r"\s*\((?:Studio Version Only|Studio Only)\)", re.I)
ABBR = re.compile(r"\s*\[([^\]]+)\]\s*$")

# Mục cấp 3 trong chương node nhưng không phải node.
NOT_A_NODE = re.compile(
    r"^(The )?Common Controls|Modifiers?$|^(Particle|VR|3D|USD) Nodes?$|^USD (Lights|Material|Scene)|^Universal Scene|"
    r"^Fusion VR 180|^Apple Immersive Option|^ColorFX|^Revival|^Color$|^Krokodove$|Keyboard Shortcuts|"
    r"^(Introduction|Using|How|What|About|Working|Working With|Setting|Adding|Creating)\b|Toolset|Overview", re.I)
PALETTES = {
    "Camera Raw Palette", "Primaries Palette", "HDR Palette", "RGB Mixer", "Curves", "ColorSlice", "Color Warper",
    "Secondary Qualifiers", "Secondary Windows", "Magic Mask", "Motion Tracking Windows",
    "Sizing and Image Stabilization", "The Motion Effects and Blur Palettes", "Combining Keys and Using Mattes",
}
WINDOWS = {"Command": "Ctrl", "Option": "Alt"}


def read(path):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        sys.exit(f"[LỖI] Không thấy {path}")
    except ValueError as exc:
        sys.exit(f"[LỖI] {path.name} không phải JSON hợp lệ: {exc}")


def build_catalog(toc):
    """Mỗi dòng: [loại, tên, viết tắt, chương, trang, chỉ có ở Studio]."""
    rows, chapter, parent, part = [], "", "", ""
    for entry in toc:
        level, title, page = entry["level"], entry["title"].strip(), entry["pdf_page"]
        if level == 1:
            part, chapter, parent = title, "", ""
            continue
        if level == 2:
            chapter, parent = title, ""
        if level == 3:
            parent = title
        kind = None
        if part == "Fusion Page Effects" and level in (3, 4):
            if chapter == "Modifiers":
                kind = "modifier" if level == 3 and title != "Modifiers" else None
            elif ABBR.search(title):
                kind = "node"
            elif level == 3 and chapter in ("Shape Nodes", "VR Nodes") and not NOT_A_NODE.search(title):
                kind = "node"
        elif part == "Resolve FX Overview" and level == 3 and page >= 3528:
            kind = "resolvefx"
        elif chapter == "Fairlight FX" and level == 4 and parent in ("Track FX", "Insert Effects"):
            kind = "fairlightfx"
        elif part in ("Color", "Color Page Effects") and level == 2 and title in PALETTES:
            kind = "palette"
        elif part == "Menu Descriptions" and level == 2:
            kind = "menu"
        if not kind:
            continue
        studio = bool(STUDIO.search(title))
        name = STUDIO.sub("", title).strip()
        match = ABBR.search(name)
        abbr = match.group(1) if match else ""
        name = ABBR.sub("", name)
        group = "" if kind in ("palette", "menu") else re.sub(r"^Resolve FX ", "", chapter)
        rows.append([kind, name, abbr, group, page, int(studio)])
    seen, unique = set(), []
    for row in rows:
        key = (row[0], row[1], row[4])
        if key not in seen:
            seen.add(key)
            unique.append(row)
    return unique


def build_manual(toc):
    """Mục lục cấp 1 đến 4 của Reference Manual: [cấp, trang, tên]."""
    return [[e["level"], e["pdf_page"], e["title"].strip()] for e in toc
            if e["level"] <= 4 and e["title"].strip() != "Contents"]


def build_guide():
    """Mục lục New Features Guide, đọc từ tiêu đề # và ## trong bản đã trích."""
    rows, page = [], 0
    for path in sorted((OUTPUT / "chunks").glob("08_whats_new*.md")):
        for line in path.read_text(encoding="utf-8").splitlines():
            mark = re.match(r"--- PAGE (\d+)", line)
            if mark:
                page = int(mark.group(1))
                continue
            head = re.match(r"(#{1,2}) (.+)", line)
            if head and page > 6:
                row = [len(head.group(1)), page, head.group(2).strip()]
                if not rows or rows[-1][2] != row[2]:
                    rows.append(row)
    return rows


def to_windows(keys):
    return re.sub(r"Command|Option", lambda m: WINDOWS[m.group(0)], keys)


def build_shortcuts():
    contexts = []
    for context in read(CONTENT / "phim-tat.json")["contexts"]:
        keys = []
        for vi, en, mac, page, *windows in context["keys"]:
            guide = str(page).startswith("nf")
            keys.append({"vi": vi, "en": en, "mac": mac, "windows": windows[0] if windows else to_windows(mac),
                         "source": "new_features" if guide else "manual",
                         "page": int(str(page).removeprefix("nf"))})
        contexts.append({**context, "keys": keys})
    return contexts


def build(course):
    """Trả về (phần nhúng ngay vào hub-data.js, phần nặng ghi vào hub-ref.js)."""
    toc = read(OUTPUT / "toc.json")
    hub = read(CONTENT / "nhom-tra-nhanh.json")
    news = read(CONTENT / "diem-moi.json")
    modules = {module["id"] for module in course["modules"]}
    chapters = {entry["title"]: entry["pdf_page"] for entry in toc if entry["level"] == 1}
    for group in hub["groups"]:
        missing = [x for x in group["modules"] if x not in modules] + [x for x in group["chapters"] if x not in chapters]
        if missing:
            sys.exit(f"[LỖI] nhom-tra-nhanh.json, nhóm {group['id']}: không thấy {', '.join(missing)}")
        group["pages"] = [{"title": title, "page": chapters[title]} for title in group["chapters"]]
    catalog, manual, guide = build_catalog(toc), build_manual(toc), build_guide()
    counts = {}
    for row in catalog:
        counts[row[0]] = counts.get(row[0], 0) + 1
    inline = {"groups": hub["groups"], "stages_en": hub["stages_en"], "tips": hub["tips"],
              "tracks": [{**track, "title_en": hub["tracks_en"].get(track["id"], track["title_vi"])}
                         for track in course["tracks"]],
              "module_summaries_en": hub["module_summaries_en"],
              "shortcuts": build_shortcuts(), "news": news["items"], "news_areas": news["areas"],
              "counts": {**counts, "catalog": len(catalog), "manual": len(manual), "guide": len(guide)}}
    return inline, {"catalog": catalog, "manual": manual, "guide": guide}
