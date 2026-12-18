# Quality review of the guide against its sources

A lexical match is only a hint. The review has five stages, and a stage never skips the one before.

1. **Flag.** `tools`-style scripts compare every paragraph of the source KBs with every card, note and template and list those with very little overlap. This list has false positives.
2. **Independent review.** Several reviewers who did not build the guide read each flagged paragraph against the guide text and give one verdict: covered (with the card or note id), missing, partial, contradicts, not needed, unclear.
3. **Verification.** The person running the session checks the findings that matter against the source text and samples the "covered" verdicts. Reviewer output is evidence, not truth.
4. **Approval.** Only the owner decides what enters the guide. A finding that comes from a KB paragraph may be proposed; a rule with no KB paragraph is a practice and needs the owner's word. Nothing is written before approval.
5. **Change and test.** Approved changes go into a new data version with the source (KB, version, paragraph id) on the card; then validation, walks, tests, and a comparison with the shared Sheet.

Known limits: stage 1 does not measure coverage in percent (the result changes a lot with the threshold); stage 2 reviewers can be too lenient, so stage 3 is not optional.
