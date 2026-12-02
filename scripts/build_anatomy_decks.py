"""
Builds the two featured anatomy decks (skeleton + muscles) for the Community library.

Every picture is drawn here from simple shapes (original artwork, no copied illustrations):
one human figure, with the part on the card coloured in and the view zoomed to that area.

    python3 scripts/build_anatomy_decks.py

Writes public/data/community/anatomy/*.svg, skeletal-anatomy.json, muscular-anatomy.json
and adds both decks to public/data/community/index.json.
"""
import json
import os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'community')
OUT = os.path.join(ROOT, 'anatomy')
os.makedirs(OUT, exist_ok=True)

BONE, BONE_LINE = '#F4ECDC', '#7A6A55'
HI, HI_LINE = '#FF5A3C', '#A82A12'
DARK = '#3E342A'


def mirror(svg, cx):
    return f'<g transform="translate({2 * cx},0) scale(-1,1)">{svg}</g>'


# ---------------------------------------------------------------- skeleton
# Each part: (key, svg-maker(fill, line), mirrored?)
def long_bone(x1, y1, x2, y2, w, r1, r2):
    def make(fill, line):
        return (
            f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{line}" stroke-width="{w + 2.6}" stroke-linecap="round"/>'
            f'<circle cx="{x1}" cy="{y1}" r="{r1}" fill="{fill}" stroke="{line}" stroke-width="1.3"/>'
            f'<circle cx="{x2}" cy="{y2}" r="{r2}" fill="{fill}" stroke="{line}" stroke-width="1.3"/>'
            f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{fill}" stroke-width="{w}" stroke-linecap="round"/>'
        )
    return make


def shape(d):
    return lambda fill, line: f'<path d="{d}" fill="{fill}" stroke="{line}" stroke-width="1.3" stroke-linejoin="round"/>'


def group(*makers):
    return lambda fill, line: ''.join(m(fill, line) for m in makers)


def stroke_path(d, w):
    return lambda fill, line: (
        f'<path d="{d}" fill="none" stroke="{line}" stroke-width="{w + 2.4}" stroke-linecap="round"/>'
        f'<path d="{d}" fill="none" stroke="{fill}" stroke-width="{w}" stroke-linecap="round"/>'
    )


def blocks(x, y0, n, h, gap, w):
    return lambda fill, line: ''.join(
        f'<rect x="{x}" y="{y0 + i * (h + gap):.1f}" width="{w}" height="{h}" rx="1.6" fill="{fill}" stroke="{line}" stroke-width="1.1"/>'
        for i in range(n)
    )


def circles(points, r):
    return lambda fill, line: ''.join(
        f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{line}" stroke-width="1"/>' for x, y in points
    )


def digits(starts, length, w, segs=3):
    def make(fill, line):
        out = ''
        for (x, y, dx) in starts:
            for s in range(segs):
                ya = y + s * length / segs
                yb = y + (s + 1) * length / segs - 1.2
                xa = x + dx * s / segs
                xb = x + dx * (s + 1) / segs
                out += stroke_path(f'M{xa:.1f},{ya:.1f} L{xb:.1f},{yb:.1f}', w)(fill, line)
        return out
    return make


RIBS = []
for i, y in enumerate(range(118, 194, 8)):
    out_x = [88, 82, 79, 77, 77, 78, 80, 83, 87, 92][i]
    RIBS.append(stroke_path(f'M113,{y} Q{out_x - 4},{y - 5} {out_x},{y + 13}', 3))

SKELETON = [
    ('scapula', shape('M80,112 L96,117 L89,160 Z'), True),
    ('cervical', blocks(114.5, 92, 5, 2.6, 1.0, 11), False),
    ('thoracic', blocks(112, 112, 12, 5.4, 1.4, 16), False),
    ('ribs', group(*RIBS), True),
    ('lumbar', blocks(110.5, 196, 5, 6.4, 1.4, 19), False),
    ('hip', group(shape('M110,242 C96,230 81,234 79,250 C79,264 88,274 99,281 L108,285 C112,281 114,278 117,277 L111,262 Z'),
                  lambda f, l: f'<ellipse cx="103" cy="270" rx="4" ry="5" fill="{DARK}" opacity="0.55"/>'), True),
    ('sacrum', shape('M110,240 L130,240 L120,272 Z'), False),
    ('coccyx', shape('M117,273 L123,273 L120,283 Z'), False),
    ('sternum', shape('M114,112 L126,112 L125,170 L120,179 L115,170 Z'), False),
    ('clavicle', stroke_path('M114,110 Q96,103 78,110', 4), True),
    ('skull-base', lambda f, l: f'<ellipse cx="120" cy="42" rx="30" ry="33" fill="{BONE}" stroke="{BONE_LINE}" stroke-width="1.3"/>', False),
    ('frontal', shape('M92,40 C92,18 106,10 120,10 C134,10 148,18 148,40 L140,45 C130,40 110,40 100,45 Z'), False),
    ('parietal', shape('M90,44 C89,30 92,20 101,13 C96,24 95,34 95,45 Z'), True),
    ('temporal', shape('M90,46 L96,48 L97,65 L91,63 C89,58 89,52 90,46 Z'), True),
    ('zygomatic', shape('M97,56 L106,58 L104,66 L96,64 Z'), True),
    ('maxilla', shape('M106,59 L117,61 L117,72 L104,72 Z'), True),
    ('orbits', lambda f, l: f'<ellipse cx="108" cy="50" rx="7" ry="6" fill="{DARK}"/><ellipse cx="132" cy="50" rx="7" ry="6" fill="{DARK}"/>'
                            f'<path d="M116,60 L124,60 L122,67 L118,67 Z" fill="{DARK}"/>', False),
    ('nasal', shape('M117,49 L123,49 L122,58 L118,58 Z'), False),
    ('mandible', shape('M98,66 C98,80 108,91 120,91 C132,91 142,80 142,66 L136,68 C136,78 128,85 120,85 C112,85 104,78 104,68 Z'), False),
    ('humerus', long_bone(80, 114, 70, 200, 7, 6.5, 5.5), True),
    ('ulna', long_bone(73, 206, 67, 272, 3.6, 3.4, 2.6), True),
    ('radius', long_bone(64, 206, 56, 270, 4.2, 2.8, 3.6), True),
    ('carpals', circles([(56, 277), (61, 276), (66, 277), (58, 282), (63, 282), (54, 281), (68, 281), (60, 286)], 2.5), True),
    ('metacarpals', digits([(50, 289, -4), (55, 290, -1), (60, 290, 0), (65, 290, 1), (69, 288, 3)], 16, 2.2, 1), True),
    ('phalanges-hand', digits([(45, 307, -3), (54, 307, -1), (60, 307, 0), (66, 307, 1), (73, 306, 3)], 19, 1.9, 3), True),
    ('femur', long_bone(103, 281, 106, 372, 8, 7, 8), True),
    ('patella', lambda f, l: f'<ellipse cx="106" cy="378" rx="5.5" ry="6.5" fill="{f}" stroke="{l}" stroke-width="1.3"/>', True),
    ('fibula', long_bone(96, 391, 98, 458, 3.2, 3.2, 3.2), True),
    ('tibia', long_bone(108, 389, 108, 457, 7, 7.5, 5), True),
    ('tarsals', circles([(100, 464), (106, 463), (111, 465), (103, 469), (109, 470), (98, 469), (106, 474)], 3), True),
    ('metatarsals', digits([(96, 478, -3), (100, 479, -1), (105, 479, 0), (110, 479, 1), (114, 478, 2)], 13, 2.4, 1), True),
    ('phalanges-foot', digits([(93, 492, -1), (99, 492, -0.5), (105, 492, 0), (110, 492, 0.5), (116, 491, 1)], 7, 2, 2), True),
]

SKELETON_CARDS = [
    ('Frontal bone', 'Forehead bone; forms the front of the skull', ['frontal'], 'head'),
    ('Parietal bone', 'Pair of bones forming the top and sides of the skull', ['parietal'], 'head'),
    ('Temporal bone', 'Side of the skull around the ear', ['temporal'], 'head'),
    ('Zygomatic bone', 'Cheekbone', ['zygomatic'], 'head'),
    ('Maxilla', 'Upper jaw bone; holds the upper teeth', ['maxilla'], 'head'),
    ('Mandible', 'Lower jaw bone; the only skull bone that moves', ['mandible'], 'head'),
    ('Nasal bone', 'Small bones forming the bridge of the nose', ['nasal'], 'head'),
    ('Cervical vertebrae', 'The 7 neck vertebrae (C1–C7)', ['cervical'], 'neck'),
    ('Thoracic vertebrae', 'The 12 upper-back vertebrae that the ribs attach to (T1–T12)', ['thoracic'], 'torso'),
    ('Lumbar vertebrae', 'The 5 large lower-back vertebrae (L1–L5)', ['lumbar'], 'torso'),
    ('Sacrum', 'Triangle of 5 fused vertebrae at the back of the pelvis', ['sacrum'], 'pelvis'),
    ('Coccyx', 'Tailbone; small fused bones at the very bottom of the spine', ['coccyx'], 'pelvis'),
    ('Clavicle', 'Collarbone; joins the breastbone to the shoulder', ['clavicle'], 'torso'),
    ('Scapula', 'Shoulder blade; flat triangular bone of the upper back', ['scapula'], 'torso'),
    ('Sternum', 'Breastbone; flat bone in the middle of the chest', ['sternum'], 'torso'),
    ('Ribs', '12 pairs of curved bones that protect the heart and lungs', ['ribs'], 'torso'),
    ('Humerus', 'Upper arm bone, from the shoulder to the elbow', ['humerus'], 'arm'),
    ('Radius', 'Forearm bone on the thumb side', ['radius'], 'arm'),
    ('Ulna', 'Forearm bone on the little-finger side', ['ulna'], 'arm'),
    ('Carpals', 'The 8 small wrist bones', ['carpals'], 'hand'),
    ('Metacarpals', 'The 5 bones of the palm', ['metacarpals'], 'hand'),
    ('Phalanges (hand)', 'The 14 finger bones', ['phalanges-hand'], 'hand'),
    ('Hip bone (os coxae)', 'Pelvic bone made of the fused ilium, ischium and pubis', ['hip'], 'pelvis'),
    ('Femur', 'Thigh bone; the longest and strongest bone in the body', ['femur'], 'leg'),
    ('Patella', 'Kneecap', ['patella'], 'knee'),
    ('Tibia', 'Shinbone; the larger, inner bone of the lower leg', ['tibia'], 'leg-low'),
    ('Fibula', 'Thin outer bone of the lower leg', ['fibula'], 'leg-low'),
    ('Tarsals', 'The 7 ankle bones, including the heel bone (calcaneus)', ['tarsals'], 'foot'),
    ('Metatarsals', 'The 5 long bones of the foot', ['metatarsals'], 'foot'),
    ('Phalanges (foot)', 'The 14 toe bones', ['phalanges-foot'], 'foot'),
]

SKELETON_VIEWS = {
    'head': (70, 0, 100, 100), 'neck': (60, 20, 120, 110), 'torso': (40, 85, 160, 170),
    'pelvis': (60, 215, 120, 90), 'arm': (28, 95, 150, 190), 'hand': (28, 262, 56, 72),
    'leg': (50, 255, 120, 140), 'knee': (75, 340, 70, 70), 'leg-low': (60, 360, 100, 120),
    'foot': (86, 446, 68, 52), 'full': (10, 0, 220, 504),
}

# ---------------------------------------------------------------- muscles
SKIN, SKIN_LINE = '#FBE3D6', '#C98F7B'
MUS, MUS_LINE = '#E9A090', '#A8574A'
MHI, MHI_LINE = '#2F7CF6', '#123F94'


def silhouette(cx):
    half = (f'M{cx},16 C{cx - 18},16 {cx - 19},40 {cx - 12},56 L{cx - 8},62 L{cx - 8},70 L{cx - 28},80 '
            f'C{cx - 42},84 {cx - 46},96 {cx - 46},120 L{cx - 48},190 L{cx - 52},246 L{cx - 56},274 L{cx - 44},276 '
            f'L{cx - 40},248 L{cx - 34},190 L{cx - 30},150 L{cx - 27},122 L{cx - 26},150 L{cx - 22},200 L{cx - 28},242 '
            f'L{cx - 32},290 L{cx - 25},362 L{cx - 27},404 L{cx - 18},450 L{cx - 26},464 L{cx - 6},464 L{cx - 6},450 '
            f'L{cx - 5},404 L{cx - 4},362 L{cx - 2},292 L{cx},274')
    fill = f'<path d="{half} Z" fill="{SKIN}" stroke="{SKIN}" stroke-width="0.8"/>'
    line = f'<path d="{half}" fill="none" stroke="{SKIN_LINE}" stroke-width="1.4" stroke-linejoin="round"/>'
    return fill + mirror(fill, cx) + line + mirror(line, cx)


def mshape(d):
    return lambda fill, line: f'<path d="{d}" fill="{fill}" stroke="{line}" stroke-width="1.2" stroke-linejoin="round"/>'


FRONT = [  # (key, path for the viewer's left side; mirrored for the other side)
    ('trapezius', 'M92,60 L93,71 L73,81 L76,77 Z'),
    ('sternocleidomastoid', 'M89,52 L93,51 L99,75 L95,77 Z'),
    ('deltoid', 'M73,81 C61,84 55,96 57,118 L65,116 C66,104 70,94 79,88 Z'),
    ('pectoralis-major', 'M79,88 L99,84 L99,122 C90,128 78,124 70,116 C68,104 72,94 79,88 Z'),
    ('serratus-anterior', 'M72,124 L78,126 L75,132 L80,134 L76,140 L81,142 L76,149 L72,147 Z'),
    ('biceps-brachii', 'M64,119 C60,140 60,160 63,184 L70,182 C72,160 72,138 70,121 Z'),
    ('brachioradialis', 'M55,190 C51,210 51,226 53,246 L59,246 C61,226 63,208 65,190 Z'),
    ('external-oblique', 'M86,128 L73,128 C73,160 76,190 80,214 L90,214 L88,196 Z'),
    ('rectus-abdominis', 'M99,126 L99,198 L88,198 L86,128 Z'),
    ('adductor-longus', 'M98,262 L92,258 C90,280 92,300 94,312 L98,300 Z'),
    ('rectus-femoris', 'M85,258 C80,290 82,320 87,346 L92,346 C94,320 94,290 90,258 Z'),
    ('vastus-lateralis', 'M75,256 C69,290 71,330 79,354 L85,350 C81,320 79,290 83,258 Z'),
    ('vastus-medialis', 'M94,316 C100,330 100,350 94,358 L88,354 C90,340 90,328 94,316 Z'),
    ('sartorius', 'M77,244 L83,244 C91,290 97,320 98,352 L94,354 C92,320 84,290 77,244 Z'),
    ('tibialis-anterior', 'M81,372 C79,400 81,430 85,448 L89,446 C87,420 87,396 87,372 Z'),
    ('gastrocnemius', 'M91,372 C97,390 97,410 93,428 L89,426 C91,410 91,390 89,374 Z'),
]
BACK = [  # drawn for centre 300
    ('latissimus-dorsi', 'M290,118 L300,150 L300,206 C290,210 280,206 276,196 C272,170 270,140 272,128 L286,126 Z'),
    ('erector-spinae', 'M300,152 L292,152 L291,212 L300,214 Z'),
    ('trapezius', 'M300,56 L292,62 L272,81 L290,92 L300,152 Z'),
    ('infraspinatus', 'M287,97 L274,101 L276,118 L291,116 Z'),
    ('teres-major', 'M276,120 L291,118 L287,126 L274,128 Z'),
    ('deltoid', 'M272,81 C260,85 255,97 257,118 L265,116 C266,104 270,94 280,88 Z'),
    ('triceps-brachii', 'M257,121 C253,140 255,165 261,186 L268,184 C270,160 270,138 266,121 Z'),
    ('gluteus-medius', 'M276,227 C276,218 290,214 300,220 L300,233 C290,231 282,233 276,237 Z'),
    ('gluteus-maximus', 'M300,234 C288,232 276,238 272,253 C272,267 284,277 300,275 Z'),
    ('biceps-femoris', 'M271,278 C268,302 272,330 280,354 L286,352 C283,326 282,302 284,278 Z'),
    ('semitendinosus', 'M286,278 C288,304 292,330 294,354 L298,354 C298,330 297,304 297,278 Z'),
    ('gastrocnemius', 'M274,366 C268,386 272,408 282,420 L296,420 C300,404 298,382 296,366 Z'),
    ('soleus', 'M277,414 C277,430 283,441 287,447 L294,447 C296,437 296,425 294,419 Z'),
]

MUSCLE_CARDS = [
    ('Sternocleidomastoid', 'Neck strap from behind the ear to the breastbone; turns and bends the head', ['sternocleidomastoid'], 'front-up'),
    ('Trapezius', 'Diamond-shaped upper-back muscle; lifts and pulls back the shoulders', ['trapezius'], 'back-up'),
    ('Deltoid', 'Rounded shoulder cap; lifts the arm out to the side', ['deltoid'], 'both-up'),
    ('Pectoralis major', 'Large chest muscle; pulls the arm across the body', ['pectoralis-major'], 'front-up'),
    ('Biceps brachii', 'Front of the upper arm; bends the elbow', ['biceps-brachii'], 'front-up'),
    ('Triceps brachii', 'Back of the upper arm; straightens the elbow', ['triceps-brachii'], 'back-up'),
    ('Brachioradialis', 'Forearm muscle on the thumb side; helps bend the elbow', ['brachioradialis'], 'front-mid'),
    ('Serratus anterior', 'Saw-toothed muscle on the side of the ribs; moves the shoulder blade forward', ['serratus-anterior'], 'front-up'),
    ('Rectus abdominis', 'The “six-pack”; bends the trunk forward', ['rectus-abdominis'], 'front-mid'),
    ('External oblique', 'Side of the belly; twists and bends the trunk', ['external-oblique'], 'front-mid'),
    ('Latissimus dorsi', 'Broad muscle of the mid and lower back; pulls the arm down and back', ['latissimus-dorsi'], 'back-up'),
    ('Infraspinatus', 'Rotator-cuff muscle on the shoulder blade; turns the arm outward', ['infraspinatus'], 'back-up'),
    ('Teres major', 'Below the shoulder blade; pulls the arm down and in', ['teres-major'], 'back-up'),
    ('Erector spinae', 'Muscle columns along the spine; straighten and hold up the back', ['erector-spinae'], 'back-mid'),
    ('Gluteus maximus', 'Largest buttock muscle; extends the hip (standing up, climbing)', ['gluteus-maximus'], 'back-mid'),
    ('Gluteus medius', 'Upper outer buttock; lifts the leg out to the side', ['gluteus-medius'], 'back-mid'),
    ('Sartorius', 'Longest muscle in the body; runs diagonally across the front of the thigh', ['sartorius'], 'front-leg'),
    ('Rectus femoris', 'Middle quadriceps muscle; straightens the knee and lifts the thigh', ['rectus-femoris'], 'front-leg'),
    ('Vastus lateralis', 'Outer quadriceps muscle; straightens the knee', ['vastus-lateralis'], 'front-leg'),
    ('Vastus medialis', 'Inner quadriceps muscle just above the knee; straightens the knee', ['vastus-medialis'], 'front-leg'),
    ('Adductor longus', 'Inner thigh; pulls the leg toward the middle', ['adductor-longus'], 'front-leg'),
    ('Biceps femoris', 'Outer hamstring; bends the knee', ['biceps-femoris'], 'back-leg'),
    ('Semitendinosus', 'Inner hamstring; bends the knee', ['semitendinosus'], 'back-leg'),
    ('Tibialis anterior', 'Front of the shin; pulls the foot up', ['tibialis-anterior'], 'front-low'),
    ('Gastrocnemius', 'Two-headed calf muscle; points the foot down', ['gastrocnemius'], 'both-low'),
    ('Soleus', 'Flat calf muscle under the gastrocnemius; points the foot down', ['soleus'], 'back-low'),
]

MUSCLE_VIEWS = {
    'front-up': (40, 30, 120, 120), 'front-mid': (35, 100, 130, 130), 'front-leg': (50, 230, 100, 140),
    'front-low': (55, 350, 90, 110), 'back-up': (240, 40, 120, 120), 'back-mid': (240, 130, 120, 160),
    'back-leg': (250, 250, 100, 120), 'back-low': (255, 350, 90, 110), 'both-up': (40, 40, 320, 110),
    'both-low': (60, 350, 280, 110), 'full': (40, 8, 320, 470),
}


def render_skeleton(hl, view):
    parts = []
    for key, make, mirrored in SKELETON:
        on = key in hl
        fill, line = (HI, HI_LINE) if on else (BONE, BONE_LINE)
        svg = make(fill, line)
        if on:
            svg = f'<g filter="url(#glow)">{svg}</g>'
        parts.append(svg)
        if mirrored:
            parts.append(mirror(svg, 120))
    return wrap(''.join(parts), SKELETON_VIEWS[view], '#EAF4FB')


def render_muscles(hl, view):
    parts = [silhouette(100), silhouette(300)]
    for figure, cx, items in (('front', 100, FRONT), ('back', 300, BACK)):
        for key, d in items:
            on = key in hl
            fill, line = (MHI, MHI_LINE) if on else (MUS, MUS_LINE)
            svg = mshape(d)(fill, line)
            if key == 'rectus-abdominis':
                svg += ''.join(f'<line x1="87" y1="{y}" x2="99" y2="{y}" stroke="{line}" stroke-width="1"/>' for y in (146, 164, 182))
            if on:
                svg = f'<g filter="url(#glow)">{svg}</g>'
            parts.append(svg)
            parts.append(mirror(svg, cx))
    parts.append('<text x="100" y="476" font-size="9" text-anchor="middle" fill="#7A6A55" font-family="sans-serif" font-weight="700">FRONT</text>')
    parts.append('<text x="300" y="476" font-size="9" text-anchor="middle" fill="#7A6A55" font-family="sans-serif" font-weight="700">BACK</text>')
    return wrap(''.join(parts), MUSCLE_VIEWS[view], '#F2F7FB')


def wrap(body, box, bg):
    x, y, w, h = box
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="{w * 3}" height="{h * 3}">'
        '<defs><filter id="glow" x="-30%" y="-30%" width="160%" height="160%">'
        '<feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>'
        '</filter></defs>'
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{bg}"/>{body}</svg>'
    )


def slug(s):
    return ''.join(c.lower() if c.isalnum() else '-' for c in s).strip('-').replace('--', '-')


def build(kind, cards, render, title, description):
    out_cards = []
    for front, back, hl, view in cards:
        name = f'{kind}-{slug(front)}.svg'
        with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
            f.write(render(hl, view))
        out_cards.append({'front': front, 'back': back, 'image': f'anatomy/{name}'})
    cover = f'{kind}-cover.svg'
    with open(os.path.join(OUT, cover), 'w', encoding='utf-8') as f:
        f.write(render([], 'full'))
    file = f'{kind}-anatomy.json'
    with open(os.path.join(ROOT, file), 'w', encoding='utf-8') as f:
        json.dump({'cards': out_cards}, f, ensure_ascii=False, indent=1)
    return {
        'id': f'featured-{kind}-anatomy',
        'file': file,
        'title': title,
        'description': description,
        'direction': 'en-en',
        'level': 'Anatomy',
        'author': 'Osmo',
        'count': len(out_cards),
        'cover': f'anatomy/{cover}',
        'category': 'anatomy',
    }


skeleton = build('skeletal', SKELETON_CARDS, render_skeleton, 'Skeletal anatomy',
                 'The main bones of the human body, each shown on a skeleton.')
muscles = build('muscular', MUSCLE_CARDS, render_muscles, 'Muscular anatomy',
                'The big muscles you see in anatomy class, front and back, with what each one does.')

index_path = os.path.join(ROOT, 'index.json')
index = json.load(open(index_path, encoding='utf-8'))
index['decks'] = [d for d in index['decks'] if d['id'] not in (skeleton['id'], muscles['id'])] + [skeleton, muscles]
with open(index_path, 'w', encoding='utf-8') as f:
    json.dump(index, f, ensure_ascii=False, indent=2)
print('skeleton', len(SKELETON_CARDS), 'muscles', len(MUSCLE_CARDS))
