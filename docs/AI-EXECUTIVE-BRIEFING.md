# AI executive briefing

## Purpose
A portfolio-level briefing in Signal to Action ranks the most important initiatives and explains their relevance using synthetic evidence. The existing deterministic readiness engine remains authoritative. This is advisory decision support, not an autonomous decision agent.

## Contract
- Public local demo: ranks initiatives using severity, downstream impact, and milestone checkpoint; uses rule-based text; NO provider call.
- Live AI: chooses exactly three (or fewer if fewer unresolved initiatives exist) priorities among eligible candidates. Blocked precedes needs-evidence; eligible-for-review initiatives may be included only when there are no unresolved initiatives. It writes short interpretations and cites canonical, program-scoped signal IDs.
- Each card shows the independent rule engine's readiness state, cited facts and links to the synthetic records, engine-derived next step, owner and checkpoint. Model interpretations are visibly distinct.
- The Worker constructs context server-side from the allowlisted scenario ID and shared fixtures. The client cannot supply prompts, arbitrary data, or a model override. A non-security snapshot fingerprint detects version drift.
- Server and browser both validate exact output fields, priority count, unique and eligible programs, severity order and signal provenance. No model result mutates readiness, writes review history or authorizes a release.
- Valid references are not proof of semantic accuracy. Model interpretation may still misstate a fact or recommendation. Human verification remains necessary. The test suite is not a claim of LLM accuracy.

## Changed files
- `index.html`, `app.js`, `styles.css`: new Executive briefing view, navigation and styling.
- `briefing.js`: shared context, deterministic demo, prompt, JSON Schema and validation.
- `briefing-config.js`: public endpoint setting ONLY. Empty means disabled live mode.
- `api/worker.mjs`, `api/wrangler.toml`, `api/.gitignore`: server-side API adapter, Cloudflare configuration and local secret exclusions.
- `tests/briefing.test.cjs`: node:test tests with mocked provider; no billable calls.
- `tests/browser.test.cjs`: existing Playwright regression suite plus three briefing cases.
- `.github/workflows/ai-briefing.yml`: independently runs new guardrail tests on PRs and main.
- This file. Keep all other existing files, including data.js, engine.js, engine.test.cjs, package.json, README.md, .nojekyll, screenshots, existing CI and Pages configuration.

## Setup (run from current repository root on feature branch)
The update assumes the Scenario Comparison changes are present at the repository root. Review diffs before overwriting any file modified since that saved version. If using the accompanying Git patch, run git apply --check first.

### OpenAI
1. Create a dedicated project in https://platform.openai.com/ and a project API key, with access to the Responses endpoint/model.
2. Configure project usage alerts and restricted project limits. API usage is billed separately from ChatGPT. Budget alerts are not guaranteed hard spending caps. Do not share the key in chat, frontend code, commits or screenshots.
3. The example uses GPT-6.1 Terra via the Responses API with strict structured output, low reasoning effort, a bounded output length and store:false. Provider processing/retention policies still apply.

### Cloudflare Worker
Use a personal Cloudflare account. Confirm the Worker name and Wrangler version before deployment. The rate-limit binding requires Wrangler >=4.36.0. The Worker is initially fail-closed until both secrets are provisioned.
```sh
npx wrangler@4 login
npx wrangler@4 deploy --config api/wrangler.toml --dry-run
npx wrangler@4 deploy --config api/wrangler.toml
npx wrangler@4 secret put OPENAI_API_KEY --config api/wrangler.toml
npx wrangler@4 secret put BRIEFING_ACCESS_CODE --config api/wrangler.toml
```
Use a distinct random access code (at least 24 characters; recommended 32+ alphanumeric characters, generated and stored in a password manager). Enter the respective secret only at the Wrangler prompt. Never commit either. Record the HTTPS Worker URL printed by deploy. Ensure Rate Limiting bindings named ATTEMPT_LIMITER and GENERATION_LIMITER exist. If deployment fails, do not bypass the bindings; consult the current official docs.

Edit briefing-config.js to set endpoint to `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/api/briefing`. Commit the URL, not the code/key. The configured allowed origin is `https://ellysheppard9630.github.io` (no trailing slash or repository path). If the live site uses another origin, update ALLOWED_ORIGINS and redeploy the Worker.

Live generation is owner/invited-user only. Origin restrictions only protect browser interactions; they are not authentication. The Worker also authenticates a private access code, rate-limits attempts by IP (8/minute) and generations against a shared per-location bucket (3/minute). Cloudflare limits are approximate and location-local, not a global quota. Rotate the access code if disclosed; delete/disable the Worker or revoke the API key immediately if abuse occurs. This is not an enterprise identity system; do not publish the code or enable anonymous paid requests. For authenticated multi-user public use add durable global quotas, individual identity/access, bot protection and operational monitoring. Do not add employer/customer data.

When the fixtures or briefing contract change, redeploy the Worker from the same commit as the frontend; mismatched snapshots return 409 and show the local demo.

## Tests
```sh
npm test
node --test tests/briefing.test.cjs
npm install --no-save --package-lock=false --ignore-scripts playwright@1.62.1
npx --no-install playwright install chromium
node --test tests/browser.test.cjs
```
Use the existing CI workflow for browser tests and the new AI Briefing Guardrails check. Do not add real provider secrets to GitHub Actions. Mock tests cover invalid origins, authentication, throttling, input size, snapshot drift, schema validation, evidence references, upstream failures, incomplete outputs and refusals. Browser tests cover local fallback, live-response rendering, escaping of model text, scenario resets, and mobile layout. They use intercepted/mock responses, not the live API.

Before merge require all existing and new checks to pass. Once GitHub Pages deploys, visit `https://ellysheppard9630.github.io/signal-to-action-tpm/#briefing`.
1. Confirm LOCAL DEMO — NO MODEL CALL and three priorities on baseline.
2. Select Missing evidence: confirm the absent EV-501 is identified as missing, not a passing signal.
3. Confirm Conflicting evidence has unresolved gates and differing evidence.
4. Select Resolved & refreshed: zero blocked, five eligible for human review, no release approval.
5. Attempt one live generation with an incorrect access code. Confirm error and local fallback.
6. Enter the private valid code. Confirm LIVE AI · VALIDATED, model ID and timestamp. Inspect the actual source links and compare the interpretation to facts. Verify the review log remains unchanged.
7. Change scenario while a request is in progress; verify an old response doesn't appear for the new scenario. Test on mobile.
8. If the live model refuses or a provider error occurs, the briefing fails safely to LOCAL DEMO. Investigate provider logs privately without sharing secrets.
9. If browser tests fail, do not merge; use GitHub Actions job output to diagnose and fix.

## PR
Title: feat: add evidence-grounded AI executive briefing

Body:
- Add an executive briefing view with a deterministic, credential-free public mode.
- Add a Cloudflare Worker integration with OpenAI Responses structured output and server-side secrets.
- Independently validate model ranking, references and response shape; preserve deterministic readiness and human review.
- Add mocked provider tests, browser regression cases, and a separate CI guardrail check.
- Deploy the Worker from the matching branch, then configure the public endpoint.

Checklist: engine tests pass; AI guardrail tests pass; browser CI passes; no secrets in diff; deployed Worker dry-run succeeds; verify live call after Pages deployment.

## Official documentation
- OpenAI quickstart: https://developers.openai.com/api/docs/quickstart
- Structured outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Model: https://developers.openai.com/api/docs/models/gpt-6.1-terra
- Cloudflare secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- Cloudflare rate limits: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

## Validation status for delivered update
38 automated Node tests passed locally (28 existing engine tests + 10 new briefing/Worker tests). Browser tests are included but could not run here because Chromium's executable was unavailable. Wrangler bundling and real provider calls must be verified using the deployment steps above. The live repository was not accessible from this environment; this update was made against the saved scenario-comparison archive plus the saved original data fixture. Check the current branch before applying.
