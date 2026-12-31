# Explainable initiative risk breakdown

## Purpose

A reviewer can select any initiative in the strategic portfolio or Decision Studio and see the causes of its readiness gate, not just a status chip. All data is synthetic, evaluated as of the fixture date.

## Interpretation

| Driver | Readiness effect |
| --- | --- |
| Failed local required check | Blocks the gate |
| Missing, stale, or conflicting required evidence | Requires resolution; never treated as passing |
| Upstream dependency | Inherits the dependency's gate; unresolved drivers are traced through dependency paths |
| Capacity demand greater than available capacity | Requires review; capacity freshness is a separate evidence check |
| Overdue milestone | Requires review |
| Forecast range extending beyond milestone | Advisory schedule warning only; does not independently alter the gate |

The highest readiness restriction remains authoritative. An eligible gate is not release approval. Schedule warnings may coexist with eligibility. There is no additive risk score, probability of failure, new prediction, or autonomous action.

## Implementation

- `engine.js`: pure `riskBreakdown(analysis, id)` projects the existing analyzed gate into four groups, traces inherited causes, and reports downstream IDs. It does not modify analysis, decisions, or readiness rules.
- `app.js`: the Decision Studio renders expandable groups and inherited causes with the existing evidence dialog. Missing records remain visibly labeled as missing, not clickable. Groups with warnings or restrictions start expanded.
- `styles.css`: responsive styles reuse the existing design tokens.
- `engine.test.cjs`: tests all scenarios, capacity, overdue vs forecast, transitive/unknown/circular dependencies, and gate parity.
- `tests/browser.test.cjs`: exercises the risk panel, evidence modal, scenario changes, human approval restriction and mobile viewport. Existing browser tests remain in the same CI job.

## Manual acceptance

1. Open Advertiser integration in the baseline scenario: blocked dependency and stale capacity evidence are visible; inspect EV-501 and EV-302.
2. Switch to missing evidence and conflicting evidence: inherited cause changes and the missing reference is clearly marked.
3. Switch to resolved and refreshed: inherited risk disappears, readiness is eligible for human review, and the remaining schedule warning is advisory.
4. Open Measurement: downstream impact lists Advertiser tools integration and Campaign automation.
5. Repeat at a narrow viewport; expand the groups with keyboard and confirm the human review form continues to work.

Run `npm test` and the existing browser regression command in CI before merge. See [Browser tests](BROWSER-TESTS.md).
