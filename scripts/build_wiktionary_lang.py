#!/usr/bin/env python3
"""
Builds a frequency-ordered word list with English meanings for a language, from:
  - FrequencyWords (Hermit Dave, OpenSubtitles 2018 counts)   CC BY-SA 4.0
    https://github.com/hermitdave/FrequencyWords
  - English Wiktionary via Vuizur/Wiktionary-Dictionaries      CC BY-SA 3.0 / GFDL
    https://github.com/Vuizur/Wiktionary-Dictionaries

Output: public/data/lang/<code>.json   (shared under CC BY-SA, see CREDITS.md)

Usage:
  python3 scripts/build_wiktionary_lang.py de /path/de_50k.txt "/path/German-English Wiktionary dictionary.tsv"
"""
import json
import re
import sys
from collections import defaultdict

CODE, FREQ_PATH, DICT_PATH = sys.argv[1], sys.argv[2], sys.argv[3]
OUT_PATH = sys.argv[4] if len(sys.argv) > 4 else f'public/data/lang/{CODE}.json'
TOTAL = int(sys.argv[5]) if len(sys.argv) > 5 else 5000

# CEFR bands by frequency rank (cumulative counts)
BANDS = [('A1', 500), ('A2', 1200), ('B1', 2200), ('B2', 3500), ('C1', 5000), ('C2', 8000)]

POS_MAP = {
    'noun': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb', 'pron': 'pronoun',
    'prep': 'preposition', 'conj': 'conjunction', 'intj': 'interjection', 'det': 'determiner',
    'article': 'determiner', 'num': 'determiner', 'phrase': 'phrase', 'prep_phrase': 'phrase',
    'particle': 'adverb', 'contraction': 'preposition', 'postp': 'preposition',
}
SKIP_POS = {'name', 'abbrev', 'symbol', 'character', 'suffix', 'prefix', 'punct', 'affix', 'infix', 'interfix',
            'romanization', 'proverb'}

FORM_OF = re.compile(
    r'^(?:\([^)]*\)\s*)*(?:[\w\s/-]*\b(?:inflection|plural|singular|form|participle|gerund|tense|person|imperative|'
    r'subjunctive|indicative|conditional|feminine|masculine|diminutive|augmentative|superlative|comparative|'
    r'genitive|dative|accusative|nominative|spelling|contraction|clipping|abbreviation|initialism|acronym)\b'
    r'[\w\s/-]*\bof\b|nominalization|female equivalent|male equivalent)',
    re.I,
)
BAD_LABELS = re.compile(r'\b(obsolete|archaic|dated|rare|vulgar|offensive|slur|derogatory|dialectal|regional|'
                        r'historical|nonstandard|misspelling|euphemistic|slang)\b', re.I)
TAG = re.compile(r'<[^>]+>')
VULGAR = re.compile(r'\b(fuck\w*|shit\w*|whore|slut|cunt|cock|dick|pussy|wank\w*|tits?|nigg\w*|fag\w*|prostitute)\b', re.I)


def clean_gloss(g: str) -> str:
    g = TAG.sub('', g)
    if ' — ' in g:
        g = g.split(' — ')[-1]
    g = re.sub(r'\s*\[[^\]]*\]', '', g)           # [auxiliary essere]
    g = re.sub(r'^(\([^)]*\)\s*)+', '', g)          # leading (labels)
    if ')' in g and '(' not in g.split(')')[0]:
        g = g.split(')', 1)[1]                      # leftover of a nested label
    g = re.sub(r'\s*\((?:[^()]|\([^)]*\))*\)', '', g)  # other (notes)
    g = g.split(';')[0].split(':')[0]
    g = re.sub(r'\s+', ' ', g).strip(' .,')
    return g


def parse_entry(html: str):
    """Returns [(pos, [glosses...]), ...] in order."""
    out = []
    for m in re.finditer(r'<i>([^<]+)</i><br><ol>(.*?)</ol>', html, re.S):
        pos = m.group(1).strip().lower()
        lis = re.findall(r'<li>(.*?)</li>', m.group(2), re.S)
        out.append((pos, lis))
    return out


# --- Wiktionary --------------------------------------------------------------
lemmas = {}                 # headword -> list of (pos, glosses)  (only real lemma senses)
form_to_lemmas = defaultdict(list)
with open(DICT_PATH, encoding='utf8') as f:
    for line in f:
        key, _, html = line.rstrip('\n').partition('\t')
        keys = key.split('|')
        head = keys[0]
        if not head or ' ' in head or head.startswith('-') or head.endswith('-'):
            continue
        senses = []
        for pos, lis in parse_entry(html):
            if pos in SKIP_POS:
                continue
            app_pos = POS_MAP.get(pos)
            if not app_pos:
                continue
            good = []
            for li in lis:
                raw = TAG.sub('', li)
                if FORM_OF.match(raw) or BAD_LABELS.search(raw.split(')')[0] if raw.startswith('(') else ''):
                    continue
                g = clean_gloss(li)
                if len(g) > 40:
                    g = g.split(',')[0]
                if g and len(g) <= 48 and not (g[:1].isupper() and len(g.split()) > 3 and not g.startswith('I ')):
                    good.append(g)
            if good:
                senses.append((app_pos, good, pos))
        if not senses:
            continue
        if head in lemmas:
            lemmas[head].extend(senses)
        else:
            lemmas[head] = senses
        for k in keys:
            if k and ' ' not in k:
                form_to_lemmas[k.lower()].append(head)

import unicodedata

function_heads = {h for h, ss in lemmas.items() if any(x[2] in ('article', 'pron', 'det') for x in ss) and len(h) <= 6}


def strip(x: str) -> str:
    return ''.join(c for c in unicodedata.normalize('NFD', x) if unicodedata.category(c) != 'Mn')


# --- Frequency ----------------------------------------------------------------
freq_rows = []
direct = {}
with open(FREQ_PATH, encoding='utf8') as f:
    for line in f:
        parts = line.split()
        if len(parts) == 2:
            freq_rows.append((parts[0], int(parts[1])))
            direct.setdefault(parts[0].lower(), int(parts[1]))

score = defaultdict(float)
first_rank = {}
for rank, (word, count) in enumerate(freq_rows):
    if not re.match(r"^[^\W\d_][\w'’-]*$", word):
        continue
    w = word.lower()
    func = [h for h in dict.fromkeys(form_to_lemmas.get(w, [])) if h in function_heads and h.lower() != w]
    if func and w not in {h.lower() for h in function_heads}:
        cands = func[:2]
    else:
        plain = strip(w)
        cands = [h for h in dict.fromkeys(form_to_lemmas.get(w, [])) if strip(h.lower())[:2] == plain[:2]]
        for h in (word, word.capitalize()):
            if h in lemmas and h not in cands:
                cands.append(h)
    if not cands:
        continue
    # Two headwords that differ only by case (zeit / Zeit): keep the lowercase one unless
    # the capitalised one is clearly the main word (a noun with many more meanings)
    by_lower = {}
    for h in cands:
        k = h.lower()
        if k not in by_lower:
            by_lower[k] = h
            continue
        cur = by_lower[k]
        n_cur = sum(len(x[1]) for x in lemmas[cur])
        n_h = sum(len(x[1]) for x in lemmas[h])
        low, cap = (cur, h) if cur.islower() else (h, cur)
        n_low, n_cap = (n_cur, n_h) if cur.islower() else (n_h, n_cur)
        low_pos = {x[2] for x in lemmas[low]}
        if n_cap >= 3 * n_low and n_cap >= 3 and not (low_pos & {'pron', 'det', 'article', 'conj', 'intj', 'num'}):
            by_lower[k] = cap
        else:
            by_lower[k] = low
    cands = list(by_lower.values())
    weights = {h: (direct.get(h.lower(), 0) * (0.1 if h.lower() == w else 1.0)) + 1 for h in cands}
    total = sum(weights.values())
    for h in cands:
        score[h] += count * weights[h] / total
        first_rank.setdefault(h, rank)

ordered = sorted(score, key=lambda h: (-score[h], first_rank[h]))

import os
import csv
GENDER = {}
nouns_csv = os.environ.get('DE_NOUNS_CSV')
if CODE == 'de' and nouns_csv and os.path.exists(nouns_csv):
    csv.field_size_limit(10**9)
    with open(nouns_csv, encoding='utf8') as f:
        for row in csv.DictReader(f):
            g = (row.get('genus') or row.get('genus 1') or '').strip()
            if g in ('m', 'f', 'n') and row['lemma'] not in GENDER:
                GENDER[row['lemma']] = g
ART = {'m': 'der', 'f': 'die', 'n': 'das'}

override_path = os.path.join(os.path.dirname(__file__), 'lang_overrides', f'{CODE}.json')
overrides = json.load(open(override_path, encoding='utf8')) if os.path.exists(override_path) else {}
DROP = set(overrides.get('drop', []))
FIX = overrides.get('fix', {})          # word -> "meaning" or [pos, meaning]
ADD = overrides.get('add', {})          # word -> [pos, meaning, after_rank]

entries = []
seen = set()
for h in ordered:
    if len(entries) >= TOTAL:
        break
    if len(h) < 2 and h.lower() not in {'a', 'e', 'o', 'y', 'i'}:
        continue
    if h.isupper() and len(h) > 1:
        continue
    if h in DROP:
        continue
    if VULGAR.search(' '.join(g for x in lemmas[h] for g in x[1][:2])):
        continue
    senses = lemmas[h]
    pick = next((x for x in senses if x[2] == 'article'), None)
    if not pick:
        pick = senses[0]
        best = max(senses, key=lambda x: len(x[1]))
        if len(best[1]) >= 2 * len(pick[1]) and best is not pick:
            pick = best
    pos, glosses = pick[0], pick[1]
    meaning = glosses[0]
    if len(glosses) > 1 and ',' not in meaning and ',' not in glosses[1] \
            and len(meaning) + len(glosses[1]) < 30 and glosses[1].lower() != meaning.lower():
        meaning = f'{meaning}, {glosses[1]}'
    parts = list(dict.fromkeys(p.strip() for p in meaning.split(',') if p.strip()))
    meaning = ', '.join(parts[:3])
    if h in FIX:
        fx = FIX[h]
        if isinstance(fx, list):
            pos, meaning = fx[0], fx[1]
        else:
            meaning = fx
    key = (h.lower(), meaning.lower())
    if key in seen:
        continue
    seen.add(key)
    item = {'w': h, 'p': pos, 't': meaning}
    if CODE == 'de' and pos == 'noun' and GENDER.get(h):
        item['a'] = ART[GENDER[h]]
        item['g'] = GENDER[h]
    entries.append(item)

# words the frequency list misses or ranks too low (e.g. "Zeit" vs "zeit")
present = {e['w'] for e in entries}
for w, (pos, meaning, at) in ADD.items():
    if w not in present:
        item = {'w': w, 'p': pos, 't': meaning}
        if CODE == 'de' and pos == 'noun' and GENDER.get(w):
            item['a'] = ART[GENDER[w]]
            item['g'] = GENDER[w]
        entries.insert(min(at, len(entries)), item)
entries = entries[:TOTAL]
for rank, e in enumerate(entries):
    e['l'] = next(lvl for lvl, cap in BANDS if rank < cap)
# "hide": words taken out after the list went live. They keep their place (and so every
# other word keeps its id and the learner's progress) but the app skips them.
HIDE = set(overrides.get('hide', []))
for e in entries:
    if e['w'] in HIDE:
        e['x'] = 1

with open(OUT_PATH, 'w', encoding='utf8') as f:
    json.dump({'language': CODE, 'source': 'FrequencyWords (CC BY-SA 4.0) + English Wiktionary (CC BY-SA 3.0)',
               'entries': entries}, f, ensure_ascii=False, separators=(',', ':'))
print(CODE, len(entries), 'entries ->', OUT_PATH)
for e in entries[:60]:
    print(f"  {e['l']} {e['w']:<14} {e['p']:<11} {e['t']}")
