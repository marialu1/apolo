#!/usr/bin/env python3
"""Check customer-facing lines against a Voice Book (a JSON file).

usage:
  python3 tools/voice_lint.py BOOK.json --data guide.json          # every customer-facing "What to say" note (add --templates for the official email templates too)
  python3 tools/voice_lint.py BOOK.json --text "Unfortunately we can't." [--chat]
  python3 tools/voice_lint.py BOOK.json --text "..." --fix          # mechanical suggestions, and the chat split

What it can do, honestly: it finds banned and discouraged wording, emojis, missing acknowledgement in the first
sentence, a refusal with no alternative, numbers written by hand instead of a rule tag, and messages that are too long.
It can apply plain word swaps and split a text into chat messages. It does NOT understand meaning: it cannot
paraphrase, judge warmth or decide whether a sentence is true. A person (or an approved AI) still does that.

Exit code 1 if there is at least one error. Warnings never fail the run.
The Voice Book of a company holds that company's wording, so it stays private. A neutral example is data/voice-demo.json.
"""
import json, re, sys

import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chat import words, sentences, body, to_chat
from variables import resolve

EMOJI = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50\u2B55\u2705\u274C\u2728]')

def load_book(path):
    return json.load(open(path, encoding='utf-8'))

def _hit(rule, severity, message, excerpt=''):
    return {'severity': severity, 'rule': rule, 'message': message, 'excerpt': excerpt[:90]}

def lint_text(text, book, kind='email', moment=None):
    """kind: 'email' (a block or a template) or 'chat' (one message per line).
    moment: what the line is for. A line that is meant to FOLLOW an acknowledgement (a boundary, an ask, a close)
    is not expected to open with one (the Voice Book lists these in "no_ack_moments")."""
    out, lim = [], book.get('limits', {})
    for group, sev in (('banned', 'error'), ('avoid', 'warn'), ('never_to_customer', 'warn')):
        for r in book.get(group, []):
            m = re.search(r['pattern'], text, re.I)
            if m:
                use = f" Use: {r['use']}" if r.get('use') else ''
                out.append(_hit(r['id'], sev, f"{r['why']}{use}", text[max(0, m.start() - 25):m.end() + 25]))
    if not lim.get('emoji_allowed', False) and EMOJI.search(text):
        out.append(_hit('EMOJI', 'error', 'No emojis in any channel.'))
    main = body(text)
    msgs = [l for l in main.split('\n') if l.strip()] if kind == 'chat' else [main]
    for m in msgs:
        if lim.get('exclamations_per_message_max') is not None and m.count('!') > lim['exclamations_per_message_max']:
            out.append(_hit('EXCLAIM', 'warn', f"More than {lim['exclamations_per_message_max']} exclamation mark in one message.", m))
    if kind == 'chat':
        mx = lim.get('chat_message_max_words')
        for m in msgs:
            if mx and len(words(m)) > mx:
                out.append(_hit('CHAT_LONG', 'warn', f'Chat message over {mx} words: split it.', m))
        if lim.get('chat_messages_per_turn_max') and len(msgs) > lim['chat_messages_per_turn_max']:
            out.append(_hit('CHAT_MANY', 'warn', f"More than {lim['chat_messages_per_turn_max']} messages in one turn: shorten."))
    else:
        mx = lim.get('email_block_max_words')
        if mx and kind == 'say' and len(words(main)) > mx:
            out.append(_hit('LONG', 'warn', f'Over {mx} words: shorten.'))
    low = main.lower()
    sents = sentences(main)
    if sents and book.get('acknowledge_markers') and moment not in book.get('no_ack_moments', []) and not any(k in sents[0].lower() for k in book['acknowledge_markers']):
        out.append(_hit('NO_ACK_FIRST', 'warn', 'The first sentence does not acknowledge the customer. Check if this is meant as an opening line.', sents[0]))
    neg = [k for k in book.get('negative_markers', []) if k in low]
    if neg and not any(k in low for k in book.get('alternative_markers', [])):
        out.append(_hit('NEG_NO_ALT', 'warn', f"A refusal ({neg[0]}) with no alternative. If not X, offer Y.", neg[0]))
    if book.get('rule_tags_required_for'):
        m = re.search(book['rule_tags_required_for'], main, re.I)
        if m:
            out.append(_hit('HAND_NUMBER', 'warn', 'A number written by hand. Use a rule tag so it changes in one place.', m.group(0)))
    return out

def lint_data(D, book, include_templates=False):
    """Every customer-facing "say" note. Official email templates (copied from the CRM macros) only with include_templates.
    The text is checked as written (a number must be a rule tag); the chat form is checked with the tags filled in,
    because the customer reads the real words."""
    resolved = {n['id']: n for n in resolve(D).get('notes', [])}
    findings = []
    for n in D.get('notes', []):
        is_template = str(n.get('title', '')).startswith('Template')
        if n.get('type') != 'say' or n.get('moment') == 'internal' or (is_template and not include_templates):
            continue
        for h in lint_text(n.get('text', ''), book, 'email' if is_template else 'say', n.get('moment')):
            findings.append(dict(h, id=n['id'], title=n['title'][:50]))
        for k, var in enumerate(n.get('variants') or [], 1):
            if isinstance(var, list):
                for h in lint_text(' '.join(str(x) for x in var), book, 'say', n.get('moment')):
                    findings.append(dict(h, id=n['id'], title=n['title'][:40] + f' (variant {k})'))
        if n.get('moment'):
            r = resolved[n['id']]
            chat = r.get('chat') or to_chat(r.get('text', ''), min(D.get('meta', {}).get('voice', {}).get('chat_message_target_words', 10**6), book.get('limits', {}).get("chat_message_max_words", 100)))
            for h in lint_text('\n'.join(chat), book, 'chat', n.get('moment')):
                if h['rule'] in ('CHAT_LONG', 'CHAT_MANY', 'EXCLAIM'): findings.append(dict(h, id=n['id'], title=n['title'][:50], channel='chat'))
    return findings

def suggest(text, book):
    """Plain word swaps only. Returns the new text and the list of changes."""
    changes = []
    for s in book.get('swaps', []):
        pat = re.compile(re.escape(s['from']), re.I)
        def sub(m, s=s):
            to = s['to']
            to = to[0].upper() + to[1:] if m.group(0)[0].isupper() else to[0].lower() + to[1:]
            changes.append(f"{m.group(0)} -> {to}")
            return to
        text = pat.sub(sub, text)
    return text, changes

def main(argv):
    if len(argv) < 2 or argv[1].startswith('-'): raise SystemExit(__doc__)
    book = load_book(argv[1]); args = argv[2:]
    def opt(name): return args[args.index(name) + 1] if name in args else None
    if opt('--text') is not None:
        text, kind = opt('--text'), ('chat' if '--chat' in args else 'email')
        if '--fix' in args:
            new, ch = suggest(text, book)
            print('Swaps:', ch or 'none'); print('Text:', new)
            print('Chat messages:'); [print(f'  {i+1}. {m}') for i, m in enumerate(to_chat(new, book['limits'].get("chat_message_max_words", 100)))]
        findings = lint_text(text, book, kind)
        for h in findings: print(f"{h['severity'].upper():5s} {h['rule']:13s} {h['message']}  [{h['excerpt']}]")
        print(f"{sum(h['severity']=='error' for h in findings)} errors, {sum(h['severity']=='warn' for h in findings)} warnings")
        return 1 if any(h['severity'] == 'error' for h in findings) else 0
    D = json.load(open(opt('--data'), encoding='utf-8'))
    findings = lint_data(D, book, '--templates' in args)
    for h in findings: print(f"{h['severity'].upper():5s} note {h['id']:<4} {h['rule']:13s} {h['message'][:90]}")
    e = sum(h['severity'] == 'error' for h in findings)
    print(f"{e} errors, {len(findings) - e} warnings in {len({h['id'] for h in findings})} notes")
    return 1 if e else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv))
