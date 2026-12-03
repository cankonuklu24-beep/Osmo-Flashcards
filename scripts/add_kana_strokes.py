#!/usr/bin/env python3
"""
Adds hiragana and katakana stroke order to public/data/kanji/bundle-*.json (same format as
the kanji: stroke paths in writing order and where each stroke's number goes).

Source: KanjiVG (https://github.com/KanjiVG/kanjivg, CC BY-SA 3.0). Point KANJIVG_DIR at a
checkout; a blob-less clone works because files are read with `git show`.

    KANJIVG_DIR=/tmp/kvg python3 scripts/add_kana_strokes.py
"""
import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUNDLES = ROOT / 'public' / 'data' / 'kanji'
KVG = os.environ.get('KANJIVG_DIR', '/tmp/kvg')

KANA = [chr(c) for c in range(0x3041, 0x3097)] + [chr(c) for c in range(0x30A1, 0x30FB)]


def read_svg(hexcode: str):
    r = subprocess.run(['git', '-C', KVG, 'show', f'HEAD:kanji/{hexcode}.svg'], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def main():
    bundles = {}
    added = 0
    missing = []
    for ch in KANA:
        hexcode = f'{ord(ch):05x}'
        svg = read_svg(hexcode)
        if not svg:
            missing.append(ch)
            continue
        paths = re.findall(r'<path[^>]*\sd="([^"]+)"', svg)
        nums = [[float(x), float(y)] for x, y in re.findall(r'<text transform="matrix\(1 0 0 1 ([\d.]+) ([\d.]+)\)"', svg)]
        if not paths:
            missing.append(ch)
            continue
        b = hexcode[-1]
        if b not in bundles:
            bundles[b] = json.loads((BUNDLES / f'bundle-{b}.json').read_text(encoding='utf-8'))
        bundles[b][hexcode] = {'k': ch, 's': paths, 'n': nums}
        added += 1
    for b, data in bundles.items():
        (BUNDLES / f'bundle-{b}.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'added {added} kana; not in KanjiVG: {"".join(missing)}')


if __name__ == '__main__':
    main()
