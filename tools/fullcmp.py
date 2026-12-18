import json,sys,openpyxl,collections
D=json.load(open(sys.argv[1]))
wb=openpyxl.load_workbook('wi/sheet_now.xlsx',data_only=True)
def tab(name):
    ws=wb[name]; rows=[[('' if c is None else (str(int(c)) if isinstance(c,float) and c==int(c) else str(c))) for c in r] for r in ws.iter_rows(values_only=True)]
    h=rows[0]; return h,[dict(zip(h,r+['']*(len(h)-len(r)))) for r in rows[1:] if any(x!='' for x in r)]
n=lambda s:(s or '').rstrip()
def parse_pre(s):
    out=[]
    for ln in s.split('\n'):
        p=[x.strip() for x in ln.split(' | ')]
        o={'kind':p[0]}
        if p[0]=='flag': o['sets']=p[1]
        elif p[0]=='goto': o['to']=int(p[1])
        o['label']=p[2]
        if len(p)>3: o['hint']=p[3]
        for x in p[4:]:
            k,v=x.split(':',1); o[k]=v
        out.append(o)
    return out
bad=[]
# cards
_,cards=tab('cards'); dc={c['id']:c for c in D['cards']}
for r in cards:
    c=dc.get(int(r['id']))
    if not c: bad.append(('card not in guide',r['id'])); continue
    for f in ('title','text'):
        if n(r[f])!=n(c[f]): bad.append(('card '+f,r['id']))
    pre=r.get('pre','')
    try:
        if pre.strip() and parse_pre(pre)!=c.get('pre'): bad.append(('card pre',r['id']))
        if not pre.strip() and c.get('pre'): bad.append(('card pre only in guide',r['id']))
    except Exception as e: bad.append(('pre parse',r['id'],str(e)))
print('cards',len(cards),'guide',len(D['cards']))
# notes
_,notes=tab('notes'); dn={x['id']:x for x in D['notes']}; dt={t['id']:t for t in D['templates']}
seen=0
for r in notes:
    i=int(r['id']); o=dn.get(i) or dt.get(i)
    if not o:
        if 126<=i<=158: continue
        bad.append(('note not in guide',i)); continue
    seen+=1
    if i in dn and n(r['title'])!=n(o['title']): bad.append(('note title',i))
    if n(r['text'])!=n(o['text']): bad.append(('note text',i))
    if i in dn and r.get('mini','').strip() and json.loads(r['mini'])!=dn[i].get('mini') and i!=73: bad.append(('note mini',i))
print('notes',seen)
# links
_,links=tab('links'); gl=collections.Counter((l['from'],l['to'],l['label'],l.get('hint') or '') for l in D['links'])
sl=collections.Counter((int(r['from_card']),int(r['to_card']),r['label'],r.get('hint','')) for r in links)
for k in (sl-gl): bad.append(('link only in sheet',k))
for k in (gl-sl): bad.append(('link only in guide',k))
print('links',len(links),len(D['links']))
# card_notes
_,cn=tab('card_notes'); g=collections.Counter((x['card'],x['note'],x.get('step') or 0) for x in D['card_notes'])
s=collections.Counter((int(r['card_id']),int(r['note_id']),int(r['step']) if r.get('step','')!='' else 0) for r in cn)
for k in (s-g): bad.append(('card_note only in sheet',k))
for k in (g-s): bad.append(('card_note only in guide',k))
print('card_notes',len(cn),len(D['card_notes']))
# slots
_,sl2=tab('template_slots'); gs={s['id']:s for s in D['slots']}
for r in sl2:
    o=gs.get(int(r['slot_id']))
    if not o: bad.append(('slot not in guide',r['slot_id'])); continue
    if n(r['situation'])!=n(o['situation']) or int(r['card_id'])!=o['card'] or int(r['note_id'])!=o['note']: bad.append(('slot differs',r['slot_id']))
print('slots',len(sl2),len(D['slots']))
# glossary terms in guide exist in sheet
_,gl2=tab('glossary'); gm={r['term']:r['meaning'] for r in gl2}
for t in D['glossary']:
    if t['term'] in gm and n(gm[t['term']])!=n(t['meaning']): bad.append(('glossary differs',t['term']))
    if t['term'] not in gm: bad.append(('glossary term not in sheet',t['term']))
print('total differences',len(bad))
for b in bad[:60]: print(b)
