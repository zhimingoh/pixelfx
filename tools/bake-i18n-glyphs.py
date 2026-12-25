#!/usr/bin/env python3
"""
将中 / 英 / 日 / 韩四语文案烘焙为 PixelFX 可直接使用的点阵字形模块（ES Module）。
默认输出到 src/fx/ui/_stage-clear-glyphs.js，同时支持：
  - 结算标题（clear / reward）
  - 封面主标题双行（cover_top / cover_bottom）

用法示例：
  python tools/bake-i18n-glyphs.py
  python tools/bake-i18n-glyphs.py --config my-texts.json
"""

import argparse
import json
import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Windows 常见粗体字体候选（按语言分别挑选笔画饱满、像素二值化后清晰易读的字体）
FONT_CANDIDATES = {
    "zh": [
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\NotoSansSC-VF.ttf",
        r"D:\AppCenter\PulzzGame\Unity\Assets\Bundles\Fonts\FusionPixel\FusionPixel-12px-zh_hans.ttf",
    ],
    "en": [
        r"C:\Windows\Fonts\impact.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"D:\AppCenter\PulzzGame\Unity\Assets\Bundles\Fonts\FusionPixel\FusionPixel-12px-latin.ttf",
    ],
    "ja": [
        r"C:\Windows\Fonts\YuGothB.ttc",
        r"C:\Windows\Fonts\msgothic.ttc",
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"D:\AppCenter\PulzzGame\Unity\Assets\Bundles\Fonts\FusionPixel\FusionPixel-12px-ja.ttf",
    ],
    "ko": [
        r"C:\Windows\Fonts\malgunbd.ttf",
        r"D:\AppCenter\PulzzGame\Unity\Assets\Bundles\Fonts\FusionPixel\FusionPixel-12px-ko.ttf",
    ],
}

# 默认四语言配置（包含结算标题 clear/reward + 封面主标题 cover_top/cover_bottom）
DEFAULT_PRESETS = {
    "clear": {
        "zh": {"text": "通关成功", "size": 22, "gap": 3, "threshold": 118, "scale": 2.0},
        "en": {"text": "STAGE CLEAR!", "size": 20, "gap": 2, "threshold": 120, "scale": 2.0},
        "ja": {"text": "ステージクリア", "size": 19, "gap": 2, "threshold": 116, "scale": 2.0},
        "ko": {"text": "스테이지 클리어", "size": 19, "gap": 2, "threshold": 116, "scale": 2.0},
    },
    "reward": {
        "zh": {"text": "恭喜获得", "size": 22, "gap": 3, "threshold": 118, "scale": 2.0},
        "en": {"text": "REWARDS!", "size": 21, "gap": 2, "threshold": 120, "scale": 2.0},
        "ja": {"text": "報酬獲得", "size": 22, "gap": 3, "threshold": 116, "scale": 2.0},
        "ko": {"text": "보상 획득", "size": 20, "gap": 2, "threshold": 116, "scale": 2.0},
    },
    "cover_top": {
        "zh": {"text": "想下班就下", "size": 21, "gap": 2, "threshold": 116, "scale": 2.0},
        "en": {"text": "CLOCK OUT:", "size": 21, "gap": 2, "threshold": 118, "scale": 2.0},
        "ja": {"text": "退社したいなら", "size": 18, "gap": 2, "threshold": 114, "scale": 2.0},
        "ko": {"text": "퇴근하려면", "size": 20, "gap": 2, "threshold": 114, "scale": 2.0},
    },
    "cover_bottom": {
        "zh": {"text": "100层", "size": 26, "gap": 3, "threshold": 122, "digit_threshold": 148, "scale": 2.3},
        "en": {"text": "100 FLOORS", "size": 24, "gap": 2, "threshold": 136, "digit_threshold": 148, "scale": 2.1},
        "ja": {"text": "100階", "size": 26, "gap": 3, "threshold": 122, "digit_threshold": 148, "scale": 2.3},
        "ko": {"text": "100층", "size": 26, "gap": 3, "threshold": 122, "digit_threshold": 148, "scale": 2.3},
    },
}


def pick_font(lang: str, size: int) -> tuple[ImageFont.FreeTypeFont, str]:
    for path in FONT_CANDIDATES.get(lang, []):
        if os.path.exists(path):
            return ImageFont.truetype(path, size=size), os.path.basename(path)
    raise FileNotFoundError(f"找不到语言 {lang} 可用的粗体字体文件")


def rasterize_phrase(
    text: str,
    lang: str,
    size: int,
    threshold: int,
    gap: int,
    scale: float,
    digit_threshold: int | None = None,
) -> dict:
    font, font_name = pick_font(lang, size)
    # 英文数字（如 100）在 CJK 字体里偏瘦，混合数字用 arialbd/impact 粗体更接近原版封面厚度且镂空清晰
    digit_font = None
    if lang != "en" and any(ch.isdigit() for ch in text):
        for cand in [r"C:\Windows\Fonts\arialbd.ttf", r"C:\Windows\Fonts\impact.ttf"]:
            if os.path.exists(cand):
                digit_font = ImageFont.truetype(cand, size=int(round(size * 1.12)))
                break

    raw_chars = []
    canvas_h = size * 3
    baseline_y = size

    min_top = canvas_h
    max_bot = 0

    for ch in text:
        if ch == " ":
            raw_chars.append({"ch": ch, "space": True, "w": max(4, size // 3)})
            continue
        is_digit = ch.isdigit()
        use_font = digit_font if (digit_font is not None and is_digit) else font
        use_thresh = digit_threshold if (digit_threshold is not None and is_digit) else threshold
        img = Image.new("L", (size * 3, canvas_h), 0)
        draw = ImageDraw.Draw(img)
        # 用 anchor="ls" 让不同字体（如数字与 CJK 汉字）严格共享同一基线
        draw.text((size // 2, baseline_y), ch, fill=255, font=use_font, anchor="ls")
        px = img.load()
        xs = []
        ys = []
        for y in range(canvas_h):
            for x in range(size * 3):
                if px[x, y] >= use_thresh:
                    xs.append(x)
                    ys.append(y)
        if not xs:
            raw_chars.append({"ch": ch, "space": True, "w": max(4, size // 3)})
            continue
        x0, x1 = min(xs), max(xs)
        y0, y1 = min(ys), max(ys)
        min_top = min(min_top, y0)
        max_bot = max(max_bot, y1)
        raw_chars.append({
            "ch": ch,
            "space": False,
            "img": img,
            "thresh": use_thresh,
            "x0": x0,
            "x1": x1,
            "y0": y0,
            "y1": y1,
        })

    if min_top > max_bot:
        min_top, max_bot = 0, size - 1
    phrase_h = max_bot - min_top + 1

    glyphs = []
    for item in raw_chars:
        if item["space"]:
            glyphs.append({"ch": item["ch"], "space": True, "w": item["w"]})
            continue
        img = item["img"]
        px = img.load()
        use_thresh = item["thresh"]
        x0, x1 = item["x0"], item["x1"]
        rows = []
        for y in range(min_top, max_bot + 1):
            row = "".join("#" if px[x, y] >= use_thresh else "." for x in range(x0, x1 + 1))
            rows.append(row)
        glyphs.append({
            "ch": item["ch"],
            "space": False,
            "w": x1 - x0 + 1,
            "rows": rows,
        })

    return {
        "text": text,
        "font": font_name,
        "h": phrase_h,
        "gap": gap,
        "scale": scale,
        "glyphs": glyphs,
    }


def main():
    parser = argparse.ArgumentParser(description="烘焙多语言 PixelFX 点阵字形表")
    parser.add_argument("--out", default="src/fx/ui/_stage-clear-glyphs.js", help="输出 JS 文件路径")
    parser.add_argument("--config", default=None, help="可选 JSON 配置文件，覆盖默认文案与字号")
    args = parser.parse_args()

    presets = DEFAULT_PRESETS
    if args.config:
        with open(args.config, "r", encoding="utf-8") as f:
            presets = json.load(f)

    baked = {}
    for preset_name, langs in presets.items():
        baked[preset_name] = {}
        for lang, cfg in langs.items():
            baked[preset_name][lang] = rasterize_phrase(
                text=cfg["text"],
                lang=lang,
                size=int(cfg.get("size", 20)),
                threshold=int(cfg.get("threshold", 118)),
                gap=int(cfg.get("gap", 2)),
                scale=float(cfg.get("scale", 2.0)),
                digit_threshold=int(cfg["digit_threshold"]) if "digit_threshold" in cfg else None,
            )

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    lines = [
        "// 自动生成的多语言像素点阵字形表（由 tools/bake-i18n-glyphs.py 生成，请勿手工修改）。",
        "const RAW = " + json.dumps(baked, ensure_ascii=False, indent=2) + ";",
        "",
        "function compilePhrase(entry) {",
        "  let cursor = 0;",
        "  const letters = entry.glyphs.map((item) => {",
        "    const x = cursor;",
        "    cursor += item.w + entry.gap;",
        "    if (item.space) return { ch: item.ch, g: null, x, w: item.w, h: entry.h };",
        "    return {",
        "      ch: item.ch,",
        "      g: { w: item.w, rows: item.rows.map((row) => [...row].map((c) => c === '#')) },",
        "      x,",
        "      w: item.w,",
        "      h: entry.h,",
        "    };",
        "  });",
        "  const totalW = Math.max(0, cursor - entry.gap);",
        "  return { text: entry.text, font: entry.font, h: entry.h, w: totalW, gap: entry.gap, scale: entry.scale, letters };",
        "}",
        "",
        "export const PHRASES = Object.fromEntries(",
        "  Object.entries(RAW).map(([preset, langs]) => [",
        "    preset,",
        "    Object.fromEntries(Object.entries(langs).map(([lang, entry]) => [lang, compilePhrase(entry)])),",
        "  ])",
        ");",
        "",
        "export function getPhrase(preset = 'clear', lang = 'zh') {",
        "  const group = PHRASES[preset] ?? PHRASES.clear;",
        "  return group[lang] ?? group.zh;",
        "}",
    ]
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    for preset_name, langs in baked.items():
        for lang, info in langs.items():
            total_w = sum(g["w"] for g in info["glyphs"]) + info["gap"] * max(0, len(info["glyphs"]) - 1)
            print(f"[{preset_name}/{lang}] '{info['text']}' font={info['font']} size={total_w}x{info['h']} (at {info['scale']}x -> {int(total_w*info['scale'])}x{int(info['h']*info['scale'])})")


if __name__ == "__main__":
    main()
