"""Builds data/*.json from the downloaded sources (paths in SRC, not committed).

Sources:
  CC-CEDICT (MDBG export, CC BY-SA 4.0)            -> pinyin, traditional, English check
  HSK 2.0 (2012) official word lists via hskhsk.com -> HSK level membership
  Make Me a Hanzi dictionary.txt (Arphic/LGPL)      -> character definitions, radicals, components
  Tatoeba cmn/eng sentences + links (CC BY 2.0 FR)  -> example sentences
  hanzi-writer-data 2.0.1 from npm (Arphic)         -> strokes (left as they are without STROKES)
In SRC: cedict.txt, hsk1.txt, hsk2.txt, mmah_dictionary.txt, cmn.tsv, eng.tsv, links.tsv
Run: SRC=/path/to/downloads STROKES=/path/to/hanzi-writer-data python3 scripts/build_data.py
"""
import json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(__file__))
from cedict import load_cedict, num_to_marks, norm_marked, syl_to_marks
import corrections
import course_plan as P

SRC = os.environ['SRC']
OUT = os.path.join(os.path.dirname(__file__), '..', 'data')
problems, left_out = [], []

ce = load_cedict(os.path.join(SRC, 'cedict.txt'))

# HSK membership
hsk = {}
for L in (1, 2):
    for line in open(os.path.join(SRC, f'hsk{L}.txt'), encoding='utf-8-sig'):
        p = line.rstrip('\n').split('\t')
        if len(p) >= 5:
            hsk.setdefault(p[0], L)

BAD_SENSE = re.compile(r'^(surname|variant of|old variant|used in|abbr\.|erhua variant|Japanese variant|see )', re.I)

hsk_marked = {}
for L in (1, 2):
    for line in open(os.path.join(SRC, f'hsk{L}.txt'), encoding='utf-8-sig'):
        p = line.rstrip('\n').split('\t')
        if len(p) >= 5:
            hsk_marked.setdefault(p[0], p[3])

def pick_entry(simp, reading=None, gloss=None):
    es = [e for e in ce.get(simp, []) if not e['py'][0].isupper()] or ce.get(simp, [])
    if reading:
        es = [e for e in es if e['py'].lower() == reading.lower()]
    elif simp in hsk_marked:
        m = [e for e in es if norm_marked(num_to_marks(e['py'])) == norm_marked(hsk_marked[simp])]
        es = m or es
    if gloss:
        g = [e for e in es if gloss_ok(e, gloss)]
        es = g or es
    # prefer entries whose senses are real meanings
    def score(e):
        good = [s for s in e['senses'] if s and not BAD_SENSE.match(s) and not s.startswith('CL:')]
        return len(good)
    es = sorted(es, key=score, reverse=True)
    return es[0] if es else None

def gloss_ok(entry, gloss):
    g = gloss.lower()
    return any(g in s.lower() for s in entry['senses'])

def tones(py):
    return [int(t[-1]) if t[-1].isdigit() else 5 for t in py.split()]

words, order = {}, []
for ui, (title, level, ws) in enumerate(P.UNITS):
    for w in ws:
        simp, reading = (w.split(':') + [None])[:2]
        wid = 'w' + str(len(order) + 1)
        if simp in P.PHRASES:
            ph = P.PHRASES[simp]
            for part in ph['parts']:
                e = pick_entry(part)
                g = P.PHRASE_PART_GLOSS[part]
                if not e or not gloss_ok(e, g):
                    problems.append(f'phrase part {part} gloss {g!r} not in CEDICT')
            item = dict(id=wid, zh=simp, trad=ph['trad'], py=ph['pinyin_num'], en=ph['english'], hsk=hsk.get(simp), unit=ui,
                        src='phrase', parts=ph['parts'])
        else:
            g = P.GLOSS.get(w)
            e = pick_entry(simp, P.READING.get(w), g)
            if not e:
                left_out.append(f'{w}: no CC-CEDICT entry'); continue
            ge = pick_entry(P.GLOSS_VIA[w], None, g) if w in P.GLOSS_VIA else e
            if not g or not gloss_ok(ge, g):
                problems.append(f'{w} [{e["py"]}] gloss {g!r} not found in senses: {e["senses"][:6]}'); continue
            item = dict(id=wid, zh=simp, trad=e['trad'], py=e['py'].lower() if simp not in ('北京', '中国', '汉语') else e['py'],
                        en=g, hsk=hsk.get(simp), unit=ui, src='cedict')
            item['py'] = ' '.join(t.lower() if simp not in ('北京', '中国', '汉语') else t for t in item['py'].split())
        if w in P.NOTES:
            item['note'] = P.NOTES[w]
        item['key'] = w
        words[w] = item
        order.append(w)

if problems:
    print('\n'.join(problems)); sys.exit(1)

# ---- lessons: split each unit into lessons; first unit gentler
units, lessons = [], []
for ui, (title, level, ws) in enumerate(P.UNITS):
    ws = [w for w in ws if w in words]
    size = 3 if ui == 0 else (4 if ui < 3 else 5)
    chunks = [ws[i:i + size] for i in range(0, len(ws), size)]
    if len(chunks) > 1 and len(chunks[-1]) <= 2:
        last = chunks.pop()
        chunks[-1] = chunks[-1] + last
    lids = []
    for ci, ch in enumerate(chunks):
        lid = f'u{ui+1}l{ci+1}'
        lessons.append(dict(id=lid, unit=ui, title=f'{title} {ci+1}', words=[words[w]['id'] for w in ch], sentences=[], grammar=[]))
        lids.append(lid)
    units.append(dict(id=f'u{ui+1}', title=title, hsk=level, lessons=lids))

lesson_of_word = {}
for li, l in enumerate(lessons):
    for wid in l['words']:
        lesson_of_word[wid] = li

# ---- segmentation over course words (simplified forms)
lex = {}
for w in order:
    it = words[w]
    lex.setdefault(it['zh'], it)  # first reading wins (长 = cháng)
maxlen = max(len(k) for k in lex)
PUNCT = set('。，？！、：；“”‘’（）…—,.?! ')

def segment(s):
    toks, i = [], 0
    while i < len(s):
        if s[i] in PUNCT:
            toks.append(('p', s[i])); i += 1; continue
        for L in range(min(maxlen, len(s) - i), 0, -1):
            if s[i:i + L] in lex:
                toks.append(('w', lex[s[i:i + L]])); i += L; break
        else:
            return None
    return toks

# Grammar examples must segment fully
for key, (title, expl, ex_zh, ex_en) in P.GRAMMAR.items():
    seg = segment(ex_zh)
    if not seg or key not in words:
        problems.append(f'grammar {key}: example {ex_zh} does not segment into course words'); continue
    li = max(lesson_of_word[t[1]['id']] for t in seg if t[0] == 'w')
    li = max(li, lesson_of_word[words[key]['id']])
    lessons[li]['grammar'].append(dict(key=key, title=title, text=expl, zh=ex_zh, en=ex_en,
        tokens=[t[1]['id'] if t[0] == 'w' else t[1] for t in seg], source='composed'))
if problems:
    print('\n'.join(problems)); sys.exit(1)

# ---- Tatoeba sentences
cmn = {}
for line in open(os.path.join(SRC, 'cmn.tsv'), encoding='utf-8'):
    p = line.rstrip('\n').split('\t')
    if len(p) == 3: cmn[p[0]] = p[2]
eng = {}
for line in open(os.path.join(SRC, 'eng.tsv'), encoding='utf-8'):
    p = line.rstrip('\n').split('\t')
    if len(p) == 3: eng[p[0]] = p[2]
links = {}
for line in open(os.path.join(SRC, 'links.tsv'), encoding='utf-8'):
    a, b = line.split()
    if b in eng: links.setdefault(a, []).append(b)

RISKY = [re.compile(x) for x in [r'(^|[我你他她它们])得', r'长', r'还(书|钱|给)', r'睡着|着急', r'[一二三四五六七八九十]号', r'了解']]
sentences, seen = [], set()
for sid, zh in cmn.items():
    if sid not in links or not (4 <= len(zh) <= 14):
        continue
    if any(r.search(zh) for r in RISKY):
        continue
    seg = segment(zh)
    if not seg:
        continue
    wtoks = [t[1] for t in seg if t[0] == 'w']
    if len(wtoks) < 2 or len(wtoks) > 7 or zh in seen:
        continue
    seen.add(zh)
    en = min((eng[e] for e in links[sid]), key=len)
    li = max(lesson_of_word[t['id']] for t in wtoks)
    sentences.append(dict(id='s' + sid, zh=zh, en=en, lesson=li,
                          tokens=[t[1]['id'] if t[0] == 'w' else t[1] for t in seg], source=f'tatoeba:{sid}'))

# keep up to 6 per lesson, preferring shorter ones and varied words
by_lesson = {}
for s in sorted(sentences, key=lambda s: (abs(len(s['zh']) - 8), s['id'])):
    by_lesson.setdefault(s['lesson'], []).append(s)
kept = []
for li, ss in by_lesson.items():
    chosen, used = [], set()
    for s in ss:
        key = frozenset(t for t in s['tokens'] if t.startswith('w'))
        if key in used: continue
        used.add(key); chosen.append(s)
        if len(chosen) >= 6: break
    for s in chosen:
        lessons[li]['sentences'].append(s['id'])
    kept += chosen
for s in kept:
    s.pop('lesson')

# ---- characters
mm = {}
for line in open(os.path.join(SRC, 'mmah_dictionary.txt'), encoding='utf-8'):
    d = json.loads(line); mm[d['character']] = d
IDC = set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻？')
chars = {}
for w in order:
    it = words[w]
    sylls = it['py'].split()
    if len(sylls) != len(it['zh']) and not it['zh'].endswith('儿'):
        print('syllable/char mismatch', w, it['py'])
    for i, ch in enumerate(it['zh']):
        if ch not in chars:
            d = mm.get(ch)
            if not d:
                left_out.append(f'character {ch}: not in Make Me a Hanzi'); continue
            comps = [c for c in d.get('decomposition', '') if c not in IDC]
            chars[ch] = dict(ch=ch, def_=d.get('definition', ''), radical=d.get('radical'),
                             radical_def=(mm.get(d.get('radical')) or {}).get('definition', ''),
                             comps=[dict(c=c, d=(mm.get(c) or {}).get('definition', '')) for c in comps if c != ch],
                             py=set(), words=[], first=lesson_of_word[it['id']])
        c = chars.get(ch)
        if not c: continue
        if i < len(sylls):
            c['py'].add(sylls[i])
        c['words'].append(it['id'])
for c in chars.values():
    c['py'] = sorted(c['py']); c['def'] = c.pop('def_')

# ---- pinyin chart: every toneless syllable that occurs in CC-CEDICT
syl = set()
for es in ce.values():
    for e in es:
        for t in e['py'].split():
            m = re.fullmatch(r'([a-z:]+)[1-5]', t)
            if m: syl.add(m.group(1).replace('u:', 'v'))
INITIALS = ['', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's']
FINALS = ['a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er', 'i', 'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong',
          'u', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng', 'v', 've', 'van', 'vn']
ZERO = {'i': 'yi', 'ia': 'ya', 'ie': 'ye', 'iao': 'yao', 'iu': 'you', 'ian': 'yan', 'in': 'yin', 'iang': 'yang', 'ing': 'ying', 'iong': 'yong',
        'u': 'wu', 'ua': 'wa', 'uo': 'wo', 'uai': 'wai', 'ui': 'wei', 'uan': 'wan', 'un': 'wen', 'uang': 'wang', 'ueng': 'weng',
        'v': 'yu', 've': 'yue', 'van': 'yuan', 'vn': 'yun'}
def spell(ini, fin):
    if ini == '':
        return ZERO.get(fin, fin)
    if ini in ('j', 'q', 'x') and fin.startswith('v'):
        return ini + 'u' + fin[1:]
    return ini + fin
chart = []
for ini in INITIALS:
    row = []
    for fin in FINALS:
        sp = spell(ini, fin)
        key = sp.replace('ü', 'v')
        row.append(sp.replace('v', 'ü') if key in syl and sp not in ('', ) else None)
    chart.append(row)

# minimal pairs for tone drills: syllables with a common single-character word in all four tones
MINIMAL = {'ma': ['妈', '麻', '马', '骂'], 'ba': ['八', '拔', '把', '爸'], 'shi': ['诗', '十', '使', '是'],
           'tang': ['汤', '糖', '躺', '烫'], 'mai': [None, '埋', '买', '卖'], 'yi': ['一', '姨', '椅', '亿'],
           'wen': ['温', '文', '吻', '问'], 'tu': ['秃', '图', '土', '兔']}
minimal = []
for base, chs in MINIMAL.items():
    row = []
    for t, ch in enumerate(chs, 1):
        if ch is None:
            row.append(None); continue
        e = pick_entry(ch, f'{base}{t}')
        if not e:
            left_out.append(f'minimal pair {ch} {base}{t}: not in CC-CEDICT'); row.append(None); continue
        g = next((s for s in e['senses'] if s and not BAD_SENSE.match(s) and not s.startswith('CL:')), '')
        row.append(dict(zh=ch, py=f'{base}{t}', en=g.split(';')[0][:40]))
    minimal.append(dict(base=base, items=row))

os.makedirs(OUT, exist_ok=True)
documents = corrections.apply(
    dict(units=units, lessons=lessons, words=[words[w] for w in order], sentences=kept),
    dict(chars=list(chars.values())),
    dict(initials=INITIALS, finals=[f.replace('v', 'ü') for f in FINALS], chart=chart, minimal=minimal))
for name, document in zip(('course', 'chars', 'pinyin'), documents):
    json.dump(document, open(os.path.join(OUT, name + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(f'units {len(units)} lessons {len(lessons)} words {len(order)} sentences {len(kept)} chars {len(chars)} grammar {sum(len(l["grammar"]) for l in lessons)}')
print('left out:', *left_out, sep='\n  ')

# ---- stroke data (Hanzi Writer data package, derived from Make Me a Hanzi / Arphic fonts)
STROKES = os.environ.get('STROKES')
if STROKES:
    course_units = {u['id']: u for u in units}
    lvl_of_lesson = {i: P.UNITS[l['unit']][1] for i, l in enumerate(lessons)}
    packs = {1: {}, 2: {}}
    for c in chars.values():
        d = json.load(open(os.path.join(STROKES, c['ch'] + '.json'), encoding='utf-8'))
        packs[lvl_of_lesson[c['first']]][c['ch']] = d
    for lvl, pack in packs.items():
        json.dump(pack, open(os.path.join(OUT, f'strokes-{lvl}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('strokes', {k: len(v) for k, v in packs.items()})
