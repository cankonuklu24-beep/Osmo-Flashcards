"""
Card pictures from Servier Medical Art (SMART, https://smart.servier.com), CC BY 4.0.
The kits (PowerPoint files) were rendered and each drawing cut out (see /tmp/servier tools);
this script adds a red ring to point at the part a card asks about, crops, and saves WebP.

    python3 scripts/servier_cards.py   (needs /tmp/servier/cut/<Kit>/sXX-gY.png)
"""
import json, os, sys
from PIL import Image, ImageDraw

CUT = '/tmp/servier/cut'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'community', 'servier')
os.makedirs(OUT, exist_ok=True)

def make(name, src, rings=(), crop=None, max_side=640):
    im = Image.open(os.path.join(CUT, src)).convert('RGB')
    W, H = im.size
    if rings:
        d = ImageDraw.Draw(im)
        lw = max(4, int(max(W, H) * 0.008))
        for (cx, cy, rx, ry) in rings:
            box = [(cx - rx) * W, (cy - ry) * H, (cx + rx) * W, (cy + ry) * H]
            halo = [box[0] - lw * 0.6, box[1] - lw * 0.6, box[2] + lw * 0.6, box[3] + lw * 0.6]
            d.ellipse(halo, outline=(255, 255, 255), width=int(lw * 2.2))
            d.ellipse(box, outline=(230, 30, 60), width=lw)
    if crop:
        x0, y0, x1, y1 = crop
        im = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    im.thumbnail((max_side, max_side))
    path = os.path.join(OUT, f'{name}.webp')
    im.save(path, 'WEBP', quality=82)
    return f'servier/{name}.webp'

SKULL_F = 'Bones/s06-g1.png'
SKULL_S = 'Bones/s06-g0.png'
COLUMN = 'Bones/s07-g0.png'
CAGE = 'Bones/s05-g1.png'
UPPER = 'Bones/s04-g0.png'
FULL = 'Bones/s03-g0.png'
BACK = 'Bones/s03-g2.png'
PELVIS = 'Bones/s10-g0.png'
FOOT = 'Bones/s34-g1.png'
HAND_CROP = (0.0, 0.58, 0.24, 1.0)
LEG_CROP = (0.3, 0.45, 0.52, 1.0)
ARM = 'Bones/s12-g0.png'

BONES = {
    'Frontal bone': (SKULL_F, [(0.5, 0.18, 0.33, 0.15)], None),
    'Parietal bone': (SKULL_S, [(0.38, 0.2, 0.15, 0.12)], None),
    'Temporal bone': (SKULL_S, [(0.42, 0.52, 0.1, 0.1)], None),
    'Zygomatic bone': (SKULL_F, [(0.2, 0.56, 0.08, 0.06), (0.8, 0.56, 0.08, 0.06)], None),
    'Maxilla': (SKULL_F, [(0.5, 0.66, 0.2, 0.07)], None),
    'Mandible': (SKULL_F, [(0.5, 0.88, 0.32, 0.11)], None),
    'Nasal bone': (SKULL_F, [(0.5, 0.44, 0.05, 0.05)], None),
    'Cervical vertebrae': (COLUMN, [(0.68, 0.1, 0.3, 0.1)], None),
    'Thoracic vertebrae': (COLUMN, [(0.66, 0.42, 0.32, 0.2)], None),
    'Lumbar vertebrae': (COLUMN, [(0.64, 0.72, 0.34, 0.11)], None),
    'Sacrum': (PELVIS, [(0.5, 0.37, 0.1, 0.18)], None),
    'Coccyx': (PELVIS, [(0.5, 0.62, 0.04, 0.05)], None),
    'Clavicle': (CAGE, [(0.3, 0.035, 0.2, 0.045), (0.7, 0.035, 0.2, 0.045)], None),
    'Scapula': (BACK, [(0.4, 0.27, 0.07, 0.08), (0.6, 0.27, 0.07, 0.08)], (0.2, 0.12, 0.8, 0.45)),
    'Sternum': (CAGE, [(0.5, 0.35, 0.06, 0.3)], None),
    'Ribs': (CAGE, [(0.25, 0.5, 0.17, 0.32), (0.75, 0.5, 0.17, 0.32)], None),
    'Humerus': (UPPER, [(0.205, 0.46, 0.045, 0.14)], (0.03, 0.25, 0.45, 0.72)),
    'Radius': (ARM, [(0.535, 0.43, 0.075, 0.22)], None),
    'Ulna': (ARM, [(0.69, 0.42, 0.065, 0.22)], None),
    'Carpals': (ARM, [(0.46, 0.69, 0.2, 0.05)], (0.0, 0.45, 1.0, 1.0)),
    'Metacarpals': (ARM, [(0.45, 0.785, 0.24, 0.05)], (0.0, 0.45, 1.0, 1.0)),
    'Phalanges (hand)': (ARM, [(0.45, 0.9, 0.3, 0.08)], (0.0, 0.45, 1.0, 1.0)),
    'Hip bone (os coxae)': (PELVIS, [(0.2, 0.45, 0.17, 0.35)], None),
    'Femur': ('Bones/s13-g0.png', [], None),
    'Patella': (FULL, [(0.403, 0.716, 0.022, 0.017)], LEG_CROP),
    'Tibia': (FULL, [(0.432, 0.83, 0.02, 0.09)], LEG_CROP),
    'Fibula': (FULL, [(0.39, 0.83, 0.014, 0.09)], LEG_CROP),
    'Tarsals': (FOOT, [(0.3, 0.75, 0.17, 0.1)], None),
    'Metatarsals': (FOOT, [(0.66, 0.76, 0.15, 0.06)], None),
    'Phalanges (foot)': (FOOT, [(0.92, 0.84, 0.07, 0.05)], None),
}

CELL = 'cell-base.png'  # Intracellular components kit, slide 16, labels and pointer lines removed
CELLS = {
    'Nucleus': (CELL, [(0.355, 0.435, 0.115, 0.135)], None),
    'Nucleolus': (CELL, [(0.375, 0.415, 0.05, 0.06)], None),
    'Cell membrane': (CELL, [(0.69, 0.15, 0.07, 0.075)], None),
    'Cytoplasm': (CELL, [(0.63, 0.56, 0.06, 0.065)], None),
    'Mitochondrion': (CELL, [(0.733, 0.458, 0.08, 0.07)], None),
    'Ribosome': (CELL, [(0.49, 0.625, 0.055, 0.045)], None),
    'Rough endoplasmic reticulum': (CELL, [(0.395, 0.61, 0.135, 0.095)], None),
    'Smooth endoplasmic reticulum': (CELL, [(0.24, 0.49, 0.065, 0.085)], None),
    'Golgi apparatus': (CELL, [(0.33, 0.265, 0.135, 0.085)], None),
    'Lysosome': (CELL, [(0.588, 0.25, 0.045, 0.05)], None),
    'Vacuole': (CELL, [(0.8, 0.7, 0.085, 0.08)], None),
    'Centriole': (CELL, [(0.568, 0.515, 0.05, 0.06)], None),
    'Cytoskeleton': ('Intracellular-components/s07-g5.png', [], None),
    'Vesicle': ('Cell-membrane/s15-g1.png', [(0.574, 0.427, 0.13, 0.14)], None),
}

def slug(s):
    return ''.join(c.lower() if c.isalnum() else '-' for c in s).strip('-').replace('--', '-')

if __name__ == '__main__':
    root = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'community')
    deck = json.load(open(os.path.join(root, 'skeletal-anatomy.json')))
    for card in deck['cards']:
        spec = BONES.get(card['front'])
        if spec:
            card['image'] = make('bone-' + slug(card['front']), spec[0], spec[1], spec[2])
    json.dump(deck, open(os.path.join(root, 'skeletal-anatomy.json'), 'w'), ensure_ascii=False, indent=1)
    print('bones', sum(1 for c in deck['cards'] if c.get('image')))
    deck = json.load(open(os.path.join(root, 'cell-biology.json')))
    for card in deck['cards']:
        spec = CELLS.get(card['front'])
        if spec:
            card['image'] = make('cell-' + slug(card['front']), spec[0], spec[1], spec[2])
    json.dump(deck, open(os.path.join(root, 'cell-biology.json'), 'w'), ensure_ascii=False, indent=1)
    print('cells', sum(1 for c in deck['cards'] if c.get('image')))
