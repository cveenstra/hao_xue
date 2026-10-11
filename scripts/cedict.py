"""Shared helpers: CC-CEDICT parsing and pinyin conversion (numbered <-> tone marks)."""
import re, unicodedata

LINE = re.compile(r'^(\S+) (\S+) \[([^\]]+)\] /(.*)/\s*$')

def load_cedict(path):
    """simplified -> list of {trad, simp, pinyin_num, senses}"""
    out = {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            if line.startswith('#'):
                continue
            m = LINE.match(line)
            if not m:
                continue
            trad, simp, py, defs = m.groups()
            out.setdefault(simp, []).append({'trad': trad, 'simp': simp, 'py': py, 'senses': defs.split('/')})
    return out

MARKS = {'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì', 'o': 'ōóǒò', 'u': 'ūúǔù', 'ü': 'ǖǘǚǜ'}

def syl_to_marks(s):
    """'ni3' -> 'nǐ', 'lu:4' -> 'lǜ', 'ma5' -> 'ma'. Leaves non-pinyin tokens alone."""
    m = re.fullmatch(r'([A-Za-züÜ:]+)([1-5])', s)
    if not m:
        return s
    body, tone = m.group(1), int(m.group(2))
    body = body.replace('u:', 'ü').replace('U:', 'Ü').replace('v', 'ü')
    if tone == 5:
        return body
    low = body.lower()
    # placement rule: a or e takes it; in 'ou' the o; otherwise the last vowel
    if 'a' in low:
        idx = low.index('a')
    elif 'e' in low:
        idx = low.index('e')
    elif 'ou' in low:
        idx = low.index('o')
    else:
        idx = max(i for i, c in enumerate(low) if c in 'aeiouü')
    ch = low[idx]
    marked = MARKS[ch][tone - 1]
    if body[idx].isupper():
        marked = marked.upper()
    return body[:idx] + marked + body[idx + 1:]

def num_to_marks(py):
    return ' '.join(syl_to_marks(t) for t in py.split())

TONE_OF = {}
for v, ms in MARKS.items():
    for i, c in enumerate(ms):
        TONE_OF[c] = i + 1

def strip_marks(s):
    """toneless lowercase, ü kept as v"""
    out = []
    for c in s:
        if c in TONE_OF:
            base = [k for k, v in MARKS.items() if c in v][0]
            out.append(base)
        else:
            out.append(c)
    return ''.join(out).lower().replace('ü', 'v')

def norm_marked(s):
    return unicodedata.normalize('NFC', s).replace(' ', '').replace("'", '').replace('’', '').lower()
