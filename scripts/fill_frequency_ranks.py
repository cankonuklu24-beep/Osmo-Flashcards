#!/usr/bin/env python3
"""
Gives every Spanish and French word one comparable frequency rank, so lessons start with the
words people actually meet first (de, que, no … gracias, hola, casa) instead of teaching the
hand-picked basics last.

Before this, only the subtitle-derived words had a rank; the hand-picked beginner words
(hola, gracias, bonjour, avoir …) had none and were taught after all of them.

Ranks come from FrequencyWords by Hermit Dave (OpenSubtitles 2018, CC BY-SA 4.0):
    https://github.com/hermitdave/FrequencyWords   content/2018/{es,fr}/*_50k.txt

    python3 scripts/fill_frequency_ranks.py /path/to/es_50k.txt /path/to/fr_50k.txt

Only the rank changes. Row order, ids and meanings stay exactly as they were, so nobody's
progress is affected. Phrases take the rank of their rarest word; words the list doesn't
know keep whatever they had.
"""
import csv
import io
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_ranks(path):
    ranks = {}
    with open(path, encoding='utf-8') as fh:
        for i, line in enumerate(fh):
            w = line.split(' ')[0]
            if w not in ranks:
                ranks[w] = i + 1
    return ranks


def phrase_rank(tokens, ranks):
    out = []
    for t in tokens:
        r = ranks.get(t)
        if r is None and re.search(r"['’]", t):  # l'ami, qu'est-ce
            parts = [p for p in re.split(r"['’]", t) if p]
            pr = [ranks.get(p) or ranks.get(p + "'") for p in parts]
            r = max(pr) if pr and all(pr) else None
        out.append(r)
    return max(out) if out and all(out) else None


def es_rank(word, ranks):
    w = word.lower().strip()
    w = re.sub(r'^(el|la|los|las|un|una)\s+', '', w)
    w = re.sub(r'[¿?¡!]', '', w)
    return phrase_rank([t for t in re.split(r'[\s/]+', w) if t], ranks)


def fr_rank(word, ranks):
    w = word.lower().strip().split(' / ')[0]
    w = re.sub(r'\([^)]*\)', '', w).strip()
    w = re.sub(r'^(le/la|le|la|les|un|une|des)\s+', '', w)
    w = re.sub(r"^l['’]\s*", '', w)
    w = re.sub(r'[?!]', '', w).strip()
    return phrase_rank([t for t in w.split() if t], ranks)


def spanish(ranks):
    folder = ROOT / 'public' / 'data' / 'spanish'
    manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))
    changed = 0
    for lvl in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2'):
        path = folder / f'{lvl}.json'
        data = json.loads(path.read_text(encoding='utf-8'))
        seen = []
        for e in data['entries']:
            r = es_rank(e['canonical_word'], ranks)
            if r is not None and r != e.get('frequency_rank'):
                e['frequency_rank'] = r
                changed += 1
            if e.get('frequency_rank'):
                seen.append(e['frequency_rank'])
        # no pretty-printing: the app reads these on every first visit, and smaller is faster
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        summary = manifest['levels'][lvl.upper()]
        summary['minRank'] = min(seen) if seen else None
        summary['maxRank'] = max(seen) if seen else None
    (folder / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Spanish: ranks set on', changed, 'words')


def french(ranks, src_name, out_name):
    folder = ROOT / 'public' / 'assets' / 'aistudio'
    raw = (folder / src_name).read_text(encoding='utf-8-sig')
    rows = list(csv.reader(io.StringIO(raw)))
    header = rows[0]
    col_word, col_rank = header.index('French'), header.index('Frequency rank')
    changed = 0
    for row in rows[1:]:
        if len(row) <= col_rank:
            continue
        r = fr_rank(row[col_word], ranks)
        if r is not None and str(r) != row[col_rank]:
            row[col_rank] = str(r)
            changed += 1
    buf = io.StringIO()
    csv.writer(buf, lineterminator='\r\n').writerows(rows)
    (folder / out_name).write_text(buf.getvalue(), encoding='utf-8-sig', newline='')
    print('French: ranks set on', changed, 'words ->', out_name)


if __name__ == '__main__':
    es_path, fr_path = sys.argv[1], sys.argv[2]
    spanish(load_ranks(es_path))
    french(load_ranks(fr_path), 'french-15k_v2.csv' if (ROOT / 'public/assets/aistudio/french-15k_v2.csv').exists() else 'french-15k_779fc026.csv', 'french-15k_v2.csv')
