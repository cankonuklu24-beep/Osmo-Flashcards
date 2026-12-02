"""
Makes card pictures from Servier Medical Art (SMART, https://smart.servier.com, CC BY 4.0).

The SMART PowerPoint kits are prepared first with the tools in /tmp/smart2/tools:
labels.py removes the text labels and their pointer lines from chosen slides, renders the clean
slides at 200 dpi (/tmp/smart2/auto/<Kit>/sNN.png) and records where every label's line ended
(/tmp/smart2/auto/<Kit>/labels.json). Here a red ring is drawn where the textbook label pointed.

Picture specs:
  ('L', kit, slide, label, opts)  ring(s) where that label's line(s) ended
  ('C', kit, slide, label, opts)  cut out the drawing next to a label that had no line (e.g. one blood cell)
  ('M', kit, slide, rings, opts)  rings placed by hand, (cx, cy, r) as fractions of slide width
  ('K', kit, slide, 'RRGGBB', opts) ring the biggest patch of that colour (colour-coded maps)
  ('S', kit, slide, None, opts)   the whole drawing, no ring (opts near=(x, y) picks one drawing)
  ('F', kit, slide, ['RRGGBB'], opts) focus: keep those colours, fade the rest (opts tol, region, paint)
opts: k (ring size, fraction of the picture), push (how far the ring moves along the line),
      crop (x0, y0, x1, y1 as fractions of the slide) to override the automatic crop, idx (which tip).
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

AUTO = '/tmp/smart2/auto'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'community', 'servier')
RED, WHITE = (230, 30, 60), (255, 255, 255)
_cache = {}


def _slide(kit, slide):
    key = (kit, slide)
    if key in _cache:
        return _cache[key]
    im = Image.open(f'{AUTO}/{kit}/s{slide:02d}.png').convert('RGB')
    data = json.load(open(f'{AUTO}/{kit}/labels.json')).get(str(slide), {'labels': []})
    W, H = im.size
    # the layout's licence line (we credit SMART in the app instead)
    ImageDraw.Draw(im).rectangle((0, int(0.962 * H), W, int(0.986 * H)), fill=WHITE)
    f = 8
    small = np.asarray(im.resize((W // f, H // f))).astype(int)
    mask = small.sum(axis=2) < 735
    # the footer line and slide title are not part of the drawing
    mask[int(mask.shape[0] * 0.962):, :] = False
    lab, n = ndimage.label(ndimage.binary_dilation(mask, iterations=2))
    _cache[key] = (im, data, lab, f)
    return _cache[key]


def _comp_at(lab, f, x, y, reach=4):
    """component id at/near a pixel point (full-size coords)"""
    sx, sy = int(x / f), int(y / f)
    best = None
    for r in range(0, reach + 1):
        win = lab[max(0, sy - r): sy + r + 1, max(0, sx - r): sx + r + 1]
        ids = win[win > 0]
        if ids.size:
            best = int(np.bincount(ids).argmax())
            break
    return best


def _bbox_of(lab, f, ids):
    m = np.isin(lab, list(ids))
    ys, xs = np.nonzero(m)
    return xs.min() * f, ys.min() * f, (xs.max() + 1) * f, (ys.max() + 1) * f


def _all_tips(data, W, H):
    pts = []
    for l in data['labels']:
        for t in l['tips']:
            pts.append((t[0] * W, t[1] * H))
    return pts


def _slide_crop(kit, slide):
    im, data, lab, f = _slide(kit, slide)
    W, H = im.size
    ids = {c for (x, y) in _all_tips(data, W, H) if (c := _comp_at(lab, f, x, y)) is not None}
    if not ids:
        return 0, int(0.15 * H), W, int(0.95 * H)
    return _bbox_of(lab, f, ids)


def _ring(d, cx, cy, rx, ry, lw):
    d.ellipse((cx - rx - lw * .6, cy - ry - lw * .6, cx + rx + lw * .6, cy + ry + lw * .6), outline=WHITE, width=int(lw * 2.2))
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=RED, width=lw)


def _label(data, text):
    for l in data['labels']:
        if l['text'] == text:
            return l
    for l in data['labels']:
        if l['text'].lower().startswith(text.lower()):
            return l
    raise KeyError(f'label {text!r} not in {[l["text"] for l in data["labels"]]}')


def make(name, spec, max_side=720):
    kind, kit, slide, what = spec[:4]
    opts = spec[4] if len(spec) > 4 else {}
    im, data, lab, f = _slide(kit, slide)
    W, H = im.size
    im = im.copy()
    for eb in opts.get('erase', []):  # stray bits of neighbouring drawings (arrows)
        ImageDraw.Draw(im).rectangle((eb[0] * W, eb[1] * H, eb[2] * W, eb[3] * H), fill=WHITE)
    if opts.get('crop'):
        c = opts['crop']
        box = (int(c[0] * W), int(c[1] * H), int(c[2] * W), int(c[3] * H))
    elif kind == 'C':
        l = _label(data, what)
        cx, cy = (l['box'][0] + l['box'][2]) / 2 * W, (l['box'][1] + l['box'][3]) / 2 * H
        # nearest solid drawing above (or beside) the label; thin arrows are opened away
        g = 4
        m4 = np.asarray(im.resize((W // g, H // g))).astype(int).sum(axis=2) < 735
        m4 = ndimage.binary_opening(ndimage.binary_fill_holes(m4), iterations=opts.get('open', 2))
        lab4, _ = ndimage.label(m4)
        ys, xs = np.nonzero(lab4)
        dy = (ys * g - cy); dx = (xs * g - cx)
        dist = np.hypot(dx, np.where(dy > 0, dy * 3, dy))  # prefer things above the label
        cid = int(lab4[ys[dist.argmin()], xs[dist.argmin()]])
        box = _bbox_of(lab4, g, {cid})
    elif kind == 'K':
        box = _slide_crop(kit, slide)
    elif kind == 'S':
        if opts.get('near'):
            cid = _comp_at(lab, f, opts['near'][0] * W, opts['near'][1] * H, reach=40)
            box = _bbox_of(lab, f, {cid})
        else:
            box = _bbox_of(lab, f, set(np.unique(lab).tolist()) - {0})
    elif kind == 'F':
        box = _bbox_of(lab, f, set(np.unique(lab).tolist()) - {0})
    elif kind == 'M':
        ids = {c for (cx, cy, *_) in what if (c := _comp_at(lab, f, cx * W, cy * H, reach=12)) is not None}
        box = _bbox_of(lab, f, ids) if ids else (0, int(0.12 * H), W, int(0.95 * H))
    else:
        box = _slide_crop(kit, slide)
    bw, bh = box[2] - box[0], box[3] - box[1]
    r = opts.get('k', 0.045) * max(bw, bh)
    lw = max(4, int(max(bw, bh) * 0.008))
    d = ImageDraw.Draw(im)
    rings = []
    if kind == 'L':
        l = _label(data, what)
        tips = l['tips']
        if 'idx' in opts:
            tips = [tips[i] for i in opts['idx']]
        if not tips:  # label sat on the area itself
            bx = l['box']
            rings.append(((bx[0] + bx[2]) / 2 * W, (bx[1] + bx[3]) / 2 * H, r, r))
        for t in tips:
            tx, ty, bx_, by_ = t[0] * W, t[1] * H, t[2] * W, t[3] * H
            dx, dy = tx - bx_, ty - by_
            n = math.hypot(dx, dy) or 1
            p = opts.get('push', 0.6) * r
            rings.append((tx + dx / n * p, ty + dy / n * p, r, r))
    elif kind == 'K':
        # ring the biggest patch of one colour (colour-coded maps without pointer lines)
        g = 4
        arr = np.asarray(im.resize((W // g, H // g))).astype(int)
        col = np.array([int(what[i:i + 2], 16) for i in (0, 2, 4)])
        m4 = np.abs(arr - col).sum(axis=2) < opts.get('tol', 60)
        m4 = ndimage.binary_opening(m4, iterations=1)
        lab4, n = ndimage.label(m4)
        if n:
            sizes = ndimage.sum(m4, lab4, range(1, n + 1))
            cid = int(np.argmax(sizes)) + 1
            ys, xs = np.nonzero(lab4 == cid)
            rr = max(r, 0.6 * max(np.ptp(xs), np.ptp(ys)) * g)
            rings.append((xs.mean() * g, ys.mean() * g, rr, rr))
    elif kind == 'M':
        for ring in what:
            if len(ring) == 4:
                rings.append((ring[0] * W, ring[1] * H, ring[2] * W, ring[3] * H))
            else:
                rings.append((ring[0] * W, ring[1] * H, ring[2] * W, ring[2] * W))
    if kind == 'F':
        # focus: keep the target colour(s), fade everything else
        arr = np.asarray(im).astype(np.int16)
        keep = np.zeros(arr.shape[:2], bool)
        for hx in what:
            col = np.array([int(hx[i:i + 2], 16) for i in (0, 2, 4)])
            keep |= np.abs(arr - col).sum(axis=2) < opts.get('tol', 45)
        if opts.get('region'):
            rx0, ry0, rx1, ry1 = opts['region']
            reg = np.zeros_like(keep); reg[int(ry0 * H):int(ry1 * H), int(rx0 * W):int(rx1 * W)] = True
            keep &= reg
        keep = ndimage.binary_opening(keep, iterations=1)
        keep = ndimage.binary_dilation(keep, iterations=2)
        grey = arr.mean(axis=2, keepdims=True)
        faded = (0.25 * grey + 0.75 * 255).astype(np.int16).repeat(3, axis=2)
        faded = (0.82 * faded + 0.18 * arr).astype(np.int16)
        top = arr
        if opts.get('paint'):
            pc = np.array([int(opts['paint'][i:i + 2], 16) for i in (0, 2, 4)])
            top = (0.25 * arr + 0.75 * pc).astype(np.int16)
        out_arr = np.where(keep[..., None], top, faded).clip(0, 255).astype(np.uint8)
        im = Image.fromarray(out_arr)
        d = ImageDraw.Draw(im)
    for (cx, cy, rx, ry) in rings:
        _ring(d, cx, cy, rx, ry, lw)
    m = 0.03 * max(bw, bh)
    x0, y0, x1, y1 = box[0] - m, box[1] - m, box[2] + m, box[3] + m
    for (cx, cy, rx, ry) in rings:
        x0, y0, x1, y1 = min(x0, cx - rx - lw * 2), min(y0, cy - ry - lw * 2), max(x1, cx + rx + lw * 2), max(y1, cy + ry + lw * 2)
    out = im.crop((int(max(0, x0)), int(max(0, y0)), int(min(W, x1)), int(min(H, y1))))
    out.thumbnail((max_side, max_side))
    os.makedirs(OUT, exist_ok=True)
    out.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=80)
    return f'servier/{name}.webp'


def slug(s):
    s = ''.join(c.lower() if c.isalnum() else '-' for c in s)
    while '--' in s:
        s = s.replace('--', '-')
    return s.strip('-')
