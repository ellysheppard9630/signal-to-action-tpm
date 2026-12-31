# Automated browser regression tests

## Purpose

Signal to Action uses deterministic readiness rules, human decision gates, and a bounded advisory candidate validator. Browser regressions matter because the UI must faithfully expose the engine's decisions and never imply production authorization. This suite uses Playwright Chromium and Node's built-in test runner on a local static server with the GitHub Pages repository subpath.

## Coverage

| Journey | Assertions |
| --- | --- |
| Portfolio | Counts and filters; blocked, missing, conflicting and resolved synthetic scenarios |
| Dependency map | Propagated readiness; evidence details, absent records, conflicting evidence, and decision navigation |
| Human review gate and candidate validation | Disabled advancement for unresolved gates; rejection of malformed, unsafe and incomplete model candidates; valid advisory output; no model-created review |
| Review log | Human hold decision, persistence after reload, captured scenario/evidence, no execution authorization, JSON export |
| Mobile evaluation lab | Navigation at 390px, all 12 deterministic evaluations pass, no review created by running evaluations |

Each case uses a fresh browser context with synthetic inputs. The suite collects uncaught browser errors and requires none. It makes no call to an AI model or real program management system. No credentials or live enterprise data are needed.

## Run locally (Node.js 24)

From the repository root:

```sh
npm install --no-save --package-lock=false --ignore-scripts playwright@1.62.1
npx --no-install playwright install chromium
npm test
node --test tests/browser.test.cjs
```

On Linux, use `npx --no-install playwright install --with-deps chromium` if system browser dependencies are missing. Do not commit node_modules. The static application does not require Playwright at runtime.

## CI and quality gate

The existing **Engine and Guardrail Tests** job runs both the original Node tests and the browser suite. The workflow and job names and job ID are retained to preserve the existing required status check. A failed test fails the job; configured active branch protection determines whether GitHub blocks the merge.

## Limitations

This suite is a Chromium regression check, not a complete cross-browser, visual, accessibility, security or production audit. The model candidate validator checks deterministic rules, not actual model quality. The browser suite must pass in GitHub Actions or a local Chromium installation before the issue is marked done.
