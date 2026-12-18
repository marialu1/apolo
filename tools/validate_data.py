#!/usr/bin/env python3
"""Validate guide data BEFORE building. Catches the mistakes that cost hours later.

usage: python3 tools/validate_data.py data/demo.json
Exit code 1 if there are errors. Warnings do not fail the run.

Rules come from real bugs and from the method (docs/METHOD.md):
- the engine needs a card of type "before" (start screen);
- every link points to an existing card; every question has 2 to 5 outputs;
- every card is reachable from a theme card; no step points to another card;
- a card's `situations` (phrases an agent would say, used by search) is a short list of text;
- every "say" note has a known moment, and a chat form (if hand-written) is a list of messages;
- rules written once (tools/variables.py): every <<tag>> exists, and no list is copied by hand;
- card_notes / slots point to existing cards and notes, and to steps that exist.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import variables

KEYS = ['cards', 'links', 'notes', 'card_notes', 'slots', 'glossary', 'groups', 'meta']
NOTE_TYPES = {'how', 'say', 'info', 'template'}
# what a customer-facing line is for (see docs/ARCHITECTURE.md, "Voice Book and the voice check")
MOMENTS = {'opening', 'problem', 'hold', 'back', 'ask', 'expectation', 'good_news', 'goodwill', 'no_alt', 'choice',
           'review', 'update', 'instruction', 'noreply', 'insist', 'close', 'boundary', 'internal'}
POINTER = re.compile(r'\b(go back|see the card|follow the card|go to card)\b', re.I)

def n_steps(text):
    return len(re.findall(r'^\s*\d+\.\s', text, re.M))

def validate(D):
    err, warn = [], []
    for k in KEYS:
        if k not in D: err.append(f'missing key: {k}')
    if err: return err, warn
    cards = {}
    for c in D['cards']:
        if c['id'] in cards: err.append(f'duplicate card id {c["id"]}')
        cards[c['id']] = c
    notes = {}
    for n in D['notes']:
        if n['id'] in notes: err.append(f'duplicate note id {n["id"]}')
        notes[n['id']] = n
        if n['type'] not in NOTE_TYPES: warn.append(f'note {n["id"]}: unknown type {n["type"]}')
    if not any(c['type'] == 'before' for c in cards.values()):
        err.append('no card of type "before": the engine start screen needs it')
    out = {}
    for l in D['links']:
        for end in ('from', 'to'):
            if l[end] not in cards: err.append(f'link {l["from"]}->{l["to"]}: card {l[end]} does not exist')
        out.setdefault(l['from'], []).append(l['to'])
    for c in cards.values():
        sit = c.get('situations')
        if sit is not None:
            if not isinstance(sit, list) or not all(isinstance(x, str) and x.strip() for x in sit):
                err.append(f'card {c["id"]}: situations must be a list of non-empty phrases')
            elif len(sit) > 6 or any(len(x.split()) > 20 for x in sit):
                warn.append(f'card {c["id"]}: keep situations to 6 short phrases (20 words each at most)')
    for c in cards.values():
        outs = out.get(c['id'], [])
        if c['type'] == 'question' and not 2 <= len(outs) <= 5:
            err.append(f'question {c["id"]} "{c["title"]}" has {len(outs)} outputs (2 to 5 allowed)')
        if c['type'] == 'answer' and POINTER.search(c['text']):
            warn.append(f'answer {c["id"]}: a step seems to point to another card')
    roots = [c['id'] for c in cards.values() if c['type'] == 'theme']
    seen, stack = set(), list(roots)
    while stack:
        x = stack.pop()
        if x in seen: continue
        seen.add(x); stack += out.get(x, [])
    for c in cards.values():
        if c['type'] in ('question', 'answer') and c['id'] not in seen and not c.get('override'):
            err.append(f'card {c["id"]} "{c["title"]}" is not reachable from any theme')
    for x in D['card_notes']:
        if x['card'] not in cards: err.append(f'card_notes: card {x["card"]} does not exist')
        if x['note'] not in notes: err.append(f'card_notes: note {x["note"]} does not exist')
        step = x.get('step')
        if step and x['card'] in cards and step > n_steps(cards[x['card']]['text']):
            err.append(f'card_notes: card {x["card"]} has no step {step}')
    templates = {t['id'] for t in D.get('templates', [])}
    for s in D['slots']:
        if s['card'] not in cards: err.append(f'slot {s["id"]}: card {s["card"]} does not exist')
        if s['note'] not in notes and s['note'] not in templates:
            err.append(f'slot {s["id"]}: note/template {s["note"]} does not exist')
    used = {x['note'] for x in D['card_notes']} | {s['note'] for s in D['slots']}
    for n in notes.values():
        if n['id'] not in used and n['type'] in ('how', 'say') and n.get('scope') != 'global':
            warn.append(f'note {n["id"]} "{n["title"][:40]}" is not linked to any card')
    for n in D['notes']:
        if n['type'] != 'say': continue
        m = n.get('moment')
        if m is None and str(n.get('title', '')).startswith('What to say'):
            warn.append(f'note {n["id"]}: a "What to say" note has no moment')
        if m is not None and m not in MOMENTS:
            err.append(f'note {n["id"]}: unknown moment "{m}"')
        v = n.get('variants')
        if v is not None:
            if not (isinstance(v, list) and all(isinstance(x, list) and x and all(isinstance(m, str) and m.strip() for m in x) for x in v)):
                err.append(f'note {n["id"]}: variants must be a list of message lists (each a list of non-empty strings)')
            elif any(len(x) > 4 for x in v):
                warn.append(f'note {n["id"]}: a variant has more than 4 messages')
        c = n.get('chat')
        if c is not None:
            if not isinstance(c, list) or not c or not all(isinstance(x, str) and x.strip() for x in c):
                err.append(f'note {n["id"]}: chat must be a list of non-empty messages')
            elif len(c) > 4:
                warn.append(f'note {n["id"]}: chat has {len(c)} messages, keep it to 3')
    e2, w2 = variables.problems(D)
    err += e2; warn += w2
    return err, warn

if __name__ == '__main__':
    D = json.load(open(sys.argv[1], encoding='utf-8'))
    err, warn = validate(D)
    for w in warn: print('warning:', w)
    for e in err: print('ERROR:', e)
    print(f'{len(err)} errors, {len(warn)} warnings')
    sys.exit(1 if err else 0)
