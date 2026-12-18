# Architecture

## Pipeline
```mermaid
flowchart TD
  KB[Source knowledge bases] --> INV[Inventory + diagram<br/>docs/METHOD.md]
  INV --> SHEET[(Spreadsheet: source of truth<br/>cards, links, notes, slots)]
  SHEET -->|export| JSON[data/*.json]
  JSON --> VAL[tools/validate_data.py]
  VAL -->|ok| BUILD[tools/build.py]
  ENGINE[engine/: apolo.js, apolo.css, index.html] --> BUILD
  BUILD --> HTML[dist/guide.html<br/>one file, opens anywhere]
  HTML --> WALK[tests/walk_all_paths.js<br/>real browser, random walks]
  JSON --> DIAG[tools/mermaid_from_D.py]
  DIAG --> CMP{compare with the<br/>diagram of the source}
  SHEET --> CMPD[tools/fullcmp.py<br/>spreadsheet vs guide: 0 differences]
```

## Data model
| Table | What it holds |
|---|---|
| `cards` | `theme` (start), `before` (start screen), `question`, `answer` (steps in plain text: `1. …`) |
| `links` | edge between cards: label, order, hint, optional flags (`sets`) |
| `notes` | `how` (a lookup, "lupa"), `say` (what to tell the customer), `info` |
| `card_notes` | which note appears on which card, and on which step |
| `slots` | which email or description template belongs to which card and step |
| `templates` | the text of the emails |
| `glossary` | terms explained once per screen |

## Engine
Vanilla JavaScript (`engine/apolo.js`), CSS and an HTML shell; no framework and no network calls. The build inlines them with the data into one file, so the guide that people open needs no server and no install. It renders a question or an answer card at a time, keeps the path in memory, and has a local search (BM25-lite with synonyms, accent folding, prefix and typo tolerance).

## One engine, any data
The engine knows nothing about a company. Everything that belongs to one organisation (labels, rules, tone of voice) comes from the data: `D.meta.labels`, `D.meta.vars` and the JSON books. The demo guide in `data/demo.json` is built by the same `tools/build.py` that would build any other data set, so the tests in this repository cover the engine itself.

## Quality gates
1. **Validation** before building (`tools/validate_data.py`): links point somewhere, questions have 2 to 5 outputs, every card is reachable, notes point at steps that exist, every `<<tag>>` has a rule and no list is copied by hand.
2. **Unit tests** for the validator (`tests/test_validate.py`).
3. **Full walks** in a real browser: random paths through the guide; fails on an empty screen or a console error.
4. **Spreadsheet vs guide** comparison: the two must have 0 differences.

## Out of scope here
This repository holds the engine, the method and the tools, plus fictional demo data. It does not include any organisation's content, a browser-extension wrapper, or tools that read other web pages.

## Rules written once

A value that many texts repeat (a list of excluded items, an amount, a deadline) is stored once in `D.meta.vars`. Texts carry `<<name>>` (a list reads "A, B and C") or `<<name:comma>>` ("A, B, C"). `tools/build.py` replaces the tags before inlining the data, so the guide, the templates and the extension change together. Changing the value is a one-line edit; the validator and the browser walks then show anything that still breaks.

## The chat form of a note
A customer-facing note carries `moment` (opening, problem, hold, back, ask, expectation, good_news, goodwill, no_alt, choice, review, update, instruction, noreply, insist, close, boundary, internal). `internal` is never said to the customer and has no chat form. An optional `chat` list (1 to 3 messages) overrides the automatic split done by `tools/chat.py` at build time, after the rule tags are resolved. `scope: global` marks a voice note that applies to every theme and needs no card. `meta.voice` sets `chat_message_max_words` (default 100; a message may be long as long as it is correct, clear and acknowledges the customer) and `chat_messages_per_turn_max`. The validator rejects unknown moments and malformed `chat` lists.

## The chat screen
The header has a **Chat** switch (remembered in `localStorage`, key `apoloChannel`). In chat mode `sayBlock` shows `note.chat` as one bubble per message, each with its own Copy button; a copied message fades so the agent can see what was already sent. A bar below the header holds **three chat sessions**: each keeps its own path (`hist`), group, step state and notes, and shows the time since the customer first wrote. Switching saves the live variables into the session and loads the other one. Notes and sessions live in memory only: nothing about a customer is written to storage. Notes with `scope: global` appear under "Quick replies for any chat", in groups by moment (one group open at a time). In chat mode every answer card ends with a collapsed "Closing the chat" block built from the global notes whose moment is `close`. A note may carry `variants`: other chat versions (each a list of messages); the "Another way" button cycles through them. `meta.voice.chat_message_target_words` packs the derived messages shorter than the hard cap `chat_message_max_words`. Tests: a browser test toggles the channel, copies, switches sessions and checks that each keeps its card and notes.

## Voice Book and the voice check
What the agent says to the customer follows a **Voice Book**: one JSON file with the banned and discouraged wording, the structure every message must have (acknowledge, the situation, the resolution, an alternative whenever there is a "no"), the length limits for chat and email, and plain word swaps. `tools/voice_lint.py` applies it to every "What to say" and email template of a guide, or to a pasted text, and can split a text into chat messages. It finds wording and structure problems; it does not judge warmth or meaning, and it cannot paraphrase. A company's Voice Book holds its own wording, so it stays private; `data/voice-demo.json` is a neutral example.

## Repeated-question check
`tools/repeat_lint.py` keeps the same information from being asked twice. A question card can declare the fact it asks with `asks`; the book (JSON, `data/repeat-demo.json` is the neutral example) lists the card ranges that must declare it, the facts that may repeat, and a safety net for undeclared questions (same title, almost the same options). Two cards with the same fact, or one path that asks the same fact twice, is an error: link to the card that already asks it. Answer cards that share the same step are listed as information, so a person can decide if it becomes one note. It runs inside `tools/build.py` (`--repeat book.json`).

## Search by situation
Search is local (no network, no model). A phrase needs only about half of its useful words; stop words are ignored; synonym groups cover English and Portuguese. A card can carry `situations`, a short list of phrases an agent would say ("customer angry, weeks in customs, no information"); they are indexed with a high weight. `tests/search_eval.js <guide.html> <eval.json> [--min 0.8]` takes a list of phrases with the cards that answer them and prints how often the right card is first, in the top 3 and in the top 5. Keep a second list of phrases written without looking at the `situations`: the first list measures how well the phrases were tuned, the second how well search generalises.
