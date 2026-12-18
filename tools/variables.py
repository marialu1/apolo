#!/usr/bin/env python3
"""Rules written once: <<name>> tags in texts, values in D["meta"]["vars"].

A rule that appears in many places (a list of brands, an amount, a deadline) lives in ONE line of the data.
Texts only carry the tag. The build replaces every tag, so a change is made once and reaches every card,
note and template (and the extension).

  "vars": {"brands": ["A", "B", "C"], "limit": "50 USD"}

  <<brands>>        -> A, B and C        (a list is joined in plain English: "A", "A and B", "A, B and C")
  <<brands:comma>>  -> A, B, C           (the short form, for labels)
  <<limit>>         -> 50 USD            (a plain value)
"""
import re

TAG = re.compile(r'<<([a-z][a-z0-9_]*)(?::(comma))?>>')

def join_and(items):
    items = [str(i) for i in items]
    return items[0] if len(items) == 1 else ', '.join(items[:-1]) + ' and ' + items[-1] if items else ''

def render_value(value, form):
    if isinstance(value, list):
        return ', '.join(map(str, value)) if form == 'comma' else join_and(value)
    return str(value)

def expand(text, variables, missing=None):
    def sub(m):
        name, form = m.group(1), m.group(2)
        if name not in variables:
            if missing is not None: missing.add(name)
            return m.group(0)
        return render_value(variables[name], form)
    return TAG.sub(sub, text) if isinstance(text, str) else text

def walk(D):
    """Yield (container, key) for every text that may carry a tag, at any depth (cards, notes, templates, links,
    glossary, the mini-flows inside notes, the checklist flags). The rules themselves (meta) are not texts."""
    def rec(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if isinstance(v, str): yield o, k
                else: yield from rec(v)
        elif isinstance(o, list):
            for i, v in enumerate(o):
                if isinstance(v, str): yield o, i
                else: yield from rec(v)
    for key, value in D.items():
        if key not in ('meta', 'card_notes', 'slots', 'groups'): yield from rec(value)

def resolve(D):
    """Return the data with every tag replaced. The input is not changed."""
    import copy
    R = copy.deepcopy(D)
    variables = (R.get('meta') or {}).get('vars') or {}
    for item, k in walk(R):
        item[k] = expand(item[k], variables)
    return R

def problems(D):
    """(errors, warnings) about tags: unknown names, unused rules, lists copied by hand."""
    err, warn = [], []
    variables = (D.get('meta') or {}).get('vars') or {}
    used, copied = set(), []
    for item, k in walk(D):
        text = item[k]
        for m in TAG.finditer(text): used.add(m.group(1))
        miss = set(); expand(text, variables, miss)
        for name in sorted(miss): err.append(f'unknown rule <<{name}>> in "{text[:40]}"')
        stripped = TAG.sub('', text)
        for name, value in variables.items():
            if isinstance(value, list):
                for a, b in zip(value, value[1:]):
                    if re.search(re.escape(a) + r',\s*' + re.escape(b) + r'|' + re.escape(a) + r'\s+and\s+' + re.escape(b), stripped):
                        copied.append((name, text[:50]))
    for name, text in copied: err.append(f'list "{name}" is written by hand in "{text}": use <<{name}>>')
    for name in variables:
        if name not in used: warn.append(f'rule "{name}" is never used')
    return err, warn
