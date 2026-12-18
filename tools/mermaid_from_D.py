# usage: python3 -I wi/mermaid_from_D.py wi/D108.json 81,84,87 out.mmd  -> diagram of the guide, straight from the data
import json,re,sys
D=json.load(open(sys.argv[1]));C={c['id']:c for c in D['cards']};ids=[int(x) for x in sys.argv[2].split(',')]
o=['flowchart TD']
for i in ids:
    t=C[i]['title'].replace('"',"'");o.append(f'  c{i}{{"{t}"}}' if C[i]['type']=='question' else f'  c{i}["{t}"]')
for l in D['links']:
    if l['from'] in ids and l['to'] in ids: o.append(f'  c{l["from"]} -->|"{re.sub(r"^Next: ","",l["label"]).replace(chr(34),chr(39))[:48]}"| c{l["to"]}')
open(sys.argv[3],'w').write('\n'.join(o))
