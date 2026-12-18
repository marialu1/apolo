#!/usr/bin/env python3
"""Build a guide: inline the engine (HTML shell + CSS + JavaScript) and a data file (JSON) into ONE html file.

usage: python3 tools/build.py data/demo.json dist/guide.html [--plain book.json] [--repeat book.json]

The engine lives in three readable files (engine/index.html, engine/apolo.css, engine/apolo.js).
The guide that people open is a single file: no server, no install.
It fails loudly if a placeholder is missing, instead of silently producing a broken guide.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from variables import resolve
from chat import derive_chat
import plain_lint, repeat_lint

ENGINE = os.path.join(os.path.dirname(__file__), '..', 'engine')

def read(name):
    return open(os.path.join(ENGINE, name), encoding='utf-8').read()

DEFAULT_PLAIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'plain-demo.json')
DEFAULT_REPEAT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'repeat-demo.json')

def build(data_path, out_path, plain_path=DEFAULT_PLAIN, repeat_path=DEFAULT_REPEAT):
    data = resolve(json.load(open(data_path, encoding='utf-8')))
    # the plain-language check always runs: errors stop the build, warnings are printed (rules live in the book)
    found = plain_lint.lint_data(data, plain_lint.load_book(plain_path))
    for h in found: print(f"{h['severity'].upper():5s} {h['kind']} {h['id']} {h['rule']} {h['message'][:80]}")
    if any(h['severity'] == 'error' for h in found):
        raise SystemExit('plain-language check failed (see ERROR lines above)')
    # the repeated-question check also always runs: the same information must not be asked twice
    rep = repeat_lint.lint_data(data, repeat_lint.load_book(repeat_path))
    for h in rep: print(f"{h['severity'].upper():5s} {h['rule']} {h['message'][:90]}")
    if any(h['severity'] == 'error' for h in rep):
        raise SystemExit('repeated-question check failed (see ERROR lines above)')
    derive_chat(data)   # a chat form for every customer-facing note: hand-written, or split from the text
    shell, css, js = read('index.html'), read('apolo.css'), read('apolo.js')
    marker = 'const D = {};'
    if js.count(marker) != 1:
        raise SystemExit(f'expected exactly one "{marker}" in engine/apolo.js, found {js.count(marker)}')
    for placeholder in ('/*__CSS__*/', '/*__JS__*/'):
        if shell.count(placeholder) != 1:
            raise SystemExit(f'expected exactly one {placeholder} in engine/index.html')
    js = js.replace(marker, 'const D = ' + json.dumps(data, ensure_ascii=False) + ';')
    out = shell.replace('/*__CSS__*/', css).replace('/*__JS__*/', js)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    open(out_path, 'w', encoding='utf-8').write(out)
    return len(out)

if __name__ == '__main__':
    argv = sys.argv[1:]
    plain = argv[argv.index('--plain') + 1] if '--plain' in argv else DEFAULT_PLAIN
    if '--plain' in argv: del argv[argv.index('--plain'):argv.index('--plain') + 2]
    repeat = argv[argv.index('--repeat') + 1] if '--repeat' in argv else DEFAULT_REPEAT
    if '--repeat' in argv: del argv[argv.index('--repeat'):argv.index('--repeat') + 2]
    if len(argv) != 2:
        raise SystemExit(__doc__)
    print('built', build(argv[0], argv[1], plain, repeat), 'bytes ->', argv[1])
