#!/usr/bin/env python3
"""
Builds the "learn to read" courses (kana, Arabic, Greek, Russian, Hindi, Korean, Chinese)
from the hand-written lists in scripts/script_courses/*.txt into public/data/scripts/*.json.

    python3 scripts/build_script_courses.py            # build
    WIKT_DIR=/path/to/tsvs python3 scripts/build_script_courses.py --check   # also spell-check

Line formats (fields separated by " | "):
    @lang code | Name
    @deck key | Title | Description          following lines belong to this deck
    @level Label                             overrides the level of the current deck
    L | letter | answer | note | example[=reading] | example meaning | other accepted answers | T
    R | word | reading | meaning | other accepted readings       (sound it out: word -> reading)
    W | word | meaning | reading | note                          (vocabulary: word -> meaning)
    P | pinyin | meaning | characters                            (Chinese: pinyin -> meaning)
    K | kana | example word[=reading] | meaning | note           (Japanese letters; see KANA below)
The trailing "T" on an L line marks a look-alike letter for the "letters that trick you" deck.

--check compares every word and reading with English Wiktionary's word lists (CC BY-SA),
only to catch typing mistakes. Nothing from Wiktionary is copied into the output.
"""
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'scripts' / 'script_courses'
OUT = ROOT / 'public' / 'data' / 'scripts'

LEVEL = {'L': 'Letters', 'R': 'Reading', 'W': 'First words', 'P': 'Reading', 'K': 'Letters'}


def fnv(text: str) -> str:
    h = 0x811C9DC5
    for b in text.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f'{h:08x}'


# ---------------------------------------------------------------- Russian
RU = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k',
    'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f',
    'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e',
    'ю': 'yu', 'я': 'ya', 'ё': 'yo',
}
RU_VOWELS = set('аеёиоуыэюя')


def ru_translit(word: str) -> str:
    out = []
    prev = ' '
    for ch in word:
        low = ch.lower()
        if low == 'е':
            r = 'ye' if (prev in ' -' or prev in RU_VOWELS or prev in 'ъь') else 'e'
        elif low in RU:
            r = RU[low]
        else:
            r = ch
        if ch != low and r:
            r = r[0].upper() + r[1:]
        out.append(r)
        prev = low
    return ''.join(out)


# ---------------------------------------------------------------- Japanese
HIRA = {
    'あ': 'a', 'い': 'i', 'う': 'u', 'え': 'e', 'お': 'o',
    'か': 'ka', 'き': 'ki', 'く': 'ku', 'け': 'ke', 'こ': 'ko',
    'さ': 'sa', 'し': 'shi', 'す': 'su', 'せ': 'se', 'そ': 'so',
    'た': 'ta', 'ち': 'chi', 'つ': 'tsu', 'て': 'te', 'と': 'to',
    'な': 'na', 'に': 'ni', 'ぬ': 'nu', 'ね': 'ne', 'の': 'no',
    'は': 'ha', 'ひ': 'hi', 'ふ': 'fu', 'へ': 'he', 'ほ': 'ho',
    'ま': 'ma', 'み': 'mi', 'む': 'mu', 'め': 'me', 'も': 'mo',
    'や': 'ya', 'ゆ': 'yu', 'よ': 'yo',
    'ら': 'ra', 'り': 'ri', 'る': 'ru', 'れ': 're', 'ろ': 'ro',
    'わ': 'wa', 'を': 'wo', 'ん': 'n',
    'が': 'ga', 'ぎ': 'gi', 'ぐ': 'gu', 'げ': 'ge', 'ご': 'go',
    'ざ': 'za', 'じ': 'ji', 'ず': 'zu', 'ぜ': 'ze', 'ぞ': 'zo',
    'だ': 'da', 'ぢ': 'ji', 'づ': 'zu', 'で': 'de', 'ど': 'do',
    'ば': 'ba', 'び': 'bi', 'ぶ': 'bu', 'べ': 'be', 'ぼ': 'bo',
    'ぱ': 'pa', 'ぴ': 'pi', 'ぷ': 'pu', 'ぺ': 'pe', 'ぽ': 'po',
}
BASIC = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
VOICED = 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ'
YOON_HEADS = 'きしちにひみりぎじびぴ'
SMALL_Y = {'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o'}
SMALL_V = {'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o'}
MACRON = {'a': 'ā', 'i': 'ī', 'u': 'ū', 'e': 'ē', 'o': 'ō'}


def to_hira(text: str) -> str:
    return ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in text)


def to_kata(text: str) -> str:
    return ''.join(chr(ord(c) + 0x60) if 'ぁ' <= c <= 'ゖ' else c for c in text)


def kana_romaji(word: str) -> str:
    is_kata = any('ァ' <= c <= 'ヺ' for c in word)
    h = to_hira(word)
    out = []
    i = 0
    double = False
    while i < len(h):
        c = h[i]
        nxt = h[i + 1] if i + 1 < len(h) else ''
        if c == 'っ':
            double = True
            i += 1
            continue
        if c == 'ー':
            if out and out[-1] and out[-1][-1] in MACRON:
                out[-1] = out[-1][:-1] + MACRON[out[-1][-1]]
            i += 1
            continue
        if c == ' ':
            out.append(' ')
            i += 1
            continue
        r = None
        if nxt in SMALL_Y and c in HIRA:
            base = HIRA[c]
            r = (base[:-1] if base in ('shi', 'chi', 'ji') else base[:-1] + 'y') + SMALL_Y[nxt]
            i += 2
        elif nxt in SMALL_V and c in 'ふてでうしじち':
            base = {'ふ': 'f', 'て': 't', 'で': 'd', 'う': 'w', 'し': 'sh', 'じ': 'j', 'ち': 'ch'}[c]
            r = base + SMALL_V[nxt]
            i += 2
        elif c in HIRA:
            r = HIRA[c]
            i += 1
        else:
            r = c
            i += 1
        if double and r:
            r = ('t' if r.startswith('ch') else r[0]) + r
            double = False
        out.append(r)
    s = ''.join(out)
    if not is_kata:
        s = s.replace('ou', 'ō').replace('oo', 'ō').replace('uu', 'ū')
    return s


# ---------------------------------------------------------------- Korean
KO_I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
KO_M = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
# final: (sound before a consonant or at the end, what moves to a following vowel, what stays behind)
KO_F = [
    ('', '', ''), ('k', 'g', ''), ('k', 'kk', ''), ('k', 's', 'k'), ('n', 'n', ''), ('n', 'j', 'n'), ('n', '', 'n'),
    ('t', 'd', ''), ('l', 'r', ''), ('k', 'g', 'l'), ('m', 'm', 'l'), ('l', 'b', 'l'), ('l', 's', 'l'), ('l', 't', 'l'),
    ('p', 'p', 'l'), ('l', '', 'r'), ('m', 'm', ''), ('p', 'b', ''), ('p', 's', 'p'), ('t', 's', ''), ('t', 'ss', ''),
    ('ng', 'ng', ''), ('t', 'j', ''), ('t', 'ch', ''), ('k', 'k', ''), ('t', 't', ''), ('p', 'p', ''), ('t', '', ''),
]
H_FINALS = {6, 15, 27}  # ㄶ ㅀ ㅎ


def ko_romaji(word: str) -> str:
    syl = []
    for ch in word:
        code = ord(ch) - 0xAC00
        if 0 <= code < 11172:
            syl.append((code // 588, (code % 588) // 28, code % 28))
        else:
            syl.append(ch)
    out = []
    for idx, s in enumerate(syl):
        if isinstance(s, str):
            out.append(s)
            continue
        ini, med, fin = s
        nxt = syl[idx + 1] if idx + 1 < len(syl) and not isinstance(syl[idx + 1], str) else None
        text = KO_I[ini] + KO_M[med]
        prev = syl[idx - 1] if idx > 0 and not isinstance(syl[idx - 1], str) else None
        if prev is not None:
            pf = prev[2]
            if ini == 11 and pf:  # liaison: the previous final moves here
                moved = KO_F[pf][1]
                text = ('' if pf == 21 else moved) + KO_M[med]
            elif pf in H_FINALS and ini in (0, 3, 12):  # ㅎ + ㄱㄷㅈ -> k t ch
                text = {0: 'k', 3: 't', 12: 'ch'}[ini] + KO_M[med]
            elif ini == 5 and KO_F[pf][0] == 'l':  # ㄹ + ㄹ -> ll
                text = 'l' + KO_M[med]
        if fin:
            if nxt is not None and nxt[0] == 11:  # a vowel follows
                tail = 'ng' if fin == 21 else KO_F[fin][2]
            else:
                tail = KO_F[fin][0]
                if nxt is not None:
                    if nxt[0] in (2, 6):  # before ㄴ ㅁ
                        tail = {'k': 'ng', 't': 'n', 'p': 'm'}.get(tail, tail)
                    if fin in H_FINALS and nxt[0] in (0, 3, 12):
                        tail = KO_F[fin][2]
            text += tail
        out.append(text)
    return ''.join(out)


AUTO = {'ru': ru_translit, 'ja': kana_romaji, 'ko': ko_romaji}

# Letters people mix up (the "look-alikes" decks). Russian and Greek mark theirs in the lists.
TRICKY = {
    'ja': set('あおさきちねれわぬめはほまるろいりこにたシツソンクケタウワフコユロスヌチテナメルレ'),
    'ar': set('بتثنيجحخدذرزسشصضطظعغفق'),
    'hi': set('बवधघभमपषडङटठढदखयथ'),
    'ko': set('ㅏㅓㅗㅜㅡㅣㅐㅔㅈㅊㄱㅋㄷㅌㅂㅍ'),
}

# ---------------------------------------------------------------- Arabic letter shapes
AR_NO_JOIN = set('ادذرزو')


def arabic_shapes(letter: str) -> str:
    if len(letter) != 1 or not ('ء' < letter <= 'ي'):
        return ''
    if letter in 'ةى':
        return ''
    if letter in AR_NO_JOIN:
        return f' It never joins to the letter after it. After another letter: ـ{letter}'
    return f' Start: {letter}ـ · middle: ـ{letter}ـ · end: ـ{letter}'


# ---------------------------------------------------------------- Greek: modern voice for classical spelling
def monotonic(text: str) -> str:
    d = unicodedata.normalize('NFD', text)
    d = d.replace('͂', '́').replace('̀', '́')
    d = ''.join(c for c in d if c not in '̓̔ͅ')
    return unicodedata.normalize('NFC', d)


# ---------------------------------------------------------------- parsing
def split_example(field: str, lang: str):
    field = field.strip()
    if not field:
        return '', ''
    if '=' in field:
        w, r = field.split('=', 1)
        return w.strip(), r.strip()
    fn = AUTO.get(lang)
    return field, (fn(field) if fn else '')


def kana_letters(script: str, examples: dict) -> list:
    """Basic, voiced and combined kana for one script, with generated romaji."""
    conv = (lambda s: s) if script == 'hiragana' else to_kata
    rows = []
    partner = 'katakana' if script == 'hiragana' else 'hiragana'
    other = to_kata if script == 'hiragana' else to_hira

    def add(kana_h, note_default, group):
        glyph = conv(kana_h)
        ans = kana_romaji(kana_h)
        alts = []
        if kana_h in ('を',):
            alts = ['o']
        ex = examples.get(glyph, {})
        note = ex.get('note') or note_default
        rows.append({
            'glyph': glyph, 'answer': ans, 'note': note, 'example': ex.get('word', ''),
            'reading': ex.get('reading', ''), 'meaning': ex.get('meaning', ''), 'alts': alts, 'group': group,
            'partner': other(glyph),
        })

    for k in BASIC:
        add(k, '', 'basic')
    for k in VOICED:
        base = {'が': 'k → g', 'ざ': 's → z', 'だ': 't → d', 'ば': 'h → b', 'ぱ': 'h → p'}
        row = 'がぎぐげご' if k in 'がぎぐげご' else 'ざじずぜぞ' if k in 'ざじずぜぞ' else 'だぢづでど' if k in 'だぢづでど' else 'ばびぶべぼ' if k in 'ばびぶべぼ' else 'ぱぴぷぺぽ'
        mark = 'a small circle' if row == 'ぱぴぷぺぽ' else 'two small strokes'
        note = f'{mark} change the sound: {base[row[0]]}.'
        if k in 'ぢづ':
            note = 'Rare. Sounds the same as ' + conv('じ' if k == 'ぢ' else 'ず') + '.'
        add(k, note[0].upper() + note[1:], 'voiced')
    for head in YOON_HEADS:
        for small in 'ゃゅょ':
            add(head + small, f'{conv(head)} with a small {conv({"ゃ": "や", "ゅ": "ゆ", "ょ": "よ"}[small])}: the two blend into one beat.', 'combined')
    return rows


def parse(lang_file: Path):
    lang = name = None
    decks = []
    entries = []
    cur = None
    kana_examples = {}
    seen_ids = {}
    order = 0
    for raw in lang_file.read_text(encoding='utf-8').splitlines():
        line = raw.rstrip()
        if not line or line.startswith('#'):
            continue
        if line.startswith('@lang'):
            lang, name = [x.strip() for x in line[5:].split('|')]
            continue
        if line.startswith('@deck'):
            key, title, desc = [x.strip() for x in line[5:].split('|')]
            cur = {'key': key, 'title': title, 'desc': desc, 'level': None}
            decks.append(cur)
            continue
        if line.startswith('@level'):
            cur['level'] = line[6:].strip()
            continue
        f = [x.strip() for x in line.split('|')]
        kind = f[0]
        f += [''] * (9 - len(f))
        if kind == 'K':
            w, r = split_example(f[2], lang)
            kana_examples[f[1]] = {'word': w, 'reading': r, 'meaning': f[3], 'note': f[4]}
            continue
        order += 1
        e = {'o': order, 'd': cur['key']}
        level = cur['level'] or LEVEL[kind]
        if kind == 'L':
            # a missing note leaves the example one column early
            if '=' in f[3] and '=' not in f[4]:
                f = f[:3] + [''] + f[3:]
            xw, xr = split_example(f[4], lang)
            note = f[3]
            if lang == 'ar' and arabic_shapes(f[1]):
                note = note.rstrip('.') + '.' + arabic_shapes(f[1])
            note = note[:1].upper() + note[1:]
            e.update(k='l', w=f[1], t=f[2], n=note, x=xw, xr=xr, xm=f[5], v=level)
            alts = [a.strip() for a in f[6].split(',') if a.strip()]
            if alts:
                e['a'] = alts
            if f[7] == 'T' or any(ch in TRICKY.get(lang, '') for ch in f[1].split(' ')):
                e['y'] = 1
            if xw:
                e['s'] = xw
        elif kind == 'R':
            e.update(k='r', w=f[1], t=f[2], n=f[3], v=level)
            alts = [a.strip() for a in f[4].split(',') if a.strip()]
            if alts:
                e['a'] = alts
            if level == 'Ancient Greek':
                e['s'] = monotonic(f[1])
        elif kind == 'W':
            reading = f[3] or (AUTO[lang](f[1]) if lang in AUTO else '')
            e.update(k='w', w=f[1], t=f[2], p=reading, v=level)
            if f[4]:
                e['n'] = f[4]
        elif kind == 'P':
            e.update(k='w', w=f[1], t=f[2], n=f'Written {f[3]}', s=f[3], v=level)
        else:
            raise SystemExit(f'{lang_file.name}: unknown line type: {line}')
        if cur['level'] is None:
            cur['level'] = level
        e['i'] = f'{lang}-{e["k"]}-{fnv(e["w"])}'
        if e['i'] in seen_ids:
            raise SystemExit(f'{lang_file.name}: duplicate card "{e["w"]}" ({e["k"]})')
        seen_ids[e['i']] = True
        entries.append(e)

    if lang == 'ja':
        kana_entries = []
        kana_decks = []
        n = 0
        for script, title, desc in (
            ('hiragana', 'Hiragana', 'The rounded script used for Japanese grammar and everyday words: 46 basic letters, their voiced partners, and the combined sounds.'),
            ('katakana', 'Katakana', 'The angular script used for borrowed words and names. Same sounds as hiragana, different shapes.'),
        ):
            level = title
            kana_decks.append({'key': script, 'title': title, 'desc': desc, 'level': level})
            for row in kana_letters(script, kana_examples):
                n += 1
                e = {
                    'o': n, 'd': script, 'k': 'l', 'w': row['glyph'], 't': row['answer'], 'v': level,
                    'n': (row['note'] + ' ' if row['note'] else '') + f'In {"katakana" if script == "hiragana" else "hiragana"}: {row["partner"]}',
                    's': row['glyph'], 'g': row['group'],
                }
                if row['example']:
                    e.update(x=row['example'], xr=row['reading'], xm=row['meaning'])
                if row['alts']:
                    e['a'] = row['alts']
                if row['glyph'] in TRICKY['ja']:
                    e['y'] = 1
                e['i'] = f'ja-l-{fnv(row["glyph"])}'
                kana_entries.append(e)
        for e in entries:
            e['o'] += n
        entries = kana_entries + entries
        decks = kana_decks + decks
    return lang, name, decks, entries


# ---------------------------------------------------------------- optional spell check
WIKT = {
    'ru': 'Russian', 'el': 'Greek', 'ar': 'Arabic', 'hi': 'Hindi', 'ko': 'Korean', 'zh': 'Chinese', 'ja': 'Japanese',
    'grc': 'Ancient Greek',
}


def strip_marks(text: str, lang: str) -> str:
    if lang == 'ar':
        return re.sub('[ً-ْٰـ]', '', text)
    if lang == 'ru':
        return unicodedata.normalize('NFC', unicodedata.normalize('NFD', text).replace('́', ''))
    return text


def fold_latin(text: str) -> str:
    t = unicodedata.normalize('NFD', text.lower())
    t = ''.join(c for c in t if not unicodedata.combining(c))
    t = t.replace('ʿ', '').replace('ʾ', '').replace('ʔ', '').replace('ʕ', '').replace('ʹ', '').replace('ʺ', '')
    t = re.sub(r"[^a-z]", '', t)
    # Wiktionary writes š ḵ ḡ ṯ ḏ c where these lists write sh kh gh th dh ch
    for a, b in (('chh', 'c'), ('ch', 'c'), ('sh', 's'), ('kh', 'k'), ('gh', 'g'), ('th', 't'), ('dh', 'd'), ('w', 'v')):
        t = t.replace(a, b)
    return t


def load_wikt(lang: str, wdir: Path):
    path = wdir / f'{WIKT[lang]}-English Wiktionary dictionary.tsv'
    if not path.exists():
        return None
    heads = {}
    with path.open(encoding='utf-8') as fh:
        for line in fh:
            keys = line.split('\t', 1)[0].split('|')
            latin = [k for k in keys if re.match(r'^[\w\s\'’ʿʾʔʕʹ.-]+$', k) and re.search('[a-z]', k.lower()) and not re.search('[^\x00-ɏḀ-ỿʿʾʔʕʹ]', k)]
            for k in keys:
                kk = strip_marks(k, lang)
                if kk not in heads:
                    heads[kk] = set()
                heads[kk].update(latin)
    return heads


def check(lang, entries, wdir: Path):
    if lang == 'zh':
        print('  (zh: simplified characters are not headwords in the list; pinyin was checked separately)')
        return
    heads = load_wikt(lang, wdir)
    grc = load_wikt('grc', wdir) if lang == 'el' else None
    if heads is None:
        print(f'  ({lang}: no Wiktionary list found, skipped)')
        return
    missing = []
    reading_diff = []
    for e in entries:
        words = []
        if e['k'] in ('r', 'w') and not (lang == 'zh' and e.get('s')):
            words.append((e['w'], e.get('t') if e['k'] == 'r' else e.get('p')))
        if e.get('x'):
            words.append((e['x'], e.get('xr')))
        if lang == 'zh' and e.get('s') and e['k'] == 'w':
            words.append((e['s'], e['w']))
        for w, reading in words:
            pool = grc if (grc is not None and e.get('v') == 'Ancient Greek') else heads
            key = strip_marks(w, lang)
            cands = [key, key.lower(), key[:1].lower() + key[1:]]
            hit = next((c for c in cands if c in pool), None)
            if hit is None:
                toks = key.split()
                if len(toks) > 1 and all(t in pool or t.lower() in pool for t in toks):
                    continue
                missing.append(w)
                continue
            if reading and pool[hit]:
                mine = fold_latin(reading)
                theirs = {fold_latin(x) for x in pool[hit]}
                if mine not in theirs:
                    reading_diff.append((w, reading, sorted(pool[hit])[:4]))
    print(f'  {lang}: {len(missing)} words not found in Wiktionary: {" ".join(missing)}')
    if lang in ('ko', 'ja', 'hi', 'ar'):
        print(f'  {lang}: {len(reading_diff)} readings differ from Wiktionary\'s:')
        for w, r, t in reading_diff:
            print(f'      {w}  mine={r}  theirs={t}')
    if lang in AUTO:
        fn = AUTO[lang]
        for e in entries:
            if e['k'] == 'r' or (e['k'] == 'w' and e.get('p')):
                mine = e['t'] if e['k'] == 'r' else e['p']
                auto = fn(e['w'])
                if fold_latin(mine) != fold_latin(auto):
                    print(f'      rule check: {e["w"]}  typed={mine}  rule={auto}')


def main():
    do_check = '--check' in sys.argv
    wdir = Path(os.environ.get('WIKT_DIR', '/tmp/langdata/wd'))
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for src in sorted(SRC.glob('*.txt')):
        lang, name, decks, entries = parse(src)
        code = 'kana' if lang == 'ja' else lang
        data = {'lang': lang, 'name': name, 'decks': decks, 'entries': entries}
        (OUT / f'{code}.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        kinds = {}
        for e in entries:
            kinds[e['k']] = kinds.get(e['k'], 0) + 1
        total += len(entries)
        print(f'{code}: {len(entries)} cards {kinds}, {len(decks)} decks')
        if do_check:
            check(lang, entries, wdir)
    print('total', total)


if __name__ == '__main__':
    main()
