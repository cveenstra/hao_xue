"""Puts scripts/corrections.py into data/*.json without the downloaded sources.

  python3 scripts/apply_corrections.py          write the files
  python3 scripts/apply_corrections.py --check  exit 1 if the files are not what the corrections make of them
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import corrections  # noqa: E402

DATA = os.path.join(HERE, '..', 'data')
FILES = ('course.json', 'chars.json', 'pinyin.json')


def text(doc):
    return json.dumps(doc, ensure_ascii=False, separators=(',', ':'))


def read(name):
    with open(os.path.join(DATA, name), encoding='utf-8') as f:
        return f.read()


def write(name, content):
    with open(os.path.join(DATA, name), 'w', encoding='utf-8') as f:
        f.write(content)


if __name__ == '__main__':
    before = [read(n) for n in FILES]
    after = [text(d) for d in corrections.apply(*map(json.loads, before))]
    again = [text(d) for d in corrections.apply(*map(json.loads, after))]
    assert again == after, 'applying the corrections twice must change nothing'
    stale = [n for n, a, b in zip(FILES, before, after) if a != b]
    if '--check' in sys.argv:
        print(f'corrections: {"up to date" if not stale else "not applied to " + ", ".join(stale)}')
        sys.exit(1 if stale else 0)
    for name, content in zip(FILES, after):
        write(name, content)
    print('changed:', ', '.join(stale) or 'nothing')
