# Card anatomy: what every card must cover

The checker `tools/completeness.py` reads the data and fills this list for every card. It never invents: where it cannot know (for example "this step needs help"), the column stays **needs the owner** until the owner marks it.

## Answer card (black)
| # | Point | How the checker knows |
|---|-------|-----------------------|
| A1 | **What to do**: numbered steps, one action each | steps in the text; a step with two actions is flagged |
| A2 | **Why** line | text has `Why:` |
| A3 | **If it stays stuck** | text has `If it stays stuck:` (only where the source says so) |
| A4 | **Destination** (who gets the case) | text has `Destination:` |
| A5 | **What to say**: a customer note or template for every step that talks to the customer | a note of type `say` attached, or a template named in the step |
| A6 | **Help for the steps** (how-to, "lupa") | each step: owner marks needs help yes/no; if yes, a `how` note is attached to that step |
| A7 | **Source**: KB id and version, or "practice of the owner" | any attached note with `src`; otherwise "no source recorded" |
| A8 | **To confirm** items open | text or notes say "to confirm" or "team rule" |
| A9 | **Search**: situation phrases | `situations` present |
| A10 | **Acronyms** in the glossary | plain-language check |

## Question card (white)
| # | Point | How the checker knows |
|---|-------|-----------------------|
| Q1 | **Where to look** | text starts with `Where to look:` |
| Q2 | **Options**: 2 to 5, each leading somewhere | links from the card |
| Q3 | **What it asks** (so the same fact is not asked twice) | `asks` present, or listed as needing it |
| Q4 | **Source** | as A7 |
| Q5 | **Search** | as A9 |

## Theme card
Entry notes (`pre`), the cases that come from other themes, and the hand-offs out of the theme.

## Rule of sources
A rule, number, deadline, step or template line needs a KB (id and version) or something the owner said. No source: it is not written; it goes to the "to confirm" list.
