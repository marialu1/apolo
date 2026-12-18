import json,itertools,sys
h=open(sys.argv[1],encoding='utf-8').read()
i=h.find('const D = ');j=h.find('\n',i)
D=json.loads(h[i+10:j].rstrip(';'))
cards={c['id']:c for c in D['cards']}; links=D['links']; problems=[]
for l in links:
    if l['from'] not in cards or l['to'] not in cards: problems.append(('link refers to missing card',l['from'],l['to']))
notes={n['id'] for n in D['notes']}; tpl={t['id'] for t in D['templates']}
for c in D['card_notes']:
    if c['card'] not in cards: problems.append(('card_note on missing card',c))
    if c['note'] not in notes: problems.append(('card_note refers to missing note',c))
for s in D['slots']:
    if s['card'] not in cards: problems.append(('slot on missing card',s))
    if s['note'] not in tpl: problems.append(('slot refers to missing template',s))
def resolve(cid,flags):
    for c in D['cards']:
        if c.get('override'):
            for x in c['override'].split(','):
                f,t=x.split(':')
                if f in flags and int(t)==cid: return c['id']
    return cid
def options(cid,flags):
    return sorted([l for l in links if l['from']==cid and (not l.get('only_if') or l['only_if'] in flags) and (not l.get('unless') or l['unless'] not in flags)],key=lambda l:l['order'])
reached=set(); dead=[]
for th in [c for c in D['cards'] if c['type']=='theme']:
    pre=[p['sets'] for p in th.get('pre',[]) if p['kind']=='flag']
    for combo in [set(x) for r in range(len(pre)+1) for x in itertools.combinations(pre,r)]:
        seen=set(); stack=[(th['id'],frozenset(combo))]
        while stack:
            cid,fl=stack.pop()
            if (cid,fl) in seen: continue
            seen.add((cid,fl)); reached.add(cid)
            for p in th.get('pre',[]) if cid==th['id'] else []:
                if p['kind']=='goto': reached.add(p['to'])
            opts=options(cid,fl)
            if not opts and cards[cid]['type']=='question': dead.append((th['title'],cid,sorted(fl)))
            for l in opts:
                nf=set(fl)
                if l.get('sets'): nf.add(l['sets'])
                t=resolve(l['to'],nf)
                if t not in cards: problems.append(('resolve to missing',l)); continue
                stack.append((t,frozenset(nf)))
unreached=[c['id'] for c in D['cards'] if c['id'] not in reached and c['type']!='before']
print('cards',len(cards),'links',len(links),'| problems:',problems or 'none','| dead-end questions:',dead or 'none','| unreached cards:',unreached or 'none')
