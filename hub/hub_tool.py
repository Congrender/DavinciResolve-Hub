#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
hub_tool.py - Đóng gói nguồn cho từng bài học và kiểm tra JSON sau khi chưng cất.

    python hub_tool.py pack --core           # tạo gói cho các bài cốt lõi
    python hub_tool.py pack --only m06-09    # tạo gói cho một hoặc vài bài
    python hub_tool.py pack                  # tạo gói cho mọi bài
    python hub_tool.py check                 # kiểm tra mọi file trong lessons/ và modules/
    python hub_tool.py modules               # tạo modules/*.json từ curriculum.json
    python hub_tool.py status                # xem tiến độ
    python hub_tool.py build                 # gộp bài học và dữ liệu tra cứu vào web/data/ cho web app

Lệnh check cần:  pip install jsonschema
"""

import argparse
import json
import re
import sys
from pathlib import Path

import hub_reference

HUB = Path(__file__).resolve().parent
EXTRACTED = HUB.parent / "output" / "modules"   # kết quả của extract_manual.py
MAX_PACK_CHARS = 150_000
IDENTITY = ("id", "module_id", "title_vi", "title_en", "level",
            "estimated_minutes", "core", "sources")


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        sys.exit(f"[LỖI] Không thấy {path}")


def write_text(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


def dump(data):
    return json.dumps(data, ensure_ascii=False, indent=2)


def load_lessons():
    """Trả về {id bài: thông tin bài}, đã gắn module_id."""
    course = read_json(HUB / "curriculum.json")
    return course, {lesson["id"]: {**lesson, "module_id": module["id"]}
                    for module in course["modules"] for lesson in module["lessons"]}


def load_pages(course):
    """Đọc JSON đã trích xuất thành {(nguồn, trang PDF): nội dung trang}."""
    by_pdf = {info["pdf"]: name for name, info in course["sources"].items()}
    pages = {}
    for path in sorted(EXTRACTED.glob("*.json")):
        data = read_json(path)
        source = by_pdf.get(data["source_pdf"])
        for page in data["pages"] if source else []:
            pages[source, page["pdf_page"]] = page
    if not pages:
        sys.exit(f"[LỖI] Chưa có dữ liệu ở {EXTRACTED}. Hãy chạy extract_manual.py trước.")
    return pages


def lesson_pages(lesson, pages):
    result = []
    for part in lesson["sources"]:
        for number in range(part["start"], part["end"] + 1):
            page = pages.get((part["source"], number))
            if page is None:
                sys.exit(f"[LỖI] {lesson['id']}: thiếu trang {number} của nguồn {part['source']}")
            result.append((part["source"], page))
    return result


def section_list(lesson, pages):
    """Đánh mã H01, H02... cho mọi tiêu đề trong bài, bỏ tên chương và tên phần."""
    found = [(source, page["pdf_page"], head["title"])
             for source, page in lesson_pages(lesson, pages)
             for head in page["headings"] if head["level"] >= 3 or source == "new_features"]
    return {f"H{index:02d}": item for index, item in enumerate(found, start=1)}


def cmd_pack(args):
    course, lessons = load_lessons()
    pages = load_pages(course)
    unknown = set(args.only or []) - set(lessons)
    if unknown:
        sys.exit(f"[LỖI] Không có bài: {', '.join(sorted(unknown))}")
    prompt = (HUB / "prompt_chung_cat.md").read_text(encoding="utf-8").strip()
    schema = read_json(HUB / "hub.schema.json")
    schema["$ref"] = "#/definitions/lesson"     # gói bài học chỉ cần phần lesson
    for key in ("oneOf", "title"):
        schema.pop(key)
    for key in ("module", "track"):
        schema["definitions"].pop(key)
    compact = json.dumps(schema, ensure_ascii=False, separators=(",", ":"))

    count = 0
    for lesson_id, lesson in lessons.items():
        if (args.only and lesson_id not in args.only) or (args.core and not lesson["core"]):
            continue
        identity = {"schema_version": "1.0", "type": "lesson",
                    **{key: lesson[key] for key in IDENTITY}}
        sections = "\n".join(f"{code} | {source} p.{number} | {title}" for code,
                             (source, number, title) in section_list(lesson, pages).items())
        body, current = [], None
        for source, page in lesson_pages(lesson, pages):
            if source != current:
                body.append(f"=== SOURCE: {source} ===")
                current = source
            body.append(f"--- PAGE {page['pdf_page']} ---\n\n{page['text']}")
        others = "\n".join(f"{key}: {item['title_vi']}" for key, item in lessons.items()
                           if key != lesson_id)
        text = (f"{prompt}\n\n# SCHEMA\n\n{compact}\n\n# THÔNG TIN BÀI (chép nguyên)\n\n"
                f"{dump(identity)}\n\n# DANH SÁCH MỤC\n\n{sections}\n\n"
                f"# CÁC BÀI KHÁC (để chọn related_lesson_ids)\n\n{others}\n\n"
                f"# NGUỒN\n\n" + "\n\n".join(body) + "\n\n# HẾT NGUỒN\n\n"
                f"Hãy trả về JSON của bài {lesson_id} theo đúng nhiệm vụ ở đầu.\n")
        write_text(HUB / "packs" / f"{lesson_id}.md", text)
        note = "  <-- DÀI, nên tách bài" if len(text) > MAX_PACK_CHARS else ""
        print(f"{lesson_id}  {len(text):>8,} ký tự  {lesson['title_vi']}{note}")
        count += 1
    print(f"Đã tạo {count} gói trong {HUB / 'packs'}")


def collect_refs(node):
    """Gom mọi manual_page_ref ở bất kỳ tầng nào."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "manual_page_ref":
                yield from value
            else:
                yield from collect_refs(value)
    elif isinstance(node, list):
        for item in node:
            yield from collect_refs(item)


def check_lesson(data, path, lessons, pages):
    """Các lỗi mà JSON Schema không tự bắt được."""
    planned = lessons.get(data["id"])
    if planned is None:
        return [f"id {data['id']} không có trong curriculum.json"]
    errors = []
    if path.stem != data["id"]:
        errors.append(f"tên file phải là {data['id']}.json")
    errors += [f"{key} khác với curriculum.json" for key in IDENTITY if data[key] != planned[key]]

    ids = {}
    for group in ("concepts", "steps", "illustrations", "quiz"):
        ids[group] = [item["id"] for item in data[group]]
        if len(set(ids[group])) != len(ids[group]):
            errors.append(f"{group} có id bị trùng")
    for concept in data["concepts"]:
        for ref in concept.get("illustration_ids", []):
            if ref not in ids["illustrations"]:
                errors.append(f"{concept['id']} trỏ tới hình không tồn tại: {ref}")
    for question in data["quiz"]:
        options = [option["id"] for option in question["options"]]
        if len(set(options)) != len(options) or question["correct_option_id"] not in options:
            errors.append(f"{question['id']}: lựa chọn trùng id hoặc đáp án đúng không tồn tại")
        for ref in question.get("concept_ids", []):
            if ref not in ids["concepts"]:
                errors.append(f"{question['id']} trỏ tới concept không tồn tại: {ref}")
    for ref in collect_refs(data):
        if not any(part["source"] == ref["source"] and part["start"] <= ref["page"] <= part["end"]
                   for part in planned["sources"]):
            errors.append(f"trang {ref['source']} {ref['page']} nằm ngoài dải của bài")
    for ref in data["related_lesson_ids"]:
        if ref not in lessons or ref == data["id"]:
            errors.append(f"bài liên quan không hợp lệ: {ref}")

    sections = section_list(planned, pages)
    for code in sections.keys() - data["coverage"].keys():
        errors.append(f"coverage thiếu {code}: {sections[code][2]}")
    for code, target in data["coverage"].items():
        if code not in sections:
            errors.append(f"coverage có mã lạ: {code}")
        elif not target.startswith("skip:"):
            for ref in re.split(r",\s?", target):
                if ref not in ids["concepts"] + ids["steps"]:
                    errors.append(f"coverage {code} trỏ tới id không tồn tại: {ref}")
    return sorted(errors)


def cmd_check(args):
    try:
        import jsonschema
    except ImportError:
        sys.exit("[LỖI] Chưa có jsonschema. Hãy chạy:  pip install jsonschema")
    course, lessons = load_lessons()
    pages = load_pages(course)
    schema = read_json(HUB / "hub.schema.json")
    files = args.files or sorted((HUB / "lessons").glob("*.json")) + sorted((HUB / "modules").glob("*.json"))
    failed = 0
    for path in files:
        try:
            data = json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError) as exc:
            print(f"LỖI  {path.name}: không đọc được JSON ({exc})")
            failed += 1
            continue
        kind = data.get("type") if isinstance(data, dict) else None
        if kind not in ("lesson", "module"):
            errors = ['thiếu "type": "lesson" hoặc "module"']
        else:
            # Kiểm trực tiếp theo loại để thông báo lỗi chỉ đúng chỗ sai.
            rule = {"$ref": f"#/definitions/{kind}", "definitions": schema["definitions"]}
            errors = [f"{'/'.join(map(str, e.absolute_path)) or '(gốc)'}: {e.message[:200]}"
                      for e in jsonschema.Draft7Validator(rule).iter_errors(data)]
            if not errors and kind == "lesson":
                errors = check_lesson(data, path, lessons, pages)
            elif not errors:
                errors = [f"bài không tồn tại: {i}" for i in data["lesson_ids"] if i not in lessons]
        failed += bool(errors)
        print(f"{'LỖI ' if errors else 'OK  '} {path.name}")
        for error in errors:
            print(f"      - {error}")
        if not errors and kind == "lesson":
            skipped = sum(v.startswith("skip:") for v in data["coverage"].values())
            practice = sum(x["basis"] == "practice" for x in data["pro_tips"] + data["common_pitfalls"])
            print(f"      {len(data['coverage'])} mục, bỏ qua {skipped}; "
                  f"{practice} mẹo/lỗi dựa trên kinh nghiệm cần người kiểm")
    print(f"Đã kiểm {len(files)} file, {failed} file có lỗi")
    sys.exit(1 if failed else 0)


def cmd_modules(args):
    course, _ = load_lessons()
    for module in course["modules"]:
        data = {"schema_version": "1.0", "type": "module",
                **{key: module[key] for key in ("id", "title_vi", "title_en", "stage",
                                                "level", "tracks", "summary")},
                "lesson_ids": [lesson["id"] for lesson in module["lessons"]]}
        write_text(HUB / "modules" / f"{module['id']}.json", dump(data) + "\n")
    print(f"Đã tạo {len(course['modules'])} file trong {HUB / 'modules'}")


def cmd_status(args):
    course, lessons = load_lessons()
    done = {path.stem for path in (HUB / "lessons").glob("*.json")}
    for module in course["modules"]:
        ids = [lesson["id"] for lesson in module["lessons"]]
        print(f"{module['id']}  {len(done & set(ids)):>2}/{len(ids):<2}  {module['title_vi']}")
    core = {key for key, lesson in lessons.items() if lesson["core"]}
    print(f"Cốt lõi: {len(done & core)}/{len(core)}   Tất cả: {len(done & set(lessons))}/{len(lessons)}")


def cmd_build(args):
    """Gộp curriculum + mọi bài trong lessons/ thành một file dữ liệu cho web app."""
    course, planned = load_lessons()
    lessons = {}
    for path in sorted((HUB / "lessons").glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8-sig"))
        except ValueError as exc:
            sys.exit(f"[LỖI] {path.name} không phải JSON hợp lệ: {exc}")
        if data.get("id") not in planned:
            sys.exit(f"[LỖI] {path.name}: id '{data.get('id')}' không có trong curriculum.json")
        data.pop("coverage", None)      # chỉ dùng để kiểm tra, web không cần
        lessons[data["id"]] = data
    modules = [{**{key: module[key] for key in ("id", "title_vi", "title_en", "stage",
                                                "level", "tracks", "summary")},
                "lessons": [{key: lesson[key] for key in ("id", "title_vi", "title_en", "core")}
                            for lesson in module["lessons"]]}
               for module in course["modules"]]
    payload = {"course": course["course"], "stages": course["stages"],
               "modules": modules, "lessons": lessons}
    inline, reference = hub_reference.build(course)
    payload.update(inline)
    # Phần nặng (danh mục, mục lục tài liệu) chỉ được trang tải khi cần.
    write_text(HUB / "web" / "data" / "hub-ref.js",
               "/* File tự sinh bởi: python hub_tool.py build. Đừng sửa tay. */\n"
               f"window.HUB_REF = {json.dumps(reference, ensure_ascii=False, separators=(',', ':'))};\n")
    target = HUB / "web" / "data" / "hub-data.js"
    write_text(target, "/* File tự sinh bởi: python hub_tool.py build. Đừng sửa tay. */\n"
                       f"window.HUB_DATA = {json.dumps(payload, ensure_ascii=False, indent=1)};\n")
    print(f"Đã gộp {len(lessons)} bài vào {target} ({target.stat().st_size / 1024:.0f} KB)")
    print("Danh mục: " + ", ".join(f"{key} {value}" for key, value in inline["counts"].items()))


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Đóng gói và kiểm tra bài học cho Interactive Hub.")
    commands = parser.add_subparsers(dest="command", required=True)
    pack = commands.add_parser("pack", help="tạo gói prompt + nguồn cho từng bài")
    pack.add_argument("--only", nargs="+", metavar="ID", help="chỉ các bài này, ví dụ m06-09")
    pack.add_argument("--core", action="store_true", help="chỉ các bài cốt lõi")
    pack.set_defaults(run=cmd_pack)
    check = commands.add_parser("check", help="kiểm tra JSON bài học và module")
    check.add_argument("files", nargs="*", type=Path)
    check.set_defaults(run=cmd_check)
    commands.add_parser("modules", help="tạo file module").set_defaults(run=cmd_modules)
    commands.add_parser("status", help="xem tiến độ").set_defaults(run=cmd_status)
    commands.add_parser("build", help="tạo dữ liệu cho web app").set_defaults(run=cmd_build)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
