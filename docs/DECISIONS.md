# Decisions

Short records of why things are the way they are.

1. **One HTML file.** Easy to share and to review for security: no server, no install. Cost: the data and the engine end up in the same file, so the repository keeps them apart (`engine/`, `data/`) and `tools/build.py` joins them.
2. **Data separate from the engine.** The spreadsheet is the source of truth; the guide is built from it. Anyone on the team can edit a cell, nobody has to edit code.
3. **One question at a time, at most 5 outputs.** Agents do not read long screens during a call. If a question needs more outputs, it is really two questions.
4. **One action per step.** A step that holds two actions hides one of them.
5. **A step never points at another card.** Pointers make agents go back and forth. A shared detail is a lookup (lupa), not a reference.
6. **Practice is marked, doubts are visible.** Anything the source does not say is labelled *practice*; anything unconfirmed is a yellow *To confirm* note.
7. **Information, structure, diagram, then cards** (`docs/METHOD.md`). Added after a theme built from loose readings drifted from its source.
8. **No promises about time saved.** The pilot has not measured it yet. The claim is only made when there are numbers.
9. **Plain, short language** for the agent's steps; the customer-facing lines follow one house tone of voice, kept in a Voice Book.
10. **Validate and walk, always.** Each bug found by hand became a rule in the validator or a test.
11. **Security by design for anything that reads a page:** on a click, a fixed list of fields, in memory only, no network.
12. **A rule that appears in many places is written once.** Lists, amounts and deadlines live in `D.meta.vars`; texts carry a `<<tag>>` and the build fills it in (`tools/variables.py`). Reason: one change to a shared list (an excluded item, a deadline) would otherwise mean editing many places by hand. A list shorter than before still reads well ("A, B and C" becomes "A and B"), and the validator fails if a list is copied by hand again.
13. **Voice is a layer, not a theme's text.** What to say follows one skeleton on every channel (acknowledge, the situation, the resolution, the alternative, when, close), has a short chat form and a full email or call form, and never uses emojis. It is designed once and used by every theme, so the guide helps anyone, on any channel, not only newcomers.
14. **One text per customer-facing line, a derived chat form, a hand-written chat only when needed.** Each "What to say" is written once and carries a `moment` (what the line does in the conversation). The build splits it into short chat messages (`tools/chat.py`, never cutting a sentence); a note can carry its own `chat` list when the split does not read well. Rejected: separate chat rows (the two versions drift apart) and a mandatory chat column (too much to write and keep). Voice notes that apply to any theme use `scope: global`.
