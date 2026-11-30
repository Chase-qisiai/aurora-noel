#!/usr/bin/env python3
"""Create an Aurora Noël HTML card with its pictures and scene embedded."""

import argparse
import base64
import html
import json
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

ASSETS = Path(__file__).resolve().parents[1] / "assets"
DEFAULT_NAME = "亲爱的朋友"
DEFAULT_MESSAGE = "圣诞快乐！愿今夜的星光，落在你身旁。"


def image_mime(data):
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def photo_url(path):
    data = path.read_bytes()
    mime = image_mime(data)
    if not mime and path.suffix.lower() in {".heic", ".heif"}:
        sips = shutil.which("sips")
        if sips:
            with TemporaryDirectory() as directory:
                converted = Path(directory) / "photo.jpg"
                result = subprocess.run(
                    [sips, "-s", "format", "jpeg", "-Z", "1920",
                     str(path.resolve()), "--out", str(converted)],
                    capture_output=True,
                )
                if result.returncode == 0 and converted.is_file():
                    data = converted.read_bytes()
                    mime = image_mime(data)
    if not mime:
        raise ValueError(f"无法读取图片「{path.name}」。请提供 JPEG、PNG、WebP 或 GIF；macOS 也支持 HEIC 和 HEIF。")
    encoded = base64.b64encode(data).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--name", default=DEFAULT_NAME, help="祝福对象")
    parser.add_argument("--message", default=DEFAULT_MESSAGE, help="祝福语，可包含换行")
    parser.add_argument("--output", required=True, type=Path, help="HTML 文件路径")
    parser.add_argument("photos", nargs="*", type=Path, help="按展示顺序排列的图片路径")
    args = parser.parse_args()
    if args.output.suffix.lower() not in {".html", ".htm"}:
        parser.error("输出文件扩展名须为 .html 或 .htm。")

    try:
        photos = [photo_url(path) for path in args.photos]
        template = (ASSETS / "card.html").read_text(encoding="utf-8")
        scene = (ASSETS / "scene.js").read_text(encoding="utf-8")
        values = {
            "NAME": html.escape(args.name if args.name.strip() else DEFAULT_NAME),
            "MESSAGE": html.escape(args.message if args.message.strip() else DEFAULT_MESSAGE),
            "PHOTOS": json.dumps(photos, separators=(",", ":")),
            "SCENE": re.sub(r"</script", lambda _: r"<\/script", scene, flags=re.I),
        }
        page = re.sub(r"@@(NAME|MESSAGE|PHOTOS|SCENE)@@", lambda match: values[match[1]], template)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open("x", encoding="utf-8", newline="\n") as output:
            output.write(page)
    except (OSError, ValueError) as error:
        parser.exit(1, f"生成失败：{error}\n")
    print(args.output.resolve())


if __name__ == "__main__":
    main()
