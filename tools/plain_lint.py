#!/usr/bin/env python3
"""Plain-language check for the text the AGENT reads: cards, link labels and hints, "how" and "info" notes.

(Customer-facing lines are checked by tools/voice_lint.py. This one is for the guide itself.)

usage: python3 tools/plain_lint.py <plain-book.json> --data <D.json> [--ids 157-198,22]

The rules live in the book (JSON), not in the code, so they can be changed and grown without touching the tool:
  limits.sentence_max_words        a sentence longer than this is a warning (or what "severity" says)
  avoid[]                          phrases to drop: {id, pattern, why, use, severity}
  acronyms                         every acronym used must be in the guide's glossary, like a small Wikipedia
                                   {pattern, severity, ignore[], skip_lines_matching}
Severity is "error" (the build stops) or "warn" (printed). The same book is used by tools/build.py (--plain).
"""
import json, re, sys


def load_book(path):
    return json.load(open(path, encoding='utf-8'))


def _clean(text):
    text = re.sub(r'<<[^>]+>>', 'X', text or '')
    return re.sub(r'\*\*', '', text)


def sentences(text):
    out = []
    for line in _clean(text).split('\n'):
        line = re.sub(r'^\s*(\d+\.|[-*])\s*', '', line.strip())
        out += [s for s in re.split(r'(?<=[.?!])\s+', line) if s.strip()]
    return out


def glossary_terms(D):
    return {str(g.get('term', '')).lower() for g in D.get('glossary', [])}


def lint_text(text, book, terms):
    hits = []
    cap = book.get('limits', {}).get('sentence_max_words')
    for s in sentences(text):
        n = len(s.split())
        if cap and n > cap:
            hits.append({'severity': book.get('limits', {}).get('severity', 'warn'), 'rule': 'LONG', 'message': f'{n} words (max {cap}). One idea per sentence.', 'excerpt': s[:80]})
    for r in book.get('avoid', []):
        m = re.search(r['pattern'], _clean(text), re.I)
        if m:
            hits.append({'severity': r.get('severity', 'warn'), 'rule': r['id'], 'message': r['why'] + (f" Use: {r['use']}" if r.get('use') else ''), 'excerpt': m.group(0)})
    a = book.get('acronyms')
    if a:
        skip = re.compile(a['skip_lines_matching']) if a.get('skip_lines_matching') else None
        ignore = set(a.get('ignore', []))
        seen = set()
        for line in _clean(text).split('\n'):
            if skip and skip.search(line):
                continue
            for w in re.findall(a['pattern'], line):
                if w not in ignore and w.lower() not in terms and w not in seen:
                    seen.add(w)
                    hits.append({'severity': a.get('severity', 'error'), 'rule': 'ACRONYM', 'message': f'{w} is not in the glossary. Add it, so everyone can look it up.', 'excerpt': w})
    return hits


def _in_ids(i, ids):
    return ids is None or i in ids


def parse_ids(spec):
    ids = set()
    for part in (spec or '').split(','):
        if '-' in part:
            a, b = part.split('-'); ids |= set(range(int(a), int(b) + 1))
        elif part.strip():
            ids.add(int(part))
    return ids or None


def lint_data(D, book, ids=None):
    """Cards (and the links that leave them) in ids; notes attached to those cards. Everything when ids is None."""
    terms = glossary_terms(D)
    notes = {n['id']: n for n in D.get('notes', [])}
    on_cards = {x['note'] for x in D.get('card_notes', []) if _in_ids(x['card'], ids)}
    out = []
    def add(kind, ident, label, text):
        for h in lint_text(text, book, terms):
            out.append(dict(h, kind=kind, id=ident, title=str(label)[:40]))
    for c in D.get('cards', []):
        if not _in_ids(c['id'], ids): continue
        pre = ' '.join(f"{p.get('label', '')}. {p.get('hint', '')}" for p in c.get('pre') or [])
        add('card', c['id'], c['title'], c['title'] + '\n' + c.get('text', '') + '\n' + pre)
    for l in D.get('links', []):
        if _in_ids(l['from'], ids): add('link', f"{l['from']}->{l['to']}", l['label'], l['label'] + '. ' + (l.get('hint') or ''))
    for n in D.get('notes', []):
        if n.get('type') in ('how', 'info') and (ids is None or n['id'] in on_cards):
            add('note', n['id'], n['title'], n['title'] + '\n' + n.get('text', ''))
    return out


def main(argv):
    if len(argv) < 2 or argv[1].startswith('-'): raise SystemExit(__doc__)
    book = load_book(argv[1]); args = argv[2:]
    def opt(name): return args[args.index(name) + 1] if name in args else None
    D = json.load(open(opt('--data'), encoding='utf-8'))
    findings = lint_data(D, book, parse_ids(opt('--ids')))
    for h in findings: print(f"{h['severity'].upper():5s} {h['kind']} {str(h['id']):<9} {h['rule']:8s} {h['message'][:80]}  [{h['excerpt']}]")
    e = sum(h['severity'] == 'error' for h in findings)
    print(f"{e} errors, {len(findings) - e} warnings")
    return 1 if e else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
