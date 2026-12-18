#!/usr/bin/env python3
"""Completeness checklist per card (see docs/CARD-ANATOMY.md). Reads a data json, writes a CSV and prints totals.
usage: python3 tools/completeness.py <D.json> <out.csv> [--marks marks.json]
marks.json: {"<card>": {"<step>": "yes"|"no"}}  (the owner says which steps need help)"""
import csv, json, re, sys, collections
def main(argv):
    D = json.load(open(argv[0])); out = argv[1]
    marks = json.load(open(argv[argv.index('--marks') + 1])) if '--marks' in argv else {}
    NT = {n['id']: n for n in D['notes']}
    cn = collections.defaultdict(list)
    for x in D['card_notes']: cn[x['card']].append(x)
    outl = collections.Counter(l['from'] for l in D['links'])
    themes = sorted(c['id'] for c in D['cards'] if c['type'] == 'theme')
    tt = {c['id']: c['title'] for c in D['cards'] if c['type'] == 'theme'}
    rows = []
    for c in D['cards']:
        t = c['type']; txt = c['text']; notes = [NT[x['note']] for x in cn[c['id']] if x['note'] in NT]
        types = [n['type'] for n in notes]
        theme = tt.get(max([i for i in themes if i <= c['id']], default=None), '')
        r = {'card': c['id'], 'theme': theme, 'type': t, 'title': c['title']}
        if t == 'answer':
            steps = re.findall(r'^\d+\.\s', txt, re.M)
            talks = bool(re.search(r'template|tell the customer|email the customer|inform the customer|reply to the customer|explain to the customer', txt, re.I))
            r.update(steps=len(steps), why='yes' if 'Why:' in txt else 'no', stuck='yes' if 'If it stays stuck:' in txt else 'no',
                     destination='yes' if 'Destination:' in txt else 'no', talks_to_customer='yes' if talks else 'no',
                     say='yes' if 'say' in types else ('MISSING' if talks else ''),
                     steps_with_help=len({x['step'] for x in cn[c['id']] if x.get('step')}),
                     steps_marked=len(marks.get(str(c['id']), {})) or 'needs the owner')
        else:
            r.update(where='yes' if txt.startswith('Where to look') or t == 'theme' else 'no', options=outl.get(c['id'], 0),
                     asks='yes' if c.get('asks') else '')
        r['source'] = 'yes' if any(n.get('src') for n in notes) else 'no source recorded'
        r['to_confirm'] = 'yes' if re.search(r'to confirm|team rule|not in the (KB|source)', txt + ' '.join(n['text'] for n in notes), re.I) else ''
        r['situations'] = 'yes' if c.get('situations') else 'no'
        rows.append(r)
    cols = ['card', 'theme', 'type', 'title', 'steps', 'why', 'stuck', 'destination', 'talks_to_customer', 'say', 'steps_with_help', 'steps_marked', 'where', 'options', 'asks', 'source', 'to_confirm', 'situations']
    with open(out, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, cols, extrasaction='ignore'); w.writeheader(); w.writerows(rows)
    A = [r for r in rows if r['type'] == 'answer']; Q = [r for r in rows if r['type'] == 'question']
    print('answers', len(A), '| why missing', sum(r['why'] == 'no' for r in A), '| destination missing', sum(r['destination'] == 'no' for r in A),
          '| talks but no say', sum(r['say'] == 'MISSING' for r in A), '| no source', sum(r['source'] != 'yes' for r in A), '| no situations', sum(r['situations'] == 'no' for r in A))
    print('questions', len(Q), '| no where-to-look', sum(r['where'] == 'no' for r in Q), '| no source', sum(r['source'] != 'yes' for r in Q), '| no asks', sum(r['asks'] == '' for r in Q), '| >5 options', sum(r['options'] > 5 for r in Q))
    return rows
if __name__ == '__main__': main(sys.argv[1:])
