# Method: information first, cards after

For any new knowledge base, theme or process. Golden rule: **no card is written before the information is complete, verified and drawn.**

## The loop
```mermaid
flowchart LR
  A[1. Inventory] --> B[2. Label every sentence]
  B --> C[3. Neighbours and facts]
  C --> D[4. Outcome table]
  D --> E[5. Diagram of the source]
  E --> F[6. Shortest path]
  F --> G[7. Cards]
  G --> H[8. Diagram of the guide<br/>generated from the data]
  H --> I{Same as the source?}
  I -- no --> J[Decide each difference<br/>with the domain expert]
  J --> G
  I -- yes --> K[9. Tests and walks]
  K --> L[Look for steps shared between cards:<br/>one shared note, not two copies]
  L --> F
```

## The steps
1. **Inventory.** List every sentence of the source (with its paragraph id) and every team practice. Nothing is left out.
2. **Label** each sentence with one type: a fact to find out, a rule (if X then Y), an action, something to say, an exception, or a practice (not in the source).
3. **Neighbours.** Which other themes touch this one? List the hand-off points and the notes that will be shared.
4. **Facts and timing.** For each fact: when the agent finds out, and how much it costs to find. This fixes the order of the questions.
5. **Outcome table.** One row per possible outcome, with every condition that leads there. Two rows with the same conditions: a fact is missing, or they are the same outcome.
6. **Diagram of the source (Mermaid).** Draw it in the order of the source itself, with the paragraph id on each decision. Then generate the diagram of the guide from the data (`tools/mermaid_from_D.py`) and compare the two, node by node. A card only changes when the difference has been decided.
7. **Shortest path.** Ask first the fact that removes the most outcomes and is already known. A fact is asked once. A rare condition is an "if…" step inside a card, not a new card.
8. **Card rules.** One action per step. A step never sends the reader to another card. Never go back: the order of the questions is the order in which the information appears. No question with more than 5 outputs.
9. **Verify before building.** (a) every sentence of the inventory points to a step, a question or a note; what has no place is a written gap; (b) every outcome is reachable without going back; (c) the person who knows the process confirms the table of step 5 **before** the cards; (d) after building: validation, full walks, tests.

What the source does not say is marked **practice**. What cannot be confirmed goes into a "To confirm" note.

## Why the diagram comes first
A guide built from loose readings of its source drifts from the source: one rule ends up in a single sentence while another card contradicts it. Drawing the source first, and diffing it against a diagram generated from the data, makes that kind of drift visible.
