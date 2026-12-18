#!/usr/bin/env python3
"""The chat form of a customer-facing line.

A "What to say" note keeps ONE source text (the email or call form). Its chat form is a short list of messages:
- if the note has a hand-written `chat` list, that list is used;
- otherwise the build splits the text into messages at sentence ends (`derive_chat`), so the two forms can never drift apart.

The split never cuts a sentence and never invents words. A sentence that is longer than the limit stays long:
the voice check (tools/voice_lint.py) flags it, and a person writes that chat form by hand.
"""
import re

GREETING = re.compile(r'^\s*(dear|hi|hello|hey)\b[^,.!?:\n]*[,.!:]?\s*$', re.I)  # a greeting-only line; "Hi [name], just checking..." is kept
PLACEHOLDER_ONLY = re.compile(r'^\s*(\[[^\]]+\]|<<[^>]+>>)[\s,.!:;-]*$')

CONDITIONAL = re.compile(r'\[IF[^\]:]*:\s*([^\]]*)\]')

def words(text):
    """The words that will be spoken: an instruction like [IF ...: say this] counts only what is said."""
    return re.findall(r"[A-Za-z0-9'’<>:%$£€-]+", CONDITIONAL.sub(r'\1', text))

def sentences(text):
    text = re.sub(r'\s+', ' ', text.strip())
    return [s for s in re.split(r'(?<=[.!?])\s+', text) if s]

def body(text):
    """The text without greeting lines, signatures and placeholder-only lines."""
    lines = [l for l in text.split('\n') if l.strip() and not GREETING.match(l) and not PLACEHOLDER_ONLY.match(l)]
    return '\n'.join(lines)

def to_chat(text, max_words=100):
    """Split a text into chat messages of at most max_words, never cutting a sentence."""
    msgs, cur = [], ''
    for s in sentences(body(text)):
        if cur and len(words(cur + ' ' + s)) > max_words:
            msgs.append(cur); cur = s
        else:
            cur = (cur + ' ' + s).strip()
    if cur: msgs.append(cur)
    return msgs

def customer_facing(note):
    """A "say" note that is spoken or written to the customer: it has a moment, and the moment is not "internal"."""
    return note.get('type') == 'say' and bool(note.get('moment')) and note['moment'] != 'internal'

def derive_chat(D):
    """Give every customer-facing "say" note a chat form (hand-written if it has one, otherwise split). Returns how many were derived."""
    limits = ((D.get('meta') or {}).get('voice') or {})
    # messages are packed up to the target (shorter, easier to read); the maximum is only the hard cap
    mw, derived = min(limits.get('chat_message_target_words', 10**6), limits.get("chat_message_max_words", 100)), 0
    for n in D.get('notes', []):
        if customer_facing(n) and not n.get('chat'):
            n['chat'] = to_chat(n.get('text', ''), mw); derived += 1
    return derived
