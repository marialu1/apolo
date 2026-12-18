/* the data is injected on the next line by tools/build.py */
const D = {};
/* words that belong to one company can be set in the data: D.meta.labels */
const LABEL = Object.assign({ description: 'Description', testPlaceholder: 'Case, e.g. a theme, a carrier' }, (D.meta && D.meta.labels) || {});
const cardById = Object.fromEntries(D.cards.map(c => [c.id, c]));
const noteById = Object.fromEntries(D.notes.map(n => [n.id, n]));
const tplById = Object.fromEntries(D.templates.map(t => [t.id, t]));
const view = document.getElementById('view');
let hist = [];   // {id, crumb, sets}
const norm = s => s.replace(/[–—]/g,'-').replace(/\s+/g,' ').toUpperCase().trim();
const $ = s => document.querySelector(s);

function el(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs||{})){
    if (k==='class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v!==false && v!=null) e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid!=null) e.append(kid.nodeType ? kid : document.createTextNode(kid));
  return e;
}

/* ---------- glossary (first mention per screen), placeholders, links ---------- */
const GL = Object.fromEntries(D.glossary.map(g => [g.term, g.meaning]));
const glRx = D.glossary.length ? new RegExp('\\b(' + D.glossary.map(g => g.term).sort((a,b) => b.length-a.length).join('|') + ')(s?)\\b', 'g') : /(?!)/g;
let seen = new Set();
function glossed(text){
  const frag = document.createDocumentFragment();
  for (const seg of text.split(/("[^"]*")/)){
    if (seg.startsWith('"')) { frag.append(seg); continue; }
    let last = 0, m; glRx.lastIndex = 0;
    while ((m = glRx.exec(seg))){
      if (m.index > last) frag.append(seg.slice(last, m.index));
      if (seen.has(m[1])) frag.append(m[0]);
      else { seen.add(m[1]); const s = el('span', {class:'gl', tabindex:'0'}, m[0]); s.dataset.def = GL[m[1]]; frag.append(s); }
      last = m.index + m[0].length;
    }
    if (last < seg.length) frag.append(seg.slice(last));
  }
  return frag;
}
function linked(text){
  const frag = document.createDocumentFragment();
  for (const part of text.split(/(https?:\/\/[^\s)]+)/)){
    if (/^https?:\/\//.test(part)) frag.append(el('a', {href:part, target:'_blank', rel:'noopener'}, part.replace(/^https?:\/\//,'')));
    else if (part) frag.append(glossed(part));
  }
  return frag;
}
const inline = text => {
  const frag = document.createDocumentFragment();
  for (const part of text.split(/(\[[^\]]+\])/)){
    if (/^\[[^\]]+\]$/.test(part)) frag.append(el('span', {class:'ph'}, part)); else if (part) frag.append(linked(part));
  }
  return frag;
};
const G = text => {
  const frag = document.createDocumentFragment();
  for (const part of text.split(/(\*\*[^*]+\*\*)/)){
    if (/^\*\*[^*]+\*\*$/.test(part)) frag.append(el('strong', {}, inline(part.slice(2, -2)))); else if (part) frag.append(inline(part));
  }
  return frag;
};
const tip = $('#tip');
function showTip(t){
  tip.textContent = t.dataset.def; tip.classList.add('on');
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8) + 'px';
  let y = r.top - h - 8; if (y < 8) y = r.bottom + 8; tip.style.top = y + 'px';
}
document.addEventListener('mouseover', e => { const t = e.target.closest('.gl'); if (t) showTip(t); });
document.addEventListener('mouseout', e => { if (e.target.closest('.gl')) tip.classList.remove('on'); });
document.addEventListener('focusin', e => { const t = e.target.closest('.gl'); if (t) showTip(t); });
document.addEventListener('focusout', () => tip.classList.remove('on'));
document.addEventListener('click', e => { const t = e.target.closest('.gl'); if (t) showTip(t); else tip.classList.remove('on'); });
window.addEventListener('scroll', () => tip.classList.remove('on'), {passive:true});

/* ---------- small pieces ---------- */
async function copyText(text, btn){
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; }
  catch(e){ try { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch(_){} }
  const old = btn.dataset.old || btn.textContent; btn.dataset.old = old;
  btn.textContent = ok ? 'Copied ✓' : 'Select & copy'; btn.classList.toggle('done', ok);
  setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, 1500);
}
function parseAnswer(text){
  const out = {steps:[], why:'', stuck:'', dest:''};
  for (const line of text.split('\n')){
    let m;
    if ((m = line.match(/^\d+\.\s*(.*)$/))) out.steps.push(m[1]);
    else if (line.startsWith('Why:')) out.why = line.slice(4).trim();
    else if (line.startsWith('If it stays stuck:')) out.stuck = line.slice(18).trim();
    else if (line.startsWith('Destination:')) out.dest = line.slice(12).trim();
  }
  return out;
}
function lookupBox(name, label){
  const rows = (D.lookups && D.lookups[name]) || [];
  const id = 'dl_' + name;
  const dl = el('datalist', {id}, rows.map(r => el('option', {value:r.k})));
  const inp = el('input', {type:'text', list:id, placeholder:'Type the country', 'aria-label':label});
  const res = el('span', {class:'res'}); const cp = el('button', {class:'btn', type:'button', hidden:true}, 'Copy');
  inp.addEventListener('input', () => {
    const f = rows.find(r => r.k.toLowerCase() === inp.value.trim().toLowerCase());
    res.textContent = f ? f.v : ''; cp.hidden = !f; cp.onclick = () => copyText(f.v, cp);
  });
  return el('div', {class:'lookup'}, el('label', {}, label), inp, dl, res, cp);
}

function miniCard(n, sp){
  const rows = new Map(), steps = []; let m;
  for (const raw of n.text.split('\n')){ const line = raw.trim(); if (!line) continue;
    if ((m = line.match(/^\d+\.\s+(.*)$/))) steps.push(m[1]);
    else if ((m = line.match(/^([^:\d][^:]{0,58}):\s+(.+)$/))) rows.set(m[1], m[2]); }
  const tbc = rows.get('To confirm'); rows.delete('To confirm');
  const used = new Set(), get = k => { used.add(k); return rows.get(k); };
  const box = el('div', {class:'mc'}), body = el('div', {class:'mc-b'});
  const tick = li => li.addEventListener('click', e => { if (e.target.closest('a,button')) return; li.classList.toggle('done'); });
  if (sp.facts){ const f = sp.facts.filter(k => rows.has(k)).map(k => { used.add(k); return el('span', {class:'mc-f'}, el('em', {}, k), ' ', G(rows.get(k))); }); if (f.length) box.append(el('div', {class:'mc-facts'}, ...f)); }
  let stopBox = null;
  if (sp.stop && rows.has(sp.stop.row)){
    stopBox = el('div', {class:'mc-not', hidden:true}, el('b', {}, 'Price Match does not apply. '), G(get(sp.stop.row)));
    const seg = el('div', {class:'mc-q'}, el('span', {}, sp.stop.label));
    const no = el('button', {type:'button', 'aria-pressed':'true'}, 'No'), yes = el('button', {type:'button', 'aria-pressed':'false'}, 'Yes');
    const set = v => { no.setAttribute('aria-pressed', String(!v)); yes.setAttribute('aria-pressed', String(v)); stopBox.hidden = !v; body.hidden = v; };
    no.addEventListener('click', () => set(false)); yes.addEventListener('click', () => set(true));
    seg.append(no, yes); box.append(seg, stopBox);
  }
  const todo = el('ol', {class:'mc-todo'});
  if (sp.steps) for (const s of steps){ const li = el('li', {}, el('span', {class:'bx'}), el('span', {}, G(s))); tick(li); todo.append(li); }
  for (const a of (sp.acts || [])){ if (!rows.has(a.k)) continue; const v = get(a.k);
    const li = el('li', {}, el('span', {class:'bx'}), el('span', {class:'tx'}, el('b', {}, a.k + ': '), G(v)));
    if (a.copy){ const mm = v.match(new RegExp(a.copy)); if (mm){ const cp = el('button', {class:'btn mc-cp', type:'button'}, a.cl); cp.addEventListener('click', () => copyText(mm[1], cp)); li.append(cp); } }
    tick(li); todo.append(li); }
  if (todo.children.length) body.append(todo);
  const ifs = (sp.ifs || []).filter(x => rows.has(x.k));
  if (ifs.length){
    const chips = el('div', {class:'mc-q mc-ifs'}, el('span', {}, 'Only if:')), out = el('div', {class:'mc-ifout'});
    const active = new Set(), draw = () => { out.replaceChildren(...ifs.filter(x => active.has(x.k)).map(x => el('div', {class:'mc-if'}, G(rows.get(x.k))))); };
    for (const x of ifs){ used.add(x.k); const b = el('button', {type:'button', 'aria-pressed':'false'}, x.t); b.addEventListener('click', () => { if (active.has(x.k)) active.delete(x.k); else active.add(x.k); b.setAttribute('aria-pressed', String(active.has(x.k))); draw(); }); chips.append(b); }
    body.append(chips, out);
  }
  if (sp.pick){
    const always = sp.always || [];
    const opts = sp.pick.filter(x => rows.has(x.k));
    const q = el('div', {class:'mc-q'}, el('span', {}, sp.q || 'Which case?'));
    const ans = el('div', {class:'mc-ans', hidden:true});
    for (const x of opts){ const b = el('button', {type:'button', 'aria-pressed':'false'}, x.t); b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; q.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', String(on)); ans.hidden = !on; ans.replaceChildren(G(rows.get(x.k))); }); q.append(b); }
    body.append(q, ans);
    for (const k of always) if (rows.has(k)){ used.add(k); body.append(el('p', {class:'mc-info'}, el('b', {}, k + ': '), G(rows.get(k)))); }
  }
  const more = (sp.more || []).filter(k => rows.has(k));
  const rest = [...rows.keys()].filter(k => !used.has(k) && !more.includes(k)).concat(more);
  if (rest.length){ const dl = el('dl', {class:'rows'}); for (const k of rest) dl.append(el('dt', {}, k), el('dd', {}, G(rows.get(k)))); body.append(el('details', {class:'mc-more'}, el('summary', {}, 'Details'), dl)); }
  box.append(body); if (tbc) box.append(el('span', {class:'tbc'}, el('mark', {class:'fill'}, 'Still to confirm: ' + tbc))); return box;
}
function noteBlocks(n){
  const sp = n.mini || ((n.text.match(/^\d+\.\s/gm) || []).length >= 2 && !/^@lookup/m.test(n.text) ? {steps:true} : null);
  if (sp && !n.media) return [miniCard(n, sp)];
  const wrap = el('div', {class:'nb'});
  let list = null, rows = null, m;
  for (const raw of n.text.split('\n')){
    const line = raw.trim(); if (!line) continue;
    if ((m = line.match(/^To confirm:\s*(.*)$/))){ wrap.append(el('span', {class:'tbc'}, el('mark', {class:'fill'}, 'Still to confirm: ' + m[1]))); list = rows = null; continue; }
    if ((m = line.match(/^@lookup\s+(\w+)\s*\|\s*(.+)$/))){ wrap.append(lookupBox(m[1], m[2])); list = rows = null; continue; }
    if ((m = line.match(/^\d+\.\s+(.*)$/))){ if (!list){ list = el('ol', {class:'ns'}); wrap.append(list); rows = null; } list.append(el('li', {}, G(m[1]))); continue; }
    if ((m = line.match(/^([^:\d][^:]{0,58}):\s+(.+)$/))){ if (!rows){ rows = el('dl', {class:'rows'}); wrap.append(rows); list = null; } rows.append(el('dt', {}, m[1]), el('dd', {}, G(m[2]))); continue; }
    wrap.append(el('p', {}, G(line))); list = rows = null;
  }
  if (n.media){
    const media = el('div', {class:'media'});
    for (const u of n.media.split(/\s*[,;]\s*/).filter(Boolean)){
      if (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(u)) media.append(el('img', {src:u, alt:n.title, loading:'lazy'}));
      else if (/\.(mp4|webm|mov)(\?.*)?$/i.test(u)) media.append(el('video', {src:u, controls:true}));
      else media.append(el('p', {}, el('a', {href:u, target:'_blank', rel:'noopener'}, u)));
    }
    wrap.append(media);
  }
  return [wrap];
}
function sayBlock(n){
  const spoken = /^What to say/.test(n.title);
  const cp = el('button', {class:'btn', type:'button'}, 'Copy note');
  cp.addEventListener('click', () => copyText(n.text, cp));
  const t = el('div', {class:'t'});
  if (/^What to say/.test(n.title)) t.append(el('div', {class:'sl'}, 'What to say'));
  for (const part of n.text.split(/(\[[^\]]+\])/)) if (/^\[[^\]]+\]$/.test(part)) t.append(el('span', {class:'ph'}, part)); else t.append(part);
  if (spoken && channel === 'chat' && n.chat && n.chat.length){
    const sets = [n.chat].concat(n.variants || []); let k = 0;
    const box = el('div', {class:'chatb'}), body = el('div', {class:'cms'});
    const alt = sets.length > 1 ? el('button', {class:'alt', type:'button', title:'Show another way to say it'}, '') : null;
    const draw = () => {
      body.replaceChildren(...sets[k].map(m => {
        const row = el('div', {class:'cm'}), cb = el('button', {class:'cpy', type:'button', title:'Copy this message'}, 'Copy');
        const bub = el('span', {class:'bub'});
        for (const part of m.split(/(\[[^\]]+\])/)) if (/^\[[^\]]+\]$/.test(part)) bub.append(el('span', {class:'ph'}, part)); else bub.append(part);
        cb.addEventListener('click', e => { e.stopPropagation(); copyText(m, cb); row.classList.add('sent'); });
        row.append(bub, cb); return row;
      }));
      if (alt) alt.textContent = 'Another way (' + (k + 1) + '/' + sets.length + ')';
    };
    if (alt) alt.addEventListener('click', () => { k = (k + 1) % sets.length; draw(); });
    draw();
    box.append(el('div', {class:'chh'}, el('span', {class:'lb'}, 'Chat \u00b7 one message at a time'), alt), body);
    return box;
  }
  if (spoken){ const c2 = el('button', {class:'cpy', type:'button', title:'Copy what to say'}, 'Copy'); c2.addEventListener('click', e => { e.stopPropagation(); copyText(n.text, c2); }); return el('div', {class:'sayc open'}, el('span', {class:'lb'}, 'Say aloud'), t, c2); }
  return el('div', {class:'say'}, t, cp);
}
function howPanel(notes){
  const box = el('div', {class:'how', hidden:true});
  const groups = new Map(), order = [];
  for (const n of notes){
    const [g, v] = n.title.includes(' · ') ? n.title.split(' · ') : [null, null];
    if (g){ if (!groups.has(g)){ groups.set(g, []); order.push({g}); } groups.get(g).push({v, n}); }
    else order.push({n});
  }
  for (const o of order){
    const blk = el('div', {class:'blk'});
    if (o.g){
      const items = groups.get(o.g), out = el('div', {});
      const seg = el('div', {class:'seg', role:'group', 'aria-label':o.g});
      items.forEach(({v, n}) => {
        const b = el('button', {type:'button', 'aria-pressed':'false'}, v);
        b.addEventListener('click', () => { seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x===b))); out.replaceChildren(...noteBlocks(n)); });
        seg.append(b);
      });
      out.append(el('p', {class:'meta'}, 'Which one?'));
      blk.append(el('h4', {}, o.g), seg, out);
    } else blk.append(el('h4', {}, o.n.title.replace(/^Check:\s*/, '')), ...noteBlocks(o.n));
    box.append(blk);
  }
  return box;
}
let openLupa = null;
function lupas(notes){
  const entries = [], groups = new Map();
  for (const n of notes){
    if (n.title.includes(' \u00b7 ')){
      const g = n.title.split(' \u00b7 ')[0];
      if (!groups.has(g)){ const e = {label:g, notes:[]}; groups.set(g, e); entries.push(e); }
      groups.get(g).notes.push(n);
    } else entries.push({label:n.title.replace(/^Check:\s*/, ''), notes:[n], chk:/^Check:/.test(n.title) || !!n.check});
  }
  const chips = [], panels = [];
  for (const e of entries){
    const box = howPanel(e.notes); box.classList.add('how1');
    const ic = el('span', {class:'ic', 'aria-hidden':'true'});
    ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
    const b = el('button', {class:'lupa' + (e.chk ? ' chk' : ''), type:'button', 'aria-expanded':'false', title:e.label}, ic, el('span', {class:'lt'}, e.label));
    b.addEventListener('click', () => { const open = box.hidden; if (open && openLupa && openLupa.b !== b && openLupa.b.isConnected){ openLupa.box.hidden = true; openLupa.b.setAttribute('aria-expanded', 'false'); } box.hidden = !open; b.setAttribute('aria-expanded', String(open)); openLupa = open ? {b, box} : null; });
    chips.push(b); panels.push(box);
  }
  return {chips, panels};
}
function toggleLink(label, box){
  const b = el('button', {class:'lnk', type:'button', 'aria-expanded':'false'}, label + ' ▾');
  b.addEventListener('click', () => { const open = box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', String(open)); b.textContent = label + (open ? ' ▴' : ' ▾'); });
  return b;
}
function mailControl(card, stepText, idx){
  const slots = D.slots.filter(s => s.card === card.id), t = norm(stepText.replace(/\*\*/g, '')), groups = new Map();
  for (const s of slots){
    if (!s.note) continue;
    if (s.step){ if (s.step !== idx) continue; }
    else if (!(t.includes(norm(tplById[s.note].title)) || /MATCHING TEMPLATE/.test(t))) continue;
    if (!groups.has(s.note)) groups.set(s.note, []);
    groups.get(s.note).push(s.situation);
  }
  const items = [...groups.entries()].map(([note, sits]) => ({note, label: sits.join(' · ')}));
  if (!items.length) return null;
  const isDesc = (slots.find(s => s.note === items[0].note) || {}).kind === 'ccc_description';
  const missing = /REJECT/.test(t) ? slots.filter(s => !s.note) : [];
  const pre = el('div', {class:'pre', hidden:true});
  let cur = items[0];
  const fill = () => { pre.replaceChildren(); for (const part of tplById[cur.note].text.split(/(\[[^\]]+\]|\{\{[^}]+\}\})/)) if (/^(\[[^\]]+\]|\{\{[^}]+\}\})$/.test(part)) pre.append(el('mark', {}, part)); else pre.append(part); };
  fill();
  const sel = items.length > 1 ? el('select', {'aria-label':isDesc ? 'Which description' : 'Which email'}, items.map((it, i) => el('option', {value:i}, it.label))) : el('span', {}, items[0].label);
  if (items.length > 1) sel.addEventListener('change', () => { cur = items[+sel.value]; fill(); });
  const cp = el('button', {class:'btn', type:'button'}, isDesc ? 'Copy description' : 'Copy email');
  cp.addEventListener('click', () => copyText(tplById[cur.note].text, cp));
  const pv = el('button', {class:'lnk', type:'button'}, 'Preview ▾');
  pv.addEventListener('click', () => { pre.hidden = !pre.hidden; pv.textContent = pre.hidden ? 'Preview ▾' : 'Hide ▴'; });
  const row = el('div', {class:'mailrow'}, el('span', {class:'lab'}, isDesc ? '📋 ' + LABEL.description : '✉ Email'), sel, cp, pv);
  const extra = missing.map(m => el('span', {class:'todo'}, m.situation + ': no email yet'));
  return [row, ...extra, pre];
}
function stepsList(card, a){
  const notesFor = n => D.card_notes.filter(x => x.card === card.id && x.step === n).sort((p,q) => p.order-q.order).map(x => noteById[x.note]).filter(Boolean);
  return el('ol', {class:'steps'}, a.steps.map((s, i) => {
    const st = el('div', {class:'st'}, G(s.replace(/\s*\(see How\)/g, ''))), li = el('li', {}, st);
    const attached = notesFor(i+1), says = attached.filter(n => n.type === 'say'), hows = attached.filter(n => n.type !== 'say');
    const mail = mailControl(card, s, i+1);
    const row = el('div', {class:'row'});
    const lp = hows.length ? lupas(hows) : null;
    if (lp) st.append(...lp.chips);
    if (mail){ row.append(mail[0], ...mail.slice(1, -1)); }
    if (row.children.length) li.append(row);
    if (mail) li.append(mail[mail.length-1]);
    if (lp) li.append(...lp.panels);
    for (const n of says) li.append(sayBlock(n));
    return li;
  }));
}
const FEEDBACK_URL = '', FEEDBACK_TOKEN = '';
function feedbackBox(){
  const card = current(), th = hist.length ? cardById[hist[0].id] : null;
  const sel = el('select', {id:'fbtype', 'aria-label':'What kind of problem'}, ...['The content is wrong','Something is missing','It is confusing','It is slow to use','Other'].map(t => el('option', {value:t}, t)));
  const sev = el('select', {id:'fbsev', 'aria-label':'How urgent'}, el('option', {value:'média'}, 'Normal'), el('option', {value:'alta'}, 'Urgent: it affects the customer'), el('option', {value:'baixa'}, 'Small thing'));
  const ta = el('textarea', {id:'fbtext', placeholder:'What happened? What did you expect?', 'aria-label':'What happened'});
  const ver = D.meta.release + ' · ' + D.meta.built + (D.meta.build ? ' · ' + D.meta.build : '');
  const cp = el('button', {class:'btn', type:'button'}, 'Copy report');
  cp.onclick = () => copyText(['APOLO · ' + ver, 'Theme: ' + (th ? th.title : '-'), 'Card: ' + (card ? card.id + ' · ' + card.title : '-'), 'Type: ' + sel.value, 'What happened: ' + ta.value.trim()].join('\n'), cp);
  const msg = el('span', {class:'fn', style:'margin:0', role:'status'}, FEEDBACK_URL ? '' : 'Then paste it where the team collects feedback.');
  let send = null;
  if (FEEDBACK_URL){
    send = el('button', {class:'btn', type:'button'}, 'Send');
    send.onclick = async () => {
      if (!ta.value.trim()){ msg.textContent = 'Please write what happened.'; return; }
      send.disabled = true; msg.textContent = 'Sending…';
      const rid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const body = JSON.stringify({token:FEEDBACK_TOKEN, rid, version:ver, theme:th ? th.title : '', card:card ? card.id + ' · ' + card.title : '', type:sel.value, severity:sev.value, text:ta.value.trim()});
      const opts = {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body};
      let ok = false, sure = true;
      try { const r = await fetch(FEEDBACK_URL, opts); const j = await r.json(); ok = !!j.ok; }
      catch (e) { try { await fetch(FEEDBACK_URL, {...opts, mode:'no-cors'}); ok = true; sure = false; } catch (e2) { ok = false; } }
      send.disabled = false;
      if (ok){ ta.value = ''; msg.textContent = sure ? 'Sent. Thank you!' : 'Sent. Thank you! (We could not confirm it. If it is important, use Copy report too.)'; }
      else msg.textContent = 'Could not send. Use Copy report and paste it where the team collects feedback.';
    };
  }
  return el('div', {class:'fb'}, el('h4', {}, 'Report a problem'), el('p', {class:'fn'}, 'No customer data, please. The report includes the version, theme and card.'), sel, sev, ta,
    el('div', {class:'row2'}, send, cp, msg));
}
let flowOn = {}, flowSt = {};
const isFlow = c => flowOn[c.id] !== undefined ? flowOn[c.id] : true;
function flowSteps(card, a){
  const st = flowSt[card.id] || (flowSt[card.id] = {done:new Set(), close:new Set(), exit:null});
  const wrap = el('div', {class:'fl'});
  const notesFor = n => D.card_notes.filter(x => x.card === card.id && x.step === n).sort((p,q) => p.order-q.order).map(x => noteById[x.note]).filter(Boolean);
  const N = a.steps.length, out0 = optionsFor(card);
  const draw = (scroll) => {
    const cur = st.exit ? -1 : a.steps.findIndex((_, i) => !st.done.has(i));
    const kids = [N < 2 ? null : el('div', {class:'fl-p'}, el('b', {}, st.exit ? 'Resolved' : cur < 0 ? 'All steps done' : 'Step ' + (cur+1) + ' of ' + N), el('span', {class:'bar'}, el('i', {style:'width:' + (st.exit ? 100 : Math.round(100*st.done.size/N)) + '%'})))];
    a.steps.forEach((s, i) => {
      const state = st.done.has(i) ? 'done' : st.exit ? 'skip' : i === cur ? 'cur' : 'up';
      const txt = s.replace(/\s*\(see How\)/g, '');
      const box = el('div', {class:'bt ' + state}, el('div', {class:'bth'}, el('span', {class:'n'}, state === 'done' ? '\u2713' : state === 'skip' ? '\u2013' : String(i+1)), el('div', {class:'tx'}, G(txt)), state === 'done' ? el('button', {class:'re', type:'button', onclick:() => { for (let k = i; k < N; k++) st.done.delete(k); st.exit = null; st.close.clear(); draw(true); }}, 'Reopen') : state === 'skip' ? el('span', {class:'na'}, 'Not needed') : null));
      if (state === 'cur'){
        const attached = notesFor(i+1), says = attached.filter(n => n.type === 'say'), hows = attached.filter(n => n.type !== 'say');
        const mail = mailControl(card, s, i+1);
        const isExc = n => /^(If |Private Client)/.test(n.title);
        const main = hows.filter(n => !isExc(n)), exc = hows.filter(isExc);
        const rowsOf = ns => { const gs = new Map(); for (const n of ns){ const k = n.title.includes(' \u00b7 ') ? n.title.split(' \u00b7 ')[0] : n.id; if (!gs.has(k)) gs.set(k, []); gs.get(k).push(n); } return el('div', {class:'dol'}, ...[...gs.values()].map(g => { const l = lupas(g); return el('div', {class:'dor'}, ...l.chips, ...l.panels); })); };
        if (mail || hows.length){
          const row = el('div', {class:'row'}); if (mail) row.append(mail[0], ...mail.slice(1, -1));
          box.append(el('div', {class:'lane'}, el('div', {class:'lh'}, 'Do'), mail ? row : null, mail ? mail[mail.length-1] : null,
            main.length ? el('div', {class:'lh', style:'margin-top:12px'}, 'Look up, in this order') : null, main.length ? rowsOf(main) : null,
            exc.length ? el('details', {class:'exc'}, el('summary', {}, 'If something is off (' + exc.length + ')'), rowsOf(exc)) : null));
        }
        if (says.length) box.append(el('div', {class:'lane'}, el('div', {class:'lh'}, 'Say'), ...says.map(n => sayBlock(n))));
        const ex = (attached.find(n => n.mini && n.mini.exit) || {mini:{}}).mini.exit;
        box.append(el('div', {class:'go2'},
          el('button', {class:'next', type:'button', onclick:() => { st.done.add(i); draw(true); }}, ex ? ex.continue : i === N-1 ? 'Done' : 'Done, next step'),
          ex ? el('button', {class:'btn', type:'button', onclick:() => { for (let k = 0; k <= i; k++) st.done.add(k); st.exit = {i, text:ex.text}; draw(true); }}, ex.label) : null));
      }
      kids.push(box);
    });
    if (st.exit) kids.push(el('div', {class:'tdone'}, el('b', {}, 'Query resolved. '), st.exit.text.replace(/^Query resolved\.?\s*/, '')));
    if (cur < 0){
      const items = ['The note for the next agent is in the case', 'The case status is set', 'The re-open date is set'];
      if (!optionsFor(card).length || st.exit) kids.push(el('div', {class:'bc'}, el('h4', {}, 'Before you close'), ...items.map((t, k) => { const cb = el('input', {type:'checkbox'}); cb.checked = st.close.has(k); cb.onchange = () => { cb.checked ? st.close.add(k) : st.close.delete(k); }; return el('label', {}, cb, t); })));
      const out = optionsFor(card);
      if (st.exit) kids.push(el('div', {class:'nx', style:'align-items:flex-start'}, el('button', {class:'next', type:'button', onclick:toStart}, 'Another case \u21ba')));
      else if (out.length === 1) kids.push(el('div', {class:'nx', style:'align-items:flex-start'}, el('button', {class:'next', type:'button', onclick:() => pickLink(out[0])}, out[0].label.replace(/^Next:\s*/, '') + ' \u2192'), out[0].hint ? el('span', {class:'nh', style:'text-align:left'}, out[0].hint) : null));
    } else {
      const out = optionsFor(card);
      if (out.length === 1) kids.push(el('button', {class:'flt', type:'button', onclick:() => pickLink(out[0])}, 'Skip to the next question: ' + out[0].label.replace(/^Next:\s*/, '')));
    }
    wrap.replaceChildren(...kids.filter(Boolean));
    if (scroll){ const t = wrap.querySelector('.bt.cur') || wrap.querySelector('.bc') || wrap.querySelector('.tdone'); if (t) t.scrollIntoView({block:'start'}); }
  };
  draw(); return wrap;
}
function plainNotes(card){
  const notes = D.card_notes.filter(x => x.card === card.id && !x.step).sort((a,b) => a.order-b.order).map(x => noteById[x.note]).filter(n => n && !(card.type === 'question' && n.type === 'say'));
  if (!notes.length) return [];
  const hows = notes.filter(n => n.type === 'how'), rest = notes.filter(n => n.type !== 'how'), out = [];
  if (hows.length){ const lp = lupas(hows); out.push(el('div', {}, el('div', {class:'row'}, ...lp.chips), ...lp.panels)); }
  if (rest.length){
    const acc = el('div', {class:'bys-notes gk'});
    for (const n of rest){
      const d = el('div', {class:'bys-d gkd', hidden:true}, ...noteBlocks(n));
      const b = el('button', {class:'bys-n', type:'button', 'aria-expanded':'false'}, el('span', {class:'inf', 'aria-hidden':'true'}), el('b', {}, n.title.replace(/^Check:\s*/, '')), el('span', {class:'chev', 'aria-hidden':'true'}, '\u25be'));
      b.addEventListener('click', () => { const open = d.hidden; acc.querySelectorAll('.bys-d').forEach(x => x.hidden = true); acc.querySelectorAll('.bys-n').forEach(x => x.setAttribute('aria-expanded', 'false')); d.hidden = !open; b.setAttribute('aria-expanded', String(open)); });
      acc.append(el('div', {class:'prenote'}, b, d));
    }
    out.push(el('details', {class:'more'}, el('summary', {}, 'Good to know (' + rest.length + ')'), acc));
  }
  return out;
}

/* ---------- navigation ---------- */
const flags = () => new Set([...hist.flatMap(h => h.sets ? [h.sets] : []), ...(hist[0] && hist[0].pre ? [...hist[0].pre] : [])]);
function resolve(id){
  const f = flags();
  const o = D.cards.find(c => c.override && c.override.split(',').some(x => f.has(x.split(':')[0]) && +x.split(':')[1] === id));
  return o ? o.id : id;
}
const current = () => hist.length ? cardById[hist[hist.length-1].id] : null;
const optionsFor = card => { const f = flags(); return D.links.filter(l => l.from === card.id && (!l.only_if || f.has(l.only_if)) && (!l.unless || !f.has(l.unless))).sort((a,b) => a.order-b.order); };
function pushCard(id, crumb, sets){ hist.push({id, crumb, sets}); render(); window.scrollTo({top:0}); }
function pickLink(l){
  const sets = l.sets || null;
  hist.push({id:-1, crumb:null, sets}); const rid = resolve(l.to); hist.pop();
  pushCard(rid, /^Next:/.test(l.label) ? null : l.label, sets);
}
function pickTheme(t){
  hist = [{id:t.id, crumb:t.cat ? t.cat[1] : t.title}];
  const out = optionsFor(t);
  if (out.length === 1) pickLink({...out[0], label:'Next: start'}); else render();
}
function back(){
  if (!hist.length){ if (grp){ grp = null; render(); window.scrollTo({top:0}); } return; }
  hist.pop();
  if (hist.length === 1 && cardById[hist[0].id].type === 'theme') hist = [];
  render(); window.scrollTo({top:0});
}
let grp = null;
function startList(){ if (grp){ const g = D.groups.find(x => x.id === grp); return g.themes.map(id => ({theme:cardById[id]})); } return D.groups.map(g => ({group:g})).concat(D.cards.filter(c => c.type === 'theme' && !D.groups.some(g => g.themes.includes(c.id))).map(t => ({theme:t}))); }
function pickStart(x){ if (x.group){ grp = x.group.id; render(); window.scrollTo({top:0}); } else pickTheme(x.theme); }
function toStart(){ flowSt = {}; hist = []; grp = null; render(); window.scrollTo({top:0}); }
function optsBlock(list, onpick){
  return el('div', {class:'opts'}, list.map((o,i) => el('button', {class:'opt', type:'button', onclick:() => onpick(o)},
    el('span', {class:'key'}, String(i+1)), el('span', {}, el('span', {class:'l'}, o.label), o.hint ? el('span', {class:'s'}, o.hint) : null))));
}

/* ---------- render ---------- */
function renderTrail(){
  const t = $('#trail'); t.replaceChildren(); if (!hist.length && !grp) return;
  t.append(el('button', {type:'button', onclick:toStart}, 'Start'));
  if (grp){ const g = D.groups.find(x => x.id === grp); if (hist.length) t.append(' \u203a ', el('button', {type:'button', onclick:() => { hist = []; render(); window.scrollTo({top:0}); }}, g.title)); else t.append(' \u203a ', el('b', {}, g.title)); }
  for (const c of hist.filter(h => h.crumb)) t.append(' › ', el('b', {}, c.crumb));
}

/* ---------- jump into a case already in progress ---------- */
const themeOfCard = (() => { const m = {}, depth = {};
  for (const t of D.cards.filter(c => c.type === 'theme')){
    const seen = new Map(); const q = [[t.id, 0]];
    while (q.length){ const [x, d] = q.shift(); if (seen.has(x)) continue; seen.set(x, d);
      D.links.filter(l => l.from === x).forEach(l => q.push([l.to, d+1]));
      D.cards.filter(c => c.override && c.override.split(',').some(p => +p.split(':')[1] === x)).forEach(c => q.push([c.id, d+1])); }
    // a card belongs to the theme it is closest to, so a link from one theme into another does not take its cards away
    seen.forEach((d, id) => { if (!(id in m) || d < depth[id]){ m[id] = t.id; depth[id] = d; } });
  }
  m.depth = depth; return m; })();
const plainText = s => (s || '').replace(/\*\*/g, '').toLowerCase();
function stepsOf(tid){
  return D.cards.filter(c => (c.type === 'question' || c.type === 'answer') && themeOfCard[c.id] === tid)
    .sort((a, b) => (themeOfCard.depth[a.id] - themeOfCard.depth[b.id]) || (a.id - b.id));
}
function jumpTo(id){
  const tid = themeOfCard[id], t = cardById[tid], g = D.groups.find(x => x.themes.includes(tid));
  grp = g ? g.id : null;
  hist = [{id:tid, crumb:t.cat ? t.cat[1] : t.title}, {id, crumb:'Jumped in', jumped:true}];
  render(); window.scrollTo({top:0});
}
/* ---- Search: local and instant. Cards, lupas, emails and glossary.
   Synonyms (English and Portuguese), light stemming, prefixes and typo tolerance. No network, no model. */
const SEARCH = (() => {
  const t0 = performance.now();
  const strip = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const fold = s => Array.from(String(s || ''), c => c.normalize('NFD')[0]).join('').toLowerCase();
  const stem = w => {
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /[^s]s$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3); else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
    return w;
  };
  const toks = s => strip(s).replace(/\*\*/g, ' ').split(/[^a-z0-9]+/).filter(t => t.length > 1).map(stem);
  const STOP = new Set(('the a an and or of to in on at for with from by as is are was were be been it its this that these those i my me we our you your they their he she him her '
    + 'very more most than then so but if when while about over into out up down again also just only not no yes does do did has have had can could would should will '
    + 'de da do das dos a o as os e ou em no na nos nas para por com que um uma uns umas muito mais ja se mas quando sobre ao aos um ha foi esta estao tem tinha pelo pela').split(' ').map(w => stem(strip(w))));
  const GROUPS = [
    ['refund', 'reimburs', 'reembolso', 'reembols'], ['package', 'parcel', 'pacote'], ['order', 'encomenda', 'pedido'],
    ['courier', 'carrier', 'transportadora'], ['police', 'policia'], ['report', 'relatorio'], ['customer', 'client', 'cliente'],
    ['return', 'devolucao', 'devolver'], ['address', 'morada', 'endereco'], ['phone', 'telefone', 'telemovel', 'mobile'],
    ['tracking', 'track', 'rastreio', 'rastreamento'], ['delivered', 'deliver', 'entregue', 'entrega'], ['lost', 'perdido', 'perdeu'],
    ['missing', 'falta', 'faltar'], ['damaged', 'damage', 'danificado', 'partido', 'estragado'], ['wrong', 'errado', 'incorreto'],
    ['empty', 'vazio'], ['fraud', 'fraude'], ['customs', 'alfandega', 'aduana'], ['class', 'classe'], ['wait', 'espera', 'esperar', 'aguardar'],
    ['discount', 'desconto'], ['promo', 'promocode', 'codigo', 'cupao', 'voucher'], ['brand', 'marca'],
    ['photo', 'foto', 'fotografia', 'picture', 'imagem'], ['email', 'mail'], ['signature', 'assinatura'], ['hold', 'suspenso'],
    ['price', 'preco'], ['complaint', 'reclamacao'], ['quality', 'qualidade'], ['accessory', 'acessorio'], ['replacement', 'substituicao'],
    ['angry', 'upset', 'frustrated', 'annoyed', 'irritated', 'zangado', 'chateado', 'irritado', 'nervoso', 'furioso'],
    ['stuck', 'held', 'blocked', 'parado', 'preso', 'retido', 'bloqueado'], ['seized', 'confiscated', 'abandoned', 'apreendido', 'confiscado', 'abandonado'],
    ['duties', 'duty', 'taxes', 'tax', 'fees', 'charges', 'impostos', 'taxas', 'direitos'], ['passport', 'passaporte', 'id', 'identification'],
    ['cancel', 'cancellation', 'cancelar', 'cancelamento'], ['shipped', 'sent', 'enviado', 'enviada', 'expedido'], ['pay', 'paid', 'pagar', 'pago', 'pagou'],
    ['back', 'returned', 'devolvido', 'devolvida', 'regressou'], ['weeks', 'week', 'semanas', 'semana'], ['days', 'day', 'dias', 'dia'],
    ['information', 'info', 'informacao', 'novidades', 'update', 'atualizacao'], ['reply', 'answer', 'respond', 'responde', 'respondeu', 'resposta'],
    ['documents', 'document', 'documentos', 'documento', 'papers'], ['abandon', 'abandoned', 'abandonado'], ['carrier', 'courier', 'transportador', 'transportadora', 'ups', 'dhl', 'fedex'],
    ['refuse', 'refused', 'refuses', 'recusa', 'recusou', 'recusar'], ['cost', 'price', 'custa', 'custo', 'preco', 'quanto'],
    ['policy', 'politica'], ['status', 'estado'], ['where', 'onde']
  ].map(g => g.map(w => stem(strip(w))));
  const SYN = new Map();
  for (const g of GROUPS) for (const w of g) { if (!SYN.has(w)) SYN.set(w, new Set()); for (const x of g) if (x !== w) SYN.get(w).add(x); }

  // ---- documents
  const docs = [];
  const cardsOfNote = {}; for (const x of D.card_notes) (cardsOfNote[x.note] = cardsOfNote[x.note] || []).push(x.card);
  const cardsOfTpl = {}; for (const s of D.slots) (cardsOfTpl[s.note] = cardsOfTpl[s.note] || []).push(s.card);
  const depthOf = id => (themeOfCard.depth && themeOfCard.depth[id] != null) ? themeOfCard.depth[id] : 99;
  const firstCard = ids => (ids || []).filter(id => themeOfCard[id]).sort((a, b) => depthOf(a) - depthOf(b) || a - b)[0];
  for (const c of D.cards) if ((c.type === 'question' || c.type === 'answer') && themeOfCard[c.id])
    docs.push({ kind: 'card', label: c.type === 'question' ? 'Question' : 'Step', title: c.title, body: c.text || '', sit: (c.situations || []).join('. '), card: c.id, tw: 4, sw: 3.4, bw: 1.4 });
  for (const n of D.notes) { const cs = cardsOfNote[n.id] || []; const dest = firstCard(cs); if (!dest) continue;
    docs.push({ kind: 'lupa', label: n.type === 'say' ? 'Say' : 'Lupa', title: n.title, body: n.text || '', card: dest, extra: new Set(cs.filter(x => themeOfCard[x])).size - 1, tw: 3, bw: 1 }); }
  // notes of the first card ("Before you start"), shown in every theme: searchable as information, with no card to jump to
  const beforeId = (D.cards.find(c => c.type === 'before') || {}).id;
  for (const n of D.notes) { const cs = cardsOfNote[n.id] || []; if (beforeId != null && cs.includes(beforeId) && !cs.some(x => themeOfCard[x]))
    docs.push({ kind: 'tip', label: 'Before you start', title: n.title, body: n.text || '', card: null, tw: 3, bw: 1 }); }
  for (const t of D.templates) { const dest = firstCard(cardsOfTpl[t.id]); if (!dest) continue;
    docs.push({ kind: 'email', label: 'Email', title: t.title, body: t.text || '', card: dest, tw: 3, bw: .7 }); }
  for (const g of D.glossary) docs.push({ kind: 'glossary', label: 'Term', title: g.term, body: g.meaning || '', card: null, tw: 4, bw: 1 });
  const inv = new Map(), df = new Map();
  docs.forEach((d, i) => {
    d.tt = toks(d.title); d.bt = toks(d.body); d.st = toks(d.sit || '');
    const seen = new Set();
    for (const [arr, f] of [[d.tt, 't'], [d.bt, 'b'], [d.st, 's']]) for (const w of arr) {
      if (!inv.has(w)) inv.set(w, new Map());
      const m = inv.get(w); const e = m.get(i) || (m.set(i, { t: 0, b: 0, s: 0 }), m.get(i)); e[f]++;
      seen.add(w);
    }
    for (const w of seen) df.set(w, (df.get(w) || 0) + 1);
    d.fold = fold(d.body + ' ' + (d.sit || ''));
  });
  const vocab = [...inv.keys()], N = docs.length;
  const idf = w => Math.log(1 + (N - (df.get(w) || 0) + .5) / ((df.get(w) || 0) + .5));
  const lev1 = (a, b) => {
    if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
    let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
    if (la === lb) { if (a.slice(i + 1) === b.slice(i + 1)) return true; return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); }
    return la > lb ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
  };
  const expand = q => {
    const out = new Map(), add = (t, w) => { if (!out.has(t) || out.get(t) < w) out.set(t, w); };
    const cand = [[q, 1]]; for (const s of (SYN.get(q) || [])) cand.push([s, .8]);
    for (const [c, w] of cand) {
      if (inv.has(c)) add(c, w);
      if (c.length >= 3) for (const v of vocab) if (v !== c && v.startsWith(c)) add(v, w * .65);
      if (c.length >= 5) for (const v of vocab) if (v !== c && lev1(v, c)) add(v, w * .5);
    }
    return out;
  };
  const buildMs = performance.now() - t0;

  function query(q, opt) {
    opt = opt || {}; let qt = toks(q); if (!qt.length) return [];
    const useful = qt.filter(w => !STOP.has(w)); if (useful.length) qt = useful;   // stop words do not have to match
    const need = qt.length <= 2 ? qt.length : Math.ceil(qt.length * .5);
    const acc = new Map(), allHits = new Set();
    qt.forEach((tk, qi) => {
      const ex = expand(tk);
      for (const [v, w] of ex) { allHits.add(v);
        const idfv = idf(v);
        for (const [di, e] of inv.get(v)) {
          const d = docs[di]; const fs = (e.t ? d.tw : 0) + (e.s ? (d.sw || 0) : 0) + (e.b ? d.bw * Math.min(1 + Math.log(e.b), 2) : 0);
          const a = acc.get(di) || (acc.set(di, { per: new Array(qt.length).fill(0), hit: v }), acc.get(di));
          const s = idfv * w * fs; if (s > a.per[qi]) a.per[qi] = s;
        }
      }
    });
    const phrase = strip(q).replace(/\s+/g, ' ').trim();
    const out = [];
    for (const [di, a] of acc) {
      const hits = a.per.filter(x => x > 0).length; if (hits < need) continue;
      const d = docs[di];
      if (opt.theme && d.kind !== 'glossary' && themeOfCard[d.card] !== opt.theme) continue;
      if (opt.theme && (d.kind === 'glossary' || d.kind === 'tip')) continue;
      let s = a.per.reduce((x, y) => x + y, 0) * (.4 + .6 * Math.pow(hits / qt.length, 2));
      if (phrase.length > 3 && (strip(d.title).includes(phrase) || d.fold.includes(phrase))) s += 3 + (strip(d.title).includes(phrase) ? 3 : 0);
      if (d.kind === 'glossary' && strip(d.title) === phrase) s += 12;          // an exact term (DS, POD...) comes first
      if (opt.prefer && d.card != null && themeOfCard[d.card] === opt.prefer) s *= 1.3;   // a little preference for the open theme
      out.push({ d, s });
    }
    out.sort((x, y) => y.s - x.s);
    const per = {}, res = [];
    for (const { d, s } of out) {
      per[d.kind] = (per[d.kind] || 0) + 1; if (per[d.kind] > 6) continue;
      const card = d.card != null ? cardById[d.card] : null;
      const sub = (d.kind === 'glossary' || d.kind === 'tip') ? '' : d.kind === 'card' ? (cardById[themeOfCard[d.card]] || {}).title : 'in “' + card.title + '”' + (d.extra > 0 ? ' +' + d.extra : '');
      res.push({ kind: d.kind, label: d.label, title: d.title, sub, cardId: d.card, body: d.body, score: s });
      if (res.length >= (opt.limit || 10)) break;
    }
    const hitSet = new Set(allHits);
    return Object.assign(res, { hits: hitSet });
  }
  return { query, buildMs, size: docs.length, stem, strip, fold };
})();

function highlight(text, hits, max) {
  const f = SEARCH.fold(text), re = /[a-z0-9]+/g; let m; const ranges = [];
  while ((m = re.exec(f))) { if (hits.has(SEARCH.stem(m[0]))) ranges.push([m.index, m.index + m[0].length]); }
  let start = 0, end = text.length;
  if (max && text.length > max) { start = ranges.length ? Math.max(0, ranges[0][0] - 36) : 0; end = Math.min(text.length, start + max); }
  const nodes = []; let pos = start;
  if (start > 0) nodes.push('…');
  for (const [a, b] of ranges) { if (b <= start || a >= end) continue; const aa = Math.max(a, start), bb = Math.min(b, end);
    if (aa > pos) nodes.push(text.slice(pos, aa)); nodes.push(el('mark', {}, text.slice(aa, bb))); pos = bb; }
  if (pos < end) nodes.push(text.slice(pos, end));
  if (end < text.length) nodes.push('…');
  return nodes;
}
function resultNodes(list, onPick) {
  return list.map(r => {
    const title = el('span', {class:'jb-t'}, el('span', {class:'jb-k'}, r.label), ...highlight(r.title, list.hits));
    const flat = r.body.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    if (r.kind === 'glossary') return el('div', {class:'jb-g'}, title, el('span', {class:'jb-s'}, flat.slice(0, 200)));
    if (r.kind === 'tip') return el('div', {class:'jb-g'}, title, el('span', {class:'jb-s'}, ...highlight(flat, list.hits, 260)));
    const snippet = r.kind === 'card' && !/\S/.test(flat) ? null : el('span', {class:'jb-s'}, ...highlight(flat, list.hits, 130));
    return el('button', {class:'jb-r', type:'button', onclick:() => onPick(r)}, title, el('span', {class:'jb-m'}, r.sub), snippet);
  });
}
function jumpBox(tid){
  const wrap = el('div', {class:'jb'});
  const inp = el('input', {type:'search', placeholder: tid ? 'Search this theme (e.g. police report, DS, refund)' : 'Case already in progress? Search a step (e.g. police report, On Hold, PS reply)', 'aria-label':'Search a step'});
  const res = el('div', {class:'jb-res' + (tid ? ' scroll' : '')});
  const draw = () => {
    const q = inp.value.trim();
    if (!q){ res.replaceChildren(...(tid ? stepsOf(tid).map(c => el('button', {class:'jb-r', type:'button', onclick:() => jumpTo(c.id)}, el('span', {class:'jb-t'}, c.title), el('span', {class:'jb-m'}, c.type === 'question' ? 'question' : 'step'))) : [])); return; }
    const list = SEARCH.query(q, {theme: tid, limit: 8});
    res.replaceChildren(...(list.length ? resultNodes(list, r => jumpTo(r.cardId)) : [el('p', {class:'jb-none'}, 'Nothing found. Try another word, or fewer words.')]));
  };
  inp.addEventListener('input', draw);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter'){ const f = res.querySelector('.jb-r'); if (f) f.click(); } });
  wrap.append(inp, res); draw(); return wrap;
}
/* ---- Search overlay: the Search button in the header, or the / key, on any screen */
(function(){
  const sov = $('#sov'), sin = $('#sin'), sres = $('#sres'); let sel = -1, last = null;
  const btns = () => [...sres.querySelectorAll('.jb-r')];
  const mark = i => { const b = btns(); sel = b.length ? (i + b.length) % b.length : -1; b.forEach((x, k) => x.classList.toggle('on', k === sel)); if (b[sel]) b[sel].scrollIntoView({block:'nearest'}); };
  const draw = () => {
    const q = sin.value.trim();
    if (!q){ sres.replaceChildren(el('p', {class:'jb-none'}, 'Type a word: police report, on hold, refund, DS. Portuguese works too.')); sel = -1; return; }
    const list = SEARCH.query(q, {limit: 10, prefer: hist.length ? themeOfCard[hist[hist.length - 1].id] : null});
    sres.replaceChildren(...(list.length ? resultNodes(list, pick) : [el('p', {class:'jb-none'}, 'Nothing found. Try another word, or fewer words.')]));
    mark(0);
  };
  const open = () => { last = document.activeElement; sov.hidden = false; sin.value = ''; draw(); sin.focus(); };
  const close = () => { sov.hidden = true; if (last && last.focus){ try { last.focus(); } catch(e){} } };
  function pick(r){ close(); welcomed = true; jumpTo(r.cardId); }
  $('#srch').addEventListener('click', () => sov.hidden ? open() : close());
  sov.addEventListener('click', e => { if (e.target === sov) close(); });
  sin.addEventListener('input', draw);
  sin.addEventListener('keydown', e => {
    if (e.key === 'Escape'){ e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown'){ e.preventDefault(); mark(sel + 1); }
    else if (e.key === 'ArrowUp'){ e.preventDefault(); mark(sel - 1); }
    else if (e.key === 'Enter'){ e.preventDefault(); const b = btns(); if (b[sel]) b[sel].click(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    e.preventDefault(); open();
  });
})();

function renderStart(){
  const b = D.cards.find(c => c.type === 'before'), a = parseAnswer(b.text);
  const stepNotes = n => D.card_notes.filter(x => x.card === b.id && x.step === n).map(x => noteById[x.note]).filter(Boolean);
  const steps = el('ol', {class:'steps'}, a.steps.map((s,i) => { const L = el('li', {}, el('div', {class:'st'}, G(s))); for (const n of stepNotes(i+1)) if (n.type === 'say') L.append(sayBlock(n)); const hw = stepNotes(i+1).filter(n => n.type !== 'say'); if (hw.length){ const lp = lupas(hw); L.append(el('div', {class:'row'}, ...lp.chips), ...lp.panels); } return L; }));
  const special = D.card_notes.filter(x => x.card === b.id && !x.step).map(x => noteById[x.note]).filter(Boolean);
  const themes = startList();
  const before = el('details', {class:'before'},
    el('summary', {}, el('b', {}, b.title), el('span', {}, a.steps.length + ' steps \u25be')),
    el('div', {class:'bin'}, steps,
      special.length ? el('details', {class:'more'}, el('summary', {}, 'Special cases (' + special.length + ')'), el('div', {class:'in'}, special.map(n => el('div', {class:'n'}, el('b', {}, n.title), ...noteBlocks(n))))) : null));
  const g = grp ? D.groups.find(x => x.id === grp) : null;
  const items = themes.map(x => x.group ? {label:x.group.title, hint:x.group.text, x} : {label:x.theme.title, hint:g ? x.theme.text : (x.theme.cat ? x.theme.cat[0] + ' \u203a ' + x.theme.cat[1] : ''), x});
  view.replaceChildren(...[
    g ? null : before,
    g ? el('h2', {class:'q'}, g.title) : el('h2', {class:'q', style:'margin-top:22px'}, 'What is the customer asking about?'),
    g ? el('p', {class:'hint'}, g.text + ' ' + g.rule) : null,
    g ? el('h3', {class:'sub'}, 'What did the customer say?') : null,
    g ? null : jumpBox(),
    optsBlock(items, o => pickStart(o.x)),
    el('p', {class:'kbd', style:'margin-top:10px'}, (items.length > 1 ? 'Keys 1\u2013' + items.length + ' pick an option. ' : 'Key 1 picks it. ') + (g ? 'Esc goes back.' : 'More situations will appear here as they are written.'))].filter(Boolean));
}
let bysOpen = false;
function preBox(th){
  const st = hist[0].pre || (hist[0].pre = new Set());
  const box = el('div', {class:'bys'});
  const items = th.pre.filter(p => !(p.if && !st.has(p.if)) && !(p.unless && st.has(p.unless)));
  const acts = items.filter(p => p.kind !== 'note'), notes = items.filter(p => p.kind === 'note');
  if (acts.length){
    const row = el('div', {class:'bys-flags'}), exp = el('div', {class:'bys-exp'});
    for (const p of acts){
      const on = p.kind === 'flag' && st.has(p.sets);
      const ic = el('span', {class: p.kind === 'flag' ? 'tick' : 'arr', 'aria-hidden':'true'});
      const b = el('button', {class:'prebtn pill', type:'button', 'aria-pressed':String(on), title:p.hint}, ic, el('span', {}, p.kind === 'flag' ? p.label : p.hint));
      if (p.kind === 'flag'){
        b.addEventListener('click', () => {
          if (st.has(p.sets)) st.delete(p.sets); else st.add(p.sets);
          for (const q of th.pre){ if (q.kind === 'flag' && ((q.if && !st.has(q.if)) || (q.unless && st.has(q.unless)))) st.delete(q.sets); }
          box.replaceWith(preBox(th));
        });
        if (on) exp.append(el('p', {}, el('b', {}, p.label + ': '), p.hint));
      } else b.addEventListener('click', () => pickTheme(cardById[p.to]));
      row.append(b);
    }
    box.append(row); if (exp.children.length) box.append(exp);
  }
  if (notes.length){
    const list = el('div', {class:'bys-notes'});
    for (const p of notes){
      const d = el('div', {class:'bys-d', hidden:true}, p.hint);
      const n = el('button', {class:'bys-n', type:'button', 'aria-expanded':'false'}, el('span', {class:'inf', 'aria-hidden':'true'}), el('b', {}, p.label), el('span', {class:'chev', 'aria-hidden':'true'}, '▾'));
      n.addEventListener('click', () => {
        const open = d.hidden;
        list.querySelectorAll('.bys-d').forEach(x => x.hidden = true);
        list.querySelectorAll('.bys-n').forEach(x => x.setAttribute('aria-expanded', 'false'));
        d.hidden = !open; n.setAttribute('aria-expanded', String(open));
      });
      list.append(el('div', {class:'prenote'}, n, d));
    }
    const more = el('details', {class:'bys-more'}, el('summary', {}, 'Before you start (' + notes.length + ')'), list);
    if (bysOpen) more.open = true;
    more.addEventListener('toggle', () => { bysOpen = more.open; });
    box.append(more);
  }
  return box;
}
const IS_EXT = location.protocol === 'chrome-extension:';
let welcomed = /[?&#]skip/.test(location.href) || (IS_EXT && (() => { try { return localStorage.getItem('apoloSeen') === '1'; } catch(e){ return false; } })());
let test = null, lastRun = null, tiv = null;
const LOGK = 'apoloTestLog';
function readLog(){ try { return JSON.parse(localStorage.getItem(LOGK) || '[]'); } catch(e){ return []; } }
function writeLog(a){ try { localStorage.setItem(LOGK, JSON.stringify(a)); return true; } catch(e){ return false; } }
function fmt(s){ return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); }
function drawBar(){
  const bar = $('#tbar');
  if (!test){ bar.hidden = true; bar.replaceChildren(); clearInterval(tiv); return; }
  bar.hidden = false;
  const sec = Math.round((Date.now() - test.t0)/1000);
  let b = bar.querySelector('b');
  if (!b){ bar.replaceChildren(el('span', {}, 'TEST \u00b7 ' + test.label), el('b', {}, fmt(sec)), el('button', {type:'button', onclick:() => { test = null; drawBar(); }}, 'Cancel test')); }
  else b.textContent = fmt(sec);
}
function startTest(label){
  test = {label:label || 'Untitled case', t0:Date.now()}; lastRun = null; welcomed = true; hist = []; grp = null;
  clearInterval(tiv); $('#tbar').replaceChildren(); drawBar(); tiv = setInterval(drawBar, 500);
  render(); window.scrollTo({top:0});
}
function finishTest(card){
  const secs = Math.round((Date.now() - test.t0)/1000);
  const run = {at:new Date().toISOString().slice(0,16).replace('T',' '), label:test.label, secs, steps:hist.length, theme:cardById[hist[0].id].title, answer:card.title};
  const log = readLog(); log.push(run); run.saved = writeLog(log);
  test = null; drawBar(); lastRun = run; return run;
}
function renderLog(){
  $('#trail').replaceChildren();
  const log = readLog(), v = $('#view');
  const csv = ['date,case,seconds,questions,theme,answer'].concat(log.map(r => [r.at, r.label, r.secs, r.steps, r.theme, r.answer].map(x => '"' + String(x).replace(/"/g, '""') + '"').join(','))).join('\n');
  const avg = log.length ? Math.round(log.reduce((s,r) => s + r.secs, 0)/log.length) : 0;
  const cp = el('button', {class:'btn', type:'button'}, 'Copy as CSV'); cp.onclick = () => copyText(csv, cp);
  const clr = el('button', {class:'btn', type:'button'}, 'Clear log'); clr.onclick = () => { if (clr.dataset.sure){ writeLog([]); renderLog(); } else { clr.dataset.sure = 1; clr.textContent = 'Click again to clear'; } };
  v.replaceChildren(
    el('h2', {class:'q'}, 'Test log'),
    el('p', {class:'hint'}, log.length ? log.length + ' runs \u00b7 average ' + fmt(avg) + '. Compare with the time the same case takes in the current KB.' : 'No runs yet. Start a timed test from the first screen.'),
    log.length ? el('div', {class:'tscroll'}, el('table', {class:'tlog'}, el('thead', {}, el('tr', {}, ...['Date','Case','Time','Questions','Theme','Answer reached'].map(t => el('th', {}, t)))), el('tbody', {}, ...log.map(r => el('tr', {}, el('td', {class:'n'}, r.at), el('td', {}, r.label), el('td', {class:'n'}, fmt(r.secs)), el('td', {class:'n'}, String(r.steps - 1)), el('td', {}, r.theme), el('td', {}, r.answer)))))) : null,
    el('p', {class:'kbd'}, 'The log is saved in this browser only.'),
    el('div', {class:'go', style:'display:flex;gap:10px;flex-wrap:wrap;margin-top:12px'}, log.length ? cp : null, log.length ? clr : null, el('button', {class:'btn', type:'button', onclick:() => { welcomed = false; render(); }}, 'Back')));
}
function renderWelcome(){
  $('#trail').replaceChildren();
  const themes = D.cards.filter(c => c.type === 'theme');
  const row = (k, l, s) => el('div', {class:'opt'}, el('span', {class:'key'}, k), el('span', {}, el('span', {class:'l'}, l), el('span', {class:'s'}, s)));
  $('#view').replaceChildren(el('div', {class:'welcome'},
    el('div', {class:'kick'}, 'Customer Service'),
    el('h2', {class:'q'}, 'Apolo'),
    el('p', {class:'hint'}, 'Your godly CS guide. It turns the KBs into one question at a time, so you reach the right action without reading the whole article.'),
    el('h3', {}, 'The problem'),
    el('p', {class:'wp'}, 'On a call you have around 8 minutes to understand the customer, find the right KB and answer. The KBs are written as policy documents, so finding the answer is often the slowest part.'),
    el('h3', {}, 'The idea'),
    el('p', {class:'wp'}, 'Start from what the customer says and what you see in the system. A few quick questions lead to one answer card. Every card comes from a rewritten KB.'),
    el('h3', {}, 'How to use it'),
    el('div', {class:'wpair'},
      el('div', {class:'wc'}, el('small', {}, 'White card'), el('b', {}, 'A question'), el('p', {}, 'Pick the option that matches the case.')),
      el('div', {class:'wc a'}, el('small', {}, 'Black card'), el('b', {}, 'The answer'), el('p', {}, 'What to do, what to say and the email to send.'))),
    el('p', {class:'wp', style:'margin-top:12px'}, 'Case already under way? Search or use "Jump to a step" on the next screen and skip the early steps.'),
    el('h3', {}, 'How to test it'),
    el('p', {class:'wp'}, 'Run it as if you were on a call. The timer stops when you reach an answer, and every run is saved in the test log, so we can compare it with the current KB.'),
    (() => { const inp = el('input', {type:'text', id:'tlabel', placeholder:LABEL.testPlaceholder, 'aria-label':'Case to test'}); const go = () => startTest(inp.value.trim()); inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); return el('div', {class:'tform'}, inp, el('button', {class:'btn', type:'button', onclick:go}, 'Start timed test'), el('button', {class:'btn', type:'button', onclick:renderLog}, 'Test log (' + readLog().length + ')')); })(),
    el('h3', {}, 'Card rules'),
    el('div', {class:'opts'},
      row('1', 'Decisions happen in the questions', 'So each answer card only shows what applies to this case.'),
      row('2', 'It follows the KB', 'The conditions are not shortened. What does not come from a KB is marked as practice.'),
      row('3', 'Doubts stay visible', el('span', {}, 'What is not confirmed yet shows as ', el('span', {class:'tbcx'}, 'Still to confirm'), '.'))),
    el('h3', {}, 'What it covers today'),
    el('p', {class:'meta', style:'margin:0'}, themes.map(t => t.title).join(' \u00b7 ') + '. All under one situation: something went wrong with an order that was paid.'),
    el('div', {class:'go'},
      el('button', {class:'next', type:'button', onclick:() => { welcomed = true; try { localStorage.setItem('apoloSeen', '1'); } catch(e){} render(); window.scrollTo({top:0}); }}, 'Start'),
      el('span', {}, 'Click Apolo, top left, to see this again.'))));
}
function render(){
  drawSess();
  if (!welcomed){ renderWelcome(); return; }
  seen = new Set(); openLupa = null; renderTrail();
  const card = current();
  if (!card){ renderStart(); return; }
  const out = optionsFor(card), nodes = [];
  const first = hist.length === 2 && cardById[hist[0].id].type === 'theme';
  const th = first ? cardById[hist[0].id] : null;
  if (th && th.cat) nodes.push(el('div', {class:'cat'}, el('span', {}, 'Categorise the case'), el('b', {}, th.cat[0] + ' › ' + th.cat[1])));
  const jumped = hist.length === 2 && hist[1].jumped;
  if (th && th.pre) nodes.push(preBox(th));
  if (th && !jumped) nodes.push(el('details', {class:'jb-d'}, el('summary', {}, 'Case already in progress? Jump to a step'), jumpBox(th.id)));
  if (jumped) nodes.push(el('div', {class:'jchip'}, el('b', {}, 'Started mid-case'), el('button', {class:'flt', type:'button', onclick:() => pickTheme(th)}, 'Start from the beginning')));
  if (card.type === 'question'){
    nodes.push(el('h2', {class:'q'}, card.title),
      el('p', {class:'hint'}, /^Where to look:/.test(card.text) ? el('b', {}, 'Where to look: ') : null, G(card.text.replace(/^Where to look:\s*/, ''))),
      ...D.card_notes.filter(x => x.card === card.id && !x.step).map(x => noteById[x.note]).filter(n => n && n.type === 'say').map(n => el('div', {class:'n'}, /^What to say/.test(n.title) ? null : el('b', {}, n.title), sayBlock(n))),
      ...[...new Set(D.slots.filter(s => s.card === card.id && !s.step && s.note && tplById[s.note]).map(s => s.note))].map(id => el('details', {class:'more'}, el('summary', {}, 'Email: ' + D.slots.find(s => s.card === card.id && s.note === id).situation), el('div', {class:'in'}, sayBlock(tplById[id])))),
      optsBlock(out, pickLink), ...plainNotes(card));
  } else {
    const a = parseAnswer(card.text);
    if (test && hist.length > 1) finishTest(card);
    if (lastRun && lastRun.answer === card.title) nodes.push(el('div', {class:'tdone'}, el('b', {}, fmt(lastRun.secs)), ' \u00b7 ' + (lastRun.steps - 1) + ' questions \u00b7 ' + (lastRun.saved ? 'saved in the test log' : 'could not be saved in this browser'), ' ', el('button', {class:'btn', type:'button', onclick:renderLog}, 'See the log')));
    const flow = a.steps.length >= 1 && isFlow(card);
    let nx = null;
    if (!flow && out.length === 1){ const l = out[0]; nx = el('div', {class:'nx'}, el('button', {class:'next', type:'button', onclick:() => pickLink(l)}, l.label.replace(/^Next:\s*/, '') + ' →'), l.hint ? el('span', {class:'nh'}, l.hint) : null); }
    else if (!flow && !out.length) nx = el('div', {class:'nx'}, el('button', {class:'next', type:'button', onclick:toStart}, 'Another case ↺'));
    nodes.push(el('div', {class:'head'}, el('h2', {class:'q'}, card.title), nx),
      card.cat && !first ? el('p', {class:'meta'}, card.cat[0] + ' › ' + card.cat[1] + (a.dest ? ' · Goes to: ' + a.dest : '')) : (a.dest ? el('p', {class:'meta'}, 'Goes to: ' + a.dest) : null),
      flow ? flowSteps(card, a) : stepsList(card, a),
      a.steps.length >= 1 ? el('p', {class:'meta', style:'margin:8px 0 0'}, el('button', {class:'flt', type:'button', onclick:() => { flowOn[card.id] = !flow; render(); }}, flow ? 'Show all steps at once' : 'Show the step-by-step view')) : null);
    const refBits = [];
    if (a.why) refBits.push(el('details', {class:'more'}, el('summary', {}, 'Why'), el('div', {class:'in'}, G(a.why))));
    if (a.stuck) refBits.push(el('p', {class:'stuck'}, el('b', {}, 'If it stays stuck: '), G(a.stuck)));
    refBits.push(...plainNotes(card));
    nodes.push(closingBlock());
    if (flow && refBits.length) nodes.push(el('details', {class:'refd'}, el('summary', {}, 'Reference'), ...refBits)); else nodes.push(...refBits);
    if (out.length > 1) nodes.push(optsBlock(out, pickLink));
    const srcs = new Map(); for (const x of D.card_notes.filter(x => x.card === card.id)){ const n = noteById[x.note]; if (n && n.src) srcs.set(n.src[0], n.src); }
    if (srcs.size) nodes.push(el('p', {class:'src'}, el('b', {}, 'Source: '), [...srcs.values()].map(s => 'KB ' + s[0] + ' ' + s[1] + ' (v' + s[2] + ')').join(' \u00b7 ')));
  }
  const fbHolder = el('div', {});
  nodes.push(el('div', {class:'nav'}, el('button', {class:'btn', type:'button', onclick:back}, 'Back'), el('button', {class:'flt', type:'button', onclick:() => { fbHolder.firstChild ? fbHolder.replaceChildren() : fbHolder.append(feedbackBox()); }}, 'Report a problem'),
    el('span', {class:'kbd'}, (out.length > 1 ? 'Keys 1–' + out.length + ' pick an option' : out.length ? 'Key 1 continues' : '') + (out.length ? ' · ' : '') + 'Esc goes back')));
  nodes.push(fbHolder);
  view.replaceChildren(...nodes.filter(Boolean));
}
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!welcomed) return;
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'Escape'){ back(); return; }
  if (/^[1-9]$/.test(e.key)){
    const card = current(), i = +e.key - 1;
    if (!card){ const th = startList(); if (th[i]) pickStart(th[i]); }
    else { const out = optionsFor(card); if (out[i]) pickLink(out[i]); }
  }
});
(function(){
  const b = $('#dens'); let on = IS_EXT;
  try { const v = localStorage.getItem('apoloCompact'); if (v !== null) on = v === '1'; } catch(e){}
  const apply = () => { document.documentElement.classList.toggle('compact', on); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Roomy' : 'Compact'; };
  b.onclick = () => { on = !on; try { localStorage.setItem('apoloCompact', on ? '1' : '0'); } catch(e){} apply(); };
  apply();
})();
/* ---------- channel (voice/email or chat) and three chat sessions ---------- */
let channel = 'voice';
try { if (localStorage.getItem('apoloChannel') === 'chat') channel = 'chat'; } catch(e){}
const SN = 3, sess = Array.from({length:SN}, () => ({hist:[], grp:null, flowSt:{}, flowOn:{}, note:'', t0:null}));
let curS = 0, sessTick = null;
const sessBox = $('#sess'), tabsEl = el('div', {class:'stabs'}), noteTa = el('textarea', {class:'snote', rows:'3', placeholder:'Notes for this chat. Kept only while this page is open. No customer data, please.', 'aria-label':'Notes for this chat'});
noteTa.addEventListener('input', () => { sess[curS].note = noteTa.value; });
sessBox.append(tabsEl, el('details', {class:'snd'}, el('summary', {}, 'Notes for this chat'), noteTa));
const quick = D.notes.filter(n => n.scope === 'global' && n.type === 'say' && n.moment && n.moment !== 'internal');
if (quick.length){
  const QG = {hold:'Hold', back:'Back', noreply:'No reply', insist:'Insists', close:'Close'};
  const groups = Object.keys(QG).filter(k => quick.some(n => n.moment === k)).concat([...new Set(quick.map(n => n.moment))].filter(k => !QG[k]));
  let qsel = groups[0];
  const chips = el('div', {class:'qchips'}), qb = el('div', {class:'qbody'}), qd = el('details', {class:'snd'}, el('summary', {}, 'Quick replies for any chat'), chips, qb);
  const qdraw = () => {
    chips.replaceChildren(...groups.map(g => el('button', {class:'qchip', type:'button', 'aria-pressed':String(g === qsel), onclick:() => { qsel = g; qdraw(); }}, QG[g] || g)));
    qb.replaceChildren(...quick.filter(n => n.moment === qsel).map(n => el('div', {class:'n'}, el('span', {class:'qcap'}, n.title.replace(/^What to say:\s*/, '')), sayBlock(n))));
  };
  qd.addEventListener('toggle', () => { if (qd.open) qdraw(); });
  sessBox.append(qd);
}
function sessLabel(i){
  const s = i === curS ? {hist, grp} : sess[i];
  const th = s.hist.length ? cardById[s.hist[0].id] : null;
  const w = sess[i].t0 ? ' · ' + fmt(Math.round((Date.now() - sess[i].t0)/1000)) : '';
  return 'Chat ' + (i+1) + (th ? ' · ' + th.title : '') + w;
}
function drawSess(){
  const on = channel === 'chat' && welcomed;
  sessBox.hidden = !on; clearInterval(sessTick);
  if (!on) return;
  const s = sess[curS];
  if (hist.length && !s.t0) s.t0 = Date.now();
  if (!hist.length && !grp) s.t0 = null;
  tabsEl.replaceChildren(...sess.map((_, i) => el('button', {class:'stab', type:'button', 'aria-pressed':String(i === curS), onclick:() => switchS(i)}, sessLabel(i))));
  sessTick = setInterval(() => { [...tabsEl.children].forEach((b, i) => { b.textContent = sessLabel(i); }); }, 1000);
}
/* In chat mode every answer card ends with the closing lines that apply to any chat (anything else, the survey). */
function closingBlock(){
  if (channel !== 'chat') return null;
  const cl = D.notes.filter(n => n.scope === 'global' && n.type === 'say' && n.moment === 'close');
  if (!cl.length) return null;
  return el('details', {class:'more closing'}, el('summary', {}, 'Closing the chat'), el('div', {class:'in'}, cl.map(n => el('div', {class:'n'}, el('span', {class:'qcap'}, n.title.replace(/^What to say:\s*/, '')), sayBlock(n)))));
}
function switchS(i){
  if (i === curS) return;
  const s = sess[curS]; s.hist = hist; s.grp = grp; s.flowSt = flowSt; s.flowOn = flowOn;
  curS = i; const n = sess[i]; hist = n.hist; grp = n.grp; flowSt = n.flowSt; flowOn = n.flowOn; noteTa.value = n.note;
  render(); window.scrollTo({top:0});
}
(function(){
  const b = $('#chan');
  const apply = () => { b.setAttribute('aria-pressed', String(channel === 'chat')); b.textContent = channel === 'chat' ? 'Chat on' : 'Chat'; };
  b.onclick = () => { channel = channel === 'chat' ? 'voice' : 'chat'; try { localStorage.setItem('apoloChannel', channel); } catch(e){} apply(); render(); };
  apply();
})();
$('#logo').onclick = () => { welcomed = false; hist = []; grp = null; render(); window.scrollTo({top:0}); };
render();

(function(){
  const sw = document.getElementById('scr');
  try { if (localStorage.getItem('scriptsOpen') === '1'){ document.body.classList.add('scripts-open'); sw.setAttribute('aria-pressed','true'); } } catch(e){}
  sw.addEventListener('click', () => {
    const on = document.body.classList.toggle('scripts-open'); sw.setAttribute('aria-pressed', String(on));
    try { localStorage.setItem('scriptsOpen', on ? '1' : '0'); } catch(e){}
  });
})();

(function(){ const m = document.getElementById('meta'); if (m && D.meta) m.textContent = D.meta.release + ' \u00b7 ' + D.meta.built; })();
