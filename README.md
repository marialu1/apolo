# Apolo

**A decision guide for customer support, and the method behind it.** The agent answers one question at a time. The guide leads to one answer with the steps to follow, what to say to the customer, and where the rule comes from.

<p>
  <img src="docs/img/demo-question.png" width="300" alt="A question card with three options">
  <img src="docs/img/demo-answer.png" width="300" alt="An answer card with steps, a lookup and the next step">
</p>

**[Open the live demo](https://marialu1.github.io/apolo/demo/)** · every shop, article and rule in it is invented. This repository holds the engine, the method, the checks and a fictional demo. It holds no organisation's content and no customer data.

## The problem
Policy articles are long, written as documents instead of steps, and they change. An agent in the middle of a case needs the right action, who it goes to, the steps and the words to use.

## How it thinks
White cards ask a question. Black cards answer with one action, one owner, short steps and the customer wording. **Source first:** an answer comes from an article, with its id and version. Where there is no source, the card says "to confirm" out loud and asks the owner. It never infers.

```mermaid
flowchart LR
  KB[Source articles] --> INV[Inventory + diagram of the source<br/>docs/METHOD.md]
  INV --> SHEET[(Spreadsheet<br/>source of truth)]
  SHEET -->|export| JSON[data/*.json]
  JSON --> VAL[validate_data.py<br/>plain_lint.py, repeat_lint.py, voice_lint.py]
  VAL -->|ok| BUILD[build.py]
  ENGINE[engine/: JS, CSS, HTML] --> BUILD
  BUILD --> HTML[one HTML file<br/>no server, no network]
  HTML --> WALK[random walks in a real browser]
  JSON --> DIAG[mermaid_from_D.py]
  DIAG --> CMP{same as the<br/>diagram of the source?}
```

## What this repository shows

| Skill | Where to look |
|---|---|
| **Process analysis and information design**: long, overlapping articles turned into one decision path | [`docs/METHOD.md`](docs/METHOD.md) |
| **Data modelling**: cards, links, notes, templates as separate tables | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| **Front-end engineering**: a framework-free engine in vanilla JavaScript with local search | [`engine/`](engine/) |
| **Data validation and quality gates**: rules that came from real bugs | [`tools/validate_data.py`](tools/validate_data.py), [`tests/test_validate.py`](tests/test_validate.py) |
| **Language checks**: plain language, repeated questions, tone of voice, each driven by a JSON book | [`tools/plain_lint.py`](tools/plain_lint.py), [`tools/repeat_lint.py`](tools/repeat_lint.py), [`tools/voice_lint.py`](tools/voice_lint.py) |
| **Test automation**: random walks through the guide in a real browser (Playwright), and a search-quality evaluation | [`tests/walk_all_paths.js`](tests/walk_all_paths.js), [`tests/search_eval.js`](tests/search_eval.js) |
| **Build pipeline and CI**: data in, validated guide out, on every push | [`tools/build.py`](tools/build.py), [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |
| **Visualisation**: a diagram of the guide generated from the data and compared with the diagram of the source | [`tools/mermaid_from_D.py`](tools/mermaid_from_D.py) |
| **Decisions**: why things are the way they are | [`docs/DECISIONS.md`](docs/DECISIONS.md) |

## Tech stack
| Layer | Tools |
|---|---|
| Guide engine | JavaScript (vanilla), HTML, CSS: one file, no framework, no network requests |
| Data | JSON, exported from a spreadsheet that is the source of truth |
| Build and checks | Python 3 (standard library only) |
| Browser tests | Node.js, Playwright |
| Diagrams and docs | Mermaid, Markdown |
| Delivery | Git, GitHub Actions |

## Quick start
```bash
npm install                      # installs Playwright
npx playwright install chromium
npm test                         # validate data, unit tests, build, walk the guide, evaluate search
npm run build:demo               # writes demo/index.html
```

## Quality
- `python3 tools/validate_data.py data/demo.json`: links point somewhere, every question has 2 to 5 outputs, every card is reachable, every `<<tag>>` has a rule.
- 60 unit tests for the validators and linters (`python3 -m unittest discover -s tests`).
- Random walks through the built guide in a real browser: fails on an empty screen or a console error.
- Search evaluation: a list of phrases an agent would say, with the cards that should answer them.

## Limits
- The data in this repository is fictional and small. It shows how the guide works, not the size or content of a real one.
- **Time saved has not been measured** and is not claimed.
- The engine has no accounts or storage. It keeps the path in memory and sends nothing anywhere.

## How this was built
Designed and directed by **Maria Luís Martins**: the problem, the rules, the structure and the method. **Claude Code** wrote most of the code and tests under her direction, and every change was reviewed against the source before it counted.

## License
MIT, see [LICENSE](LICENSE).

## More
Portfolio and the other projects: [dominatedbycline.github.io](https://dominatedbycline.github.io) · [GitHub](https://github.com/marialu1) · [LinkedIn](https://www.linkedin.com/in/marialuismartins)
