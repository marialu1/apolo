// Checks for the demo data: the same idea as the pilot's "no source, no card" rule.
const D = require('./apolo-data.js');
const cards = D.cards, ids = Object.keys(cards);
let fail = 0;
function check(name, ok, detail) { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !detail ? '' : '  ' + detail)); }

check('the start card exists', !!cards[D.start]);

const broken = [];
ids.forEach(id => { (cards[id].options || []).forEach(o => { if (!cards[o.to]) broken.push(id + ' -> ' + o.to); }); });
check('every option points to a card that exists', broken.length === 0, broken.join(', '));

const seen = new Set(); (function walk(id) { if (seen.has(id) || !cards[id]) return; seen.add(id); (cards[id].options || []).forEach(o => walk(o.to)); })(D.start);
const orphans = ids.filter(id => !seen.has(id));
check('no card is unreachable from the start', orphans.length === 0, orphans.join(', '));

const answers = ids.filter(id => cards[id].kind === 'answer');
const incomplete = answers.filter(id => { const c = cards[id]; return !(c.title && c.goes && c.steps && c.steps.length && c.message); });
check('every answer has an action, an owner, steps and wording', incomplete.length === 0, incomplete.join(', '));

const noSource = answers.filter(id => !cards[id].source && !cards[id].toConfirm);
check('no source, no card: every answer has a source or says "to confirm"', noSource.length === 0, noSource.join(', '));

const sourced = answers.filter(id => cards[id].source && !(cards[id].source.article && cards[id].source.version));
check('every source names the article and its version', sourced.length === 0, sourced.join(', '));

const dead = ids.filter(id => cards[id].kind === 'question' && !(cards[id].options && cards[id].options.length));
check('every question has options', dead.length === 0, dead.join(', '));

console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
