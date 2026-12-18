# Apolo: decision guide (pilot, demo)

**A decision guide for customer-care agents: one question at a time, from a customer case to the right action.** This repository holds a small **fictional demo** of how it works.

![Apolo demo: a black answer card with the action, steps, wording and source](docs/preview.png)

**[Open the live demo](https://marialu1.github.io/apolo-pilot-demo/)** · the shop, the articles and the rules in it are invented. The real guide, its sources and its code are not published, and nothing here comes from a real company.

## The problem
Policy articles are long, written as documents instead of steps, and they change. An agent in the middle of a case needs the right action, who it goes to, the steps and the words to use.

## How it thinks
White cards ask a question. Black cards answer with one action, who it goes to, the steps, the wording and the source. Search works by describing the situation.

**Source first.** Every answer has to come from an article, with its version. If it does not, it says **"to confirm"** out loud and asks a question instead of inferring.

```mermaid
flowchart LR
  A[Articles] --> B[(One spreadsheet<br/>cards, sources, rules)]
  B --> C[Build script<br/>+ automated checks]
  C --> D[One web page]
  C --> E[Browser side panel]
  H{{A person approves<br/>every content change}} --> B
```

```text
answer_card(id):
  if card.source is missing and not card.to_confirm -> the build fails   # no source, no card
  show action, owner, steps, customer wording, and the source (article + version)

build():
  read the sheet -> run checks -> generate the page and the side panel
  # no AI calls while the agent works; plain JavaScript in the browser
```

## Structure
```text
apolo-pilot-demo/
├── index.html        the demo: white question cards, black answer cards, search
├── apolo-data.js     the invented cards (stands in for the spreadsheet)
├── apolo-checks.js   7 checks on the data
└── docs/preview.png
```

## Quality
Run `node apolo-checks.js` (7 checks, all pass):
- every option points to a card that exists, and no card is unreachable;
- every answer has an action, an owner, steps and wording;
- **no source, no card:** every answer has a source or says "to confirm";
- every source names the article and its version.

The demo includes one deliberate "to confirm" card, so you can see what a gap looks like.

## Limits
- **A pilot, not a finished product.** The real one covers one area only (service failure).
- Where it helps, from my own use and **not measured**: finding the solution, following the steps and the process, and getting new colleagues started. I claim no time or money saved.
- One maintainer. Not a company-wide tool, and no company approval exists for it.
- This demo has 7 invented cards. It shows the interaction and the rules, not the size or content of the real guide.
