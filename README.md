# Signal to Action

[![Signal to Action CI](https://github.com/ellysheppard9630/signal-to-action-tpm/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ellysheppard9630/signal-to-action-tpm/actions/workflows/ci.yml)

An independent, AI-first technical program management concept for a fictional business-platform portfolio. It shows how to move from operational signals to evidence-grounded decisions while retaining human accountability.

**Independent portfolio concept by Elly Sheppard, developed with AI-assisted prototyping.** Not affiliated with Pinterest, PDI, or their internal systems. Every program, owner, metric, date and evidence record is synthetic. Any future real-world use would require domain validation, access controls and an appropriately governed audit service.

**[Launch the interactive demo](https://ellysheppard9630.github.io/signal-to-action-tpm/)** — no account or installation required.

## Screenshots

Screenshots from the live application using the fixed, fictional portfolio fixture. All program names, people, metrics and evidence are synthetic.

## Live AI Executive Briefing

Signal to Action combines deterministic portfolio analysis with real-time AI synthesis to surface executive priorities, interpret operational signals, and support evidence-grounded decisions.

The application integrates GPT-6.1 Terra through a deployed Cloudflare Worker while retaining independent control over readiness gates, evidence validation, and human accountability.

### Key capabilities

- Live AI-generated executive briefings
- Model-ranked portfolio priorities and evidence-linked interpretations
- Deterministic readiness gates and dependency analysis
- Side-by-side scenario comparison
- Independent validation of structured model outputs
- Secure server-side API integration
- Authentication and rate limiting
- Graceful fallback to deterministic analysis
- Automated guardrail evaluations and browser regression testing

[Explore the Executive Briefing](https://ellysheppard9630.github.io/signal-to-action-tpm/#briefing)

The public demo requires no credentials. Live model generation is access-controlled to prevent unauthorized API consumption. All portfolio data is synthetic.

## AI Architecture

```mermaid
flowchart TD
    A["GitHub Pages - Frontend"] --> B["Cloudflare Worker"]
    B --> C["Deterministic Engine and Synthetic Evidence"]
    C --> D["GPT-6.1 Terra - OpenAI Responses API"]
    D --> E["Independent Output Validation"]
    E --> F{"Valid response?"}
    F -->|Yes| G["Validated AI Executive Briefing"]
    F -->|No| H["Deterministic Demo Fallback"]
    G --> I["Human Review and Decision Ownership"]
    H --> I
```

The language model provides advisory synthesis rather than autonomous decision-making. Readiness classifications, source evidence, and permissible next steps are derived independently from the deterministic engine.

Model responses are validated on both the backend and frontend before being displayed.

## Technical Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Static hosting | GitHub Pages |
| Analytical engine | Deterministic JavaScript rules |
| AI backend | Cloudflare Workers |
| Language model | OpenAI GPT-6.1 Terra |
| Model integration | OpenAI Responses API |
| Output contract | JSON Schema |
| Unit testing | Node.js Test Runner |
| Browser testing | Playwright |
| Continuous integration | GitHub Actions |

### Automated Testing

```bash
npm test
node --test tests/briefing.test.cjs
```

The AI test suite uses mocked provider responses to test authentication, evidence validation, schema constraints, throttling, and error handling without consuming API credits.

[AI integration documentation](docs/AI-EXECUTIVE-BRIEFING.md)

### Portfolio pulse

![Portfolio pulse with executive attention, readiness metrics, portfolio table and decision queue](docs/screenshots/portfolio.jpg)

*Identify high-priority delivery risks, understand initiative readiness, and move from portfolio signals into review.*

### Dependency map

![Measurement dependency chain showing two blocked downstream initiatives and the evidence requirement](docs/screenshots/dependencies.jpg)

*Trace an upstream quality gate into affected initiatives, inspect required checks and identify accountable owners.*

### Decision studio

![Evidence-linked decision brief and human review options, including the disabled advancement option](docs/screenshots/decision-studio.jpg)

*Review a simulated recommendation, source evidence and the human decision gate before recording a local decision.*

## Run locally

No external dependencies, API key or build step are required.

- Extract this repository and open `index.html` in a browser, or serve the folder using `python -m http.server 8080 --directory .` and visit `http://localhost:8080`.
- Run the automated engine tests with `npm test` (Node.js 18+).
- The independent mock dataset uses a fixed fictional date: January 11, 2027. Forecast dates and outcome targets are fixture values, not results of statistical forecasting.

## 90-second walkthrough

1. Start on **Portfolio** in the Blocked measurement scenario. Five initiatives appear: three are blocked (one upstream quality gate plus two dependent programs), two are eligible for human review. Ten of twelve individual readiness checks pass.
2. Open **Dependencies**. Select Measurement and inspect EV-501: a fictional 96.8% event match rate is below its required 99.0% quality threshold. Two programs share that upstream gate.
3. Open **Decision studio** for Advertiser integration. The stale capacity record and upstream blocker justify holding the launch. Click evidence references to inspect their team, timestamp and details. The unconditional advancement option is disabled.
4. Expand **Model handoff & validation** near the bottom of the brief. Load and validate the prohibited example (rejected), then validate the valid example (accepted as advisory). Optionally copy the synthetic handoff into Claude and paste the structured JSON response back into the validator. No model is called by the application itself.
5. Record a human decision with rationale and date. Inspect **Review log** and verify execution is not authorized. Export the local log if desired.
6. Change the scenario to Missing evidence, Conflicting evidence or Resolved & refreshed. The engine recalculates readiness. Cleared criteria permit *human readiness review*, never automatic release.
7. Visit **Evaluations** and rerun the 12 visible guardrail scenarios. The CLI additionally tests capacity, transitive dependencies, cycles, overdue milestones and invalid review records.

## Design decisions

Data and analysis are intentionally separate.

- `data.js` — synthetic source-of-truth fixture records and four scenario variants.
- `engine.js` — pure evidence freshness, conflict handling, readiness classification, dependency propagation, capacity and milestone signals, brief generation, structured candidate validation, human review validation and evaluation cases.
- `app.js` — interface, scenario switcher, evidence dialogs, model-ready prompt and candidate validator, local review log and export.
- `styles.css` — responsive original design.
- `engine.test.cjs` — automated Node.js engine tests.
- `ARCHITECTURE.md` — design boundaries, evaluation and pilot measurement.
- `index.html` — entry point for direct static GitHub Pages hosting.

### AI Governance and Safety

The AI integration is intentionally bounded. The language model can prioritize initiatives and produce executive interpretations, but it cannot override readiness gates, modify the evidence dataset, approve releases, or create human review records.

| Control | Implementation |
|---|---|
| Evidence grounding | Model context is assembled server-side from approved synthetic fixtures. |
| Structured outputs | A predefined JSON schema constrains model responses. |
| Independent validation | Unknown evidence references, invalid priorities, duplicate initiatives, and readiness violations are rejected. |
| Secure credentials | API keys are stored as encrypted Cloudflare Worker secrets. |
| Access control | Private access code required for live generation. |
| Rate limiting | Request and generation limits reduce unauthorized consumption. |
| Failure handling | Invalid or failed model responses revert to the clearly labeled local demo. |
| Human accountability | All readiness decisions remain human-owned. |

Structural and evidence-reference validation does not guarantee that every model-generated interpretation is factually or semantically correct. Human verification remains necessary.

This is an independent portfolio demonstration, not a production enterprise identity or audit platform.

## GitHub Pages

1. Create a public repository named `signal-to-action-tpm` and upload the extracted files and folders to its root.
2. Review the data and implementation before sharing publicly. Keep the disclaimer and do not add employer materials or secrets.
3. In Settings → Pages, set Source to **Deploy from a branch**, branch to **main**, and folder to **/(root)**. Save.
4. The static site publishes straight from the source files in the repository root. The included empty `.nojekyll` file bypasses Jekyll. No external dependencies, API keys or custom GitHub Actions workflow are required.
5. Once Pages reports a successful deployment, open the live demo link and verify the flow before sharing.

This source export contains no Site identity, credentials, private environment configuration or PDI information.

## Public problem-space references

These inform the fictional scenario, not its data:

- [Pinterest role: Director, Technical Program Management](https://www.pinterestcareers.com/jobs/7494656/director-technical-program-management/)
- [Public announcement: business and discovery AI tools](https://newsroom.pinterest.com/news/cannes-2026/)
- [Public announcement: visual search ads and performance tools](https://newsroom.pinterest.com/news/new-pinterest-visual-search-performance-ads/)

## Future work

Optional server-side model adapter, immutable evidence versions, role-based review authority, real tracker ingestion, forecast calibration against actual outcomes, pilot measurement of decision latency and coordination effort. These are proposals, not claims of implemented features.
