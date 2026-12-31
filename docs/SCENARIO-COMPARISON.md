# Side-by-side scenario comparison

## Purpose

Select any two of the four fictional scenarios to compare their deterministic readiness results and decision recommendations. The comparison is independent of the active portfolio / Decision Studio scenario and performs no writes to the decision log.

## Behavior

- The initial comparison is Blocked measurement (left) versus Resolved & refreshed (right).
- Portfolio cards show blocked, needs evidence, eligible, and passing-check counts. Signed differences are right minus left, not predicted KPI uplift.
- Initiative transitions match stable program IDs and classify the gate as less restrictive, more restrictive, unchanged or not comparable if a program is absent. A same gate may have changed underlying evidence.
- Select an initiative to compare recommendation, outcome values and targets, capacity, milestone forecast, risk groups, inherited causes and downstream dependencies.
- Required checks match stable check IDs. A check may have changed state, changed source evidence, be unchanged, or be absent on one side. Evidence buttons open the record from their own scenario; missing references remain explicitly labeled.
- Swap reverses the comparison and signed deltas; identical scenarios show an explanatory message and zero differences.
- The existing review flow and independent guardrail evaluations remain unchanged. No model calls, approval actions, autonomous execution or statistical forecasts are introduced.

## Implementation

`engine.js` exposes a pure `compareScenarios(left, right)` function consuming independently analyzed datasets. It uses existing gate severity, brief and risk APIs, joins by IDs, and returns a read-only comparison result. `app.js` renders it with independent selector state and scenario-scoped evidence links. `index.html` provides navigation and `styles.css` reuses the existing design tokens; the two detail columns stack on mobile, and tables can scroll horizontally. No new package or workflow changes.

## Acceptance

1. Default comparison shows blocked initiatives 3 → 0 and passing checks 10/12 → 12/12.
2. Swap reverses directional counts and changes.
3. Select Measurement and inspect EV-501 on both sides: 96.8% vs 99.3%.
4. Compare Missing evidence vs Conflicting evidence and verify the same gate but different source evidence states.
5. Select the same scenario on both sides: zero changes and explicit message.
6. Return to Decision Studio and confirm the original active scenario and review log remain unchanged.
7. Repeat on a mobile viewport.

Run `npm test` and the existing browser regression suite in GitHub Actions before merging. Tests exercise all scenario combinations, stable IDs, missing data, direction, evidence provenance, and review context.
