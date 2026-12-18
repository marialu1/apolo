#!/usr/bin/env python3
"""Repeated-question check: the same information must not be asked twice. Link to the card that already asks it.

usage: python3 tools/repeat_lint.py <repeat-book.json> --data <D.json>

A question card can declare the fact it asks with `asks` (a fixed name, for example "first_contact", "country_ddp_dap").
The rules live in the book (JSON), so they can grow without touching this tool:
  require_asks      [[first, last]] card id ranges whose question cards MUST declare `asks` (one range per theme)
  allow_repeat      [{asks, why}] facts that may be asked in several cards, with the reason
  similar           {title_identical, options_overlap_min, severity}: a safety net for questions nobody declared
  allow_similar     [{title, why}] question titles that may repeat on purpose
Checks:
  ASKS_MISSING      a question in a required theme has no `asks`
  ASKS_TWICE        two different cards declare the same fact: link to the existing card instead
  ASKS_ON_PATH      one path through the guide asks the same fact twice
  SAME_TITLE        two question cards have the same title (not declared, not allowed)
  SIMILAR_OPTIONS   two question cards have almost the same options
  SAME_STEPS        two answer cards share the same step text (info only: a person decides if it becomes one note)
"""
import json, re, sys, itertools, collections


def load_book(path):
    return json.load(open(path, encoding='utf-8'))


def _norm(s):
    return re.sub(r'\s+', ' ', re.sub(r'<<[^>]+>>', 'X', re.sub(r'\*\*', '', str(s or ''))).strip().lower())


def _tokens(labels):
    stop = {'the', 'and', 'for', 'not', 'with', 'that', 'customer', 'case'}
    return {w for s in labels for w in re.findall(r'[a-z]{3,}', _norm(s))} - stop


def _themes(D):
    """card id -> set of theme card ids it can be reached from (following links from each theme card)."""
    out = collections.defaultdict(list)
    for l in D.get('links', []):
        out[l['from']].append(l['to'])
    reach = collections.defaultdict(set)
    for t in [c['id'] for c in D['cards'] if c['type'] == 'theme']:
        seen, stack = set(), [t]
        while stack:
            i = stack.pop()
            if i in seen: continue
            seen.add(i); stack += out.get(i, [])
        for i in seen: reach[i].add(t)
    return reach


def lint_data(D, book):
    C = {c['id']: c for c in D['cards']}
    q = [c for c in D['cards'] if c['type'] == 'question']
    out_links = collections.defaultdict(list)
    for l in D.get('links', []): out_links[l['from']].append(l)
    allow = {a['asks'] for a in book.get('allow_repeat', [])}
    res = []
    def add(sev, rule, msg, ids): res.append({'severity': sev, 'rule': rule, 'message': msg, 'ids': ids})
    # 1. declared facts
    for lo, hi in book.get('require_asks', []):
        for c in q:
            if lo <= c['id'] <= hi and not c.get('asks'):
                add('error', 'ASKS_MISSING', f'question {c["id"]} "{c["title"]}" must say what it asks (asks)', [c['id']])
    by = collections.defaultdict(list)
    for c in q:
        if c.get('asks'): by[c['asks']].append(c['id'])
    for fact, ids in by.items():
        if len(ids) > 1 and fact not in allow:
            add('error', 'ASKS_TWICE', f'"{fact}" is asked by cards {ids}: keep one and link to it', ids)
    # 2. one path asks the same fact twice
    starts = [c['id'] for c in D['cards'] if c['type'] == 'theme']
    reported = set()
    def walk(i, seen, asked):
        c = C[i]
        if i in seen: return
        a = c.get('asks') if c['type'] == 'question' else None
        if a and a in asked and a not in allow and (a, i) not in reported:
            reported.add((a, i)); add('error', 'ASKS_ON_PATH', f'a path asks "{a}" twice (again at card {i})', [i])
        for l in out_links.get(i, []):
            if l['to'] in C: walk(l['to'], seen | {i}, asked | ({a} if a else set()))
    for s in starts: walk(s, set(), set())
    # 3. safety net for undeclared questions
    sim = book.get('similar', {})
    ok_titles = {_norm(a['title']) for a in book.get('allow_similar', [])}
    sev = sim.get('severity', 'warn')
    seen_pairs = set()
    for a, b in itertools.combinations(q, 2):
        if a.get('asks') and a.get('asks') == b.get('asks'): continue
        ta, tb = _norm(a['title']), _norm(b['title'])
        if sim.get('title_identical', True) and ta == tb and ta not in ok_titles:
            add(sev, 'SAME_TITLE', f'cards {a["id"]} and {b["id"]} ask "{a["title"]}": declare the fact and link to one card, or allow it in the book', [a['id'], b['id']]); seen_pairs.add((a['id'], b['id'])); continue
        m = sim.get('options_overlap_min')
        if m and ta not in ok_titles and tb not in ok_titles:
            A, B = _tokens(l['label'] for l in out_links[a['id']]), _tokens(l['label'] for l in out_links[b['id']])
            if A and B and len(A & B) / len(A | B) >= m:
                add(sev, 'SIMILAR_OPTIONS', f'cards {a["id"]} and {b["id"]} have almost the same options', [a['id'], b['id']])
    # 4. same steps in several answers (information only)
    if book.get('same_steps', True):
        steps = collections.defaultdict(set)
        for c in D['cards']:
            if c['type'] == 'answer':
                for s in re.findall(r'(?m)^\d+\.\s*(.+)$', c['text']):
                    n = _norm(s)
                    if len(n.split()) >= book.get('same_steps_min_words', 6): steps[n].add(c['id'])
        for n, ids in steps.items():
            if len(ids) > 1: add('info', 'SAME_STEPS', f'cards {sorted(ids)} share the step "{n[:70]}": one note?', sorted(ids))
    return res


def main(argv):
    if len(argv) < 2 or argv[1].startswith('-'): raise SystemExit(__doc__)
    book = load_book(argv[1]); args = argv[2:]
    D = json.load(open(args[args.index('--data') + 1], encoding='utf-8'))
    found = lint_data(D, book)
    for h in found: print(f"{h['severity'].upper():5s} {h['rule']:15s} {h['message']}")
    e = sum(h['severity'] == 'error' for h in found)
    print(f"{e} errors, {sum(h['severity'] == 'warn' for h in found)} warnings, {sum(h['severity'] == 'info' for h in found)} info")
    return 1 if e else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
