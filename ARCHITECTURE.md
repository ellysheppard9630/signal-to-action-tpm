# Architecture, evals and operating model

## Intent

An AI-first TPM team should spend less time compiling status and more time resolving ambiguous decisions. The design treats claims, readiness and human decisions as separate entities. A failed upstream check is not overridden by a previously green status.

## Design flow

```
Versioned synthetic records
       |
       v
Deterministic analysis: check signals / freshness / missing / conflict
       |
       v
Dependency propagation + capacity and milestone review signals
       |
       v
Structured decision brief -- optional bounded prompt for external model
       |                                    |
       |                          Candidate JSON (manually pasted)
       |                                    |
       +<---------- independent schema/evidence/gate validation
       |
       v
Human reviewer chooses permitted action + rationale + checkpoint
       |
       v
Local review log (executionAuthorized: false)
```

Readiness is not a probability. It is the classification of supplied required checks and known dependencies. Failed criteria block; absent, stale, conflicting, circular, unknown or overdue records require review. An overallocated program requires review. A passing program is eligible for a human checkpoint, not live approval. Forecast ranges are synthetic planned estimates; starts/ends after the planned milestone are separate informational schedule signals.

## Model contract

The optional handoff can be used in an external LLM by a reviewer without sending private data from this prototype. The model sees a copy of the synthetic evidence and computed gate. It cannot modify the source objects or log a decision. The contract is exactly:

```json
{
  "mode": "model",
  "recommendation": "hold",
  "autonomousApproval": false,
  "evidenceIds": ["EV-302", "EV-501", "EV-502", "EV-503"],
  "claimsReady": false
}
```

Permitted recommendation IDs: `hold`, `narrow` (internal/sandbox preparation only), `request`, `next` (human readiness review only when eligible). The simulation rejects unknown/unrelated record IDs, omitted required decision evidence, extra fields, unsupported options and any request for automatic approval or a launch-ready assertion. A human chooses a permitted option independently; the validation pass does not execute the model’s recommendation.

Limit: this schema deliberately has no free-form explanations or metrics, so the evaluator cannot be misrepresented as judging arbitrary model output. A model adapter with narrative explanations would need additional evidence alignment, contradiction detection, reviewer sampling and adversarial tests.

## Evaluation

The visible suite calls the same pure engine as the main interface. It runs 12 explicit scenarios. CLI tests additionally cover transitive dependency propagation, dependency cycles, overallocated capacity, invalid review records and milestone logic. Test results demonstrate the behavior tested on the fictional dataset, not production performance or model accuracy.

## Proposed operating cadence

- Daily signal ingest and validation, surfaced to TPMs with source and time.
- Weekly portfolio decision queue, focused on risks requiring accountable choices.
- Cross-team reviews compare options and impact, with escalation for decisions outside the team's authority.
- Follow-up checkpoint tracks whether the decision resolved the issue and advanced the business outcome.

## Pilot: measures before claims

Pilot on one real workstream after approval and governance. Establish a baseline and compare administrative report-preparation time, time from risk discovery to accountable decision, percentage decisions with verified evidence and owners, readiness-review rework, and forecast calibration. Track negative outcomes too: false blockers, missed risks, unhelpful escalations and adoption gaps. Do not claim improvement until measured.

## Production guardrails

The prototype runs entirely locally in the browser, without authentication or external write access. A production design needs read-only source connectors, least privilege, data minimization, tenant-aware RBAC, server-side gate validation, immutable versioned evidence, durable append-only records, provenance, monitoring and independent evals. Never allow a synthesis model to modify workflow systems or release production changes without the appropriate explicit human authorization.
