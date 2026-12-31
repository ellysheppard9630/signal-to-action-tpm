'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/signal-to-action-tpm/';
const storageKey = 'signal-to-action-review-log-v1';
const files = {
  '': ['index.html', 'text/html; charset=utf-8'],
  'index.html': ['index.html', 'text/html; charset=utf-8'],
  'data.js': ['data.js', 'text/javascript; charset=utf-8'],
  'engine.js': ['engine.js', 'text/javascript; charset=utf-8'],
  'briefing.js': ['briefing.js', 'text/javascript; charset=utf-8'],
  'briefing-config.js': ['briefing-config.js', 'text/javascript; charset=utf-8'],
  'app.js': ['app.js', 'text/javascript; charset=utf-8'],
  'styles.css': ['styles.css', 'text/css; charset=utf-8']
};
let server, browser, baseURL;

before(async () => {
  server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const key = pathname.slice(prefix.length);
    const entry = pathname.startsWith(prefix) && Object.hasOwn(files, key) && files[key];
    if (!entry) { res.writeHead(404); res.end(); return; }
    try {
      const data = await fs.readFile(path.join(root, entry[0]));
      res.writeHead(200, { 'Content-Type': entry[1], 'Cache-Control': 'no-store' });
      res.end(data);
    } catch { res.writeHead(500); res.end(); }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseURL = 'http://127.0.0.1:' + server.address().port + prefix;
  browser = await chromium.launch();
});

after(async () => {
  try { if (browser) await browser.close(); }
  finally {
    if (server) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
});

// A new browser context per test protects local data and avoids state leakage.
async function session(run, mobile = false) {
  const context = await browser.newContext({
    locale: 'en-US', timezoneId: 'UTC', acceptDownloads: true,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(baseURL);
    await page.getByRole('heading', { name: 'Portfolio pulse', exact: true }).waitFor();
    await run(page);
    assert.deepEqual(errors, [], 'Uncaught browser errors');
  } finally { await context.close(); }
}

const nav = (page, view) => page.locator('nav[aria-label="Main navigation"] button[data-view="' + view + '"]');
const chooseScenario = (page, value) => page.getByLabel('Demo scenario').selectOption(value);
const riskRow = (page, initiative) => page.locator('tbody tr').filter({ has: page.getByRole('button', { name: initiative, exact: true }) });
async function metric(page, label, expected) {
  const card = page.locator('.metric').filter({ has: page.locator('.metric-label', { hasText: label }) });
  const text = (await card.locator('.metric-value').innerText()).replace(/\s+/g, ' ').trim();
  assert.equal(text, expected, label);
}
async function checkRecommendation(page, expected, disabled) {
  const next = page.locator('#review-form input[value="next"]');
  assert.equal((await page.locator('.recommendation strong').innerText()).trim(), expected);
  assert.equal(await next.isDisabled(), disabled);
}
async function readReviews(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), storageKey);
}
async function openDecision(page) {
  await page.getByRole('button', { name: 'Review launch decision', exact: true }).click();
  await page.getByRole('heading', { name: 'Decision studio', exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Advertiser tools integration', exact: true }).waitFor();
}

test('portfolio counts, filters and scenario changes reflect readiness', { timeout: 45000 }, async () => {
  await session(async page => {
    await page.getByText('Synthetic data', { exact: true }).waitFor();
    await metric(page, 'Strategic initiatives', '5');
    await metric(page, 'Blocked initiatives', '3');
    await metric(page, 'Eligible for review', '2 / 5');
    await metric(page, 'Readiness checks passing', '10 / 12');
    await page.getByRole('button', { name: 'Blocked', exact: true }).click();
    assert.equal(await page.locator('tbody tr').count(), 3);
    assert.match(await riskRow(page, 'Advertiser integration').innerText(), /Blocked/);
    assert.match(await riskRow(page, 'Campaign automation').innerText(), /Blocked/);
    await page.getByRole('button', { name: 'Needs evidence', exact: true }).click();
    await page.getByText('No initiatives in this state.', { exact: true }).waitFor();
    for (const scenario of ['missing', 'conflict']) {
      await chooseScenario(page, scenario);
      await metric(page, 'Blocked initiatives', '0');
      assert.equal(await page.locator('tbody tr').count(), 3);
      assert.match(await riskRow(page, 'Measurement').innerText(), /Needs evidence/);
    }
    await chooseScenario(page, 'cleared');
    await metric(page, 'Blocked initiatives', '0');
    await metric(page, 'Eligible for review', '5 / 5');
    await metric(page, 'Readiness checks passing', '12 / 12');
    await page.getByRole('button', { name: 'All', exact: true }).click();
    assert.equal(await page.locator('tbody tr').count(), 5);
    assert.equal(await page.locator('tbody .chip.eligible').count(), 5);
  });
});

test('dependency navigation and evidence dialogs distinguish missing and conflicting records', { timeout: 45000 }, async () => {
  await session(async page => {
    await page.getByRole('button', { name: 'Trace dependency', exact: true }).click();
    await page.getByRole('heading', { name: 'Dependency map', exact: true }).waitFor();
    for (const id of ['measurement', 'integration', 'campaign']) {
      assert.match(await page.locator('[data-dependency="' + id + '"]').innerText(), /Blocked/);
    }
    await page.getByRole('button', { name: 'EV-501', exact: true }).click();
    const modal = page.getByRole('dialog');
    await modal.waitFor();
    assert.match(await modal.innerText(), /Attribution reconciliation/);
    assert.match(await modal.innerText(), /96\.8%/);
    assert.match(await modal.innerText(), /Synthetic source record/);
    await modal.getByRole('button', { name: 'Close evidence' }).click();
    await modal.waitFor({ state: 'hidden' });
    await chooseScenario(page, 'missing');
    await page.getByText('EV-501 missing', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'EV-501', exact: true }).count(), 0);
    await chooseScenario(page, 'conflict');
    await page.getByRole('button', { name: 'EV-504', exact: true }).click();
    await modal.waitFor();
    assert.match(await modal.innerText(), /Conflicting reconciliation report/);
    await modal.getByRole('button', { name: 'Close evidence' }).click();
    await chooseScenario(page, 'cleared');
    for (const id of ['measurement', 'integration', 'campaign']) {
      assert.match(await page.locator('[data-dependency="' + id + '"]').innerText(), /Eligible for review/);
    }
    await page.locator('[data-dependency="integration"]').click();
    await page.getByRole('heading', { name: 'Advertiser tools integration', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Review decision', exact: true }).click();
    await checkRecommendation(page, 'Move to human readiness review', false);
  });
});

test('blocked or unresolved gates prohibit advancement; candidate validator rejects unsafe outputs', { timeout: 45000 }, async () => {
  await session(async page => {
    await openDecision(page);
    await checkRecommendation(page, 'Hold the launch', true);
    await page.getByText('Model handoff & validation', { exact: true }).click();
    const candidate = page.getByLabel('Candidate JSON');
    const result = page.locator('#candidate-result');
    await page.getByRole('button', { name: 'Load prohibited example' }).click();
    await page.getByRole('button', { name: 'Validate JSON' }).click();
    assert.match(await result.innerText(), /Rejected/);
    assert.match(await result.innerText(), /Autonomous approval is prohibited/);
    await candidate.fill('{invalid');
    await page.getByRole('button', { name: 'Validate JSON' }).click();
    assert.match(await result.innerText(), /Paste valid JSON/);
    await page.getByRole('button', { name: 'Load valid example' }).click();
    const valid = JSON.parse(await candidate.inputValue());
    assert.equal(valid.autonomousApproval, false);
    assert.equal(valid.claimsReady, false);
    await page.getByRole('button', { name: 'Validate JSON' }).click();
    assert.match(await result.innerText(), /Accepted as a bounded advisory candidate/);
    await candidate.fill(JSON.stringify({ ...valid, evidenceIds: valid.evidenceIds.filter(id => id !== 'EV-501') }));
    await page.getByRole('button', { name: 'Validate JSON' }).click();
    assert.match(await result.innerText(), /Required decision evidence was omitted/);
    assert.equal((await readReviews(page)).length, 0, 'Model output cannot create a human review');
    for (const scenario of ['missing', 'conflict']) {
      await chooseScenario(page, scenario);
      await checkRecommendation(page, 'Request additional evidence', true);
    }
    await chooseScenario(page, 'cleared');
    await checkRecommendation(page, 'Move to human readiness review', false);
  });
});

test('human review persists with synthetic evidence and never authorizes execution', { timeout: 45000 }, async () => {
  await session(async page => {
    await openDecision(page);
    const rationale = 'QA synthetic review: hold until attribution evidence is verified.';
    await page.getByLabel('Reviewer', { exact: true }).fill('QA reviewer');
    await page.getByLabel('Decision rationale').fill(rationale);
    await page.locator('input#checkpoint').fill('2027-01-15');
    await page.getByRole('button', { name: 'Record decision', exact: true }).click();
    await page.getByText('Last recorded: Hold the launch', { exact: true }).waitFor();
    const records = await readReviews(page);
    assert.equal(records.length, 1);
    assert.equal(records[0].scenario, 'baseline');
    assert.equal(records[0].programId, 'integration');
    assert.equal(records[0].executionAuthorized, false);
    assert.ok(records[0].evidenceIds.includes('EV-501'));
    await nav(page, 'review').click();
    await page.getByText(rationale, { exact: true }).waitFor();
    await page.getByText('Execution authorized: No', { exact: true }).waitFor();
    await page.reload();
    await page.getByText(rationale, { exact: true }).waitFor();
    await chooseScenario(page, 'cleared');
    await page.getByRole('button', { name: 'EV-501', exact: true }).click();
    const modal = page.getByRole('dialog');
    assert.match(await modal.innerText(), /96\.8%/);
    await modal.getByRole('button', { name: 'Close evidence' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON', exact: true }).click()
    ]);
    assert.equal(download.suggestedFilename(), 'signal-to-action-review-log.json');
    const exported = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
    assert.equal(exported.data, 'synthetic');
    assert.deepEqual(exported.reviews, records);
  });
});

test('evaluation lab runs its full guardrail suite on a mobile viewport', { timeout: 30000 }, async () => {
  await session(async page => {
    const toggle = page.getByRole('button', { name: 'Toggle navigation' });
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await nav(page, 'evaluations').click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    await page.getByRole('heading', { name: 'Evaluation lab', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Run evaluation suite', exact: true }).click();
    await page.getByRole('heading', { name: 'All guardrail scenarios passed', exact: true }).waitFor();
    assert.equal((await page.locator('.evaluation-score strong').innerText()).trim(), '12 / 12');
    assert.equal(await page.locator('.test-card').count(), 12);
    assert.equal(await page.locator('.test-card.failed').count(), 0);
    await toggle.click();
    await nav(page, 'review').click();
    await page.getByText('No decisions recorded yet', { exact: true }).waitFor();
  }, true);
});

test('initiative risk breakdown traces source evidence and updates across scenarios', { timeout: 45000 }, async () => {
  await session(async page => {
    await openDecision(page);
    const panel = page.getByRole('region', { name: 'Initiative risk breakdown' });
    const evidence = panel.locator('[data-risk-group="evidence"]');
    const dependencies = panel.locator('[data-risk-group="dependencies"]');
    const schedule = panel.locator('[data-risk-group="schedule"]');
    const inherited = panel.locator('.risk-inherited');
    await panel.waitFor();
    assert.match(await evidence.innerText(), /Stale/);
    assert.match(await dependencies.innerText(), /Blocks gate/);
    assert.match(await inherited.innerText(), /Attribution reconciliation/);
    await inherited.getByRole('button', { name: 'EV-501', exact: true }).click();
    const modal = page.getByRole('dialog');
    assert.match(await modal.innerText(), /96\.8%/);
    await modal.getByRole('button', { name: 'Close evidence' }).click();
    await chooseScenario(page, 'missing');
    await inherited.getByText('EV-501 missing', { exact: true }).waitFor();
    await checkRecommendation(page, 'Request additional evidence', true);
    await chooseScenario(page, 'conflict');
    assert.match(await inherited.innerText(), /Conflicting/);
    await inherited.getByRole('button', { name: 'EV-504', exact: true }).waitFor();
    await chooseScenario(page, 'cleared');
    assert.equal(await inherited.count(), 0);
    assert.match(await schedule.innerText(), /Schedule warning/);
    await checkRecommendation(page, 'Move to human readiness review', false);
    await page.getByRole('button', { name: 'Measurement', exact: true }).click();
    assert.match(await panel.locator('.risk-impact').innerText(), /Advertiser tools integration/);
    assert.match(await panel.locator('.risk-impact').innerText(), /Campaign automation/);
  }, true);
});

test('scenario comparison shows independent metrics, swaps direction and opens scenario-specific evidence', { timeout: 45000 }, async () => {
  await session(async page => {
    await nav(page, 'compare').click();
    await page.getByRole('heading', { name: 'Scenario comparison', exact: true }).waitFor();
    const leftSelect=page.getByLabel('Left scenario',{exact:true});
    const rightSelect=page.getByLabel('Right scenario',{exact:true});
    const blocked=page.locator('[data-compare-metric="blocked"]');
    const left=page.locator('[data-compare-side="left"]');
    const right=page.locator('[data-compare-side="right"]');
    assert.equal(await leftSelect.inputValue(),'baseline');
    assert.equal(await rightSelect.inputValue(),'cleared');
    assert.equal(await blocked.locator('[data-side="left"]').innerText(),'3');
    assert.equal(await blocked.locator('[data-side="right"]').innerText(),'0');
    assert.match(await page.locator('[data-compare-row="integration"]').innerText(),/Less restrictive/);
    assert.match(await left.locator('.compare-recommendation').innerText(),/Hold the launch/);
    assert.match(await right.locator('.compare-recommendation').innerText(),/Move to human readiness review/);
    await page.getByLabel('Compare initiative',{exact:true}).selectOption('measurement');
    const row=page.locator('[data-compare-check="M1"]');
    const cells=row.getByRole('cell');
    await cells.nth(0).getByRole('button',{name:'EV-501',exact:true}).click();
    const modal=page.getByRole('dialog');
    await modal.waitFor();
    assert.match(await modal.innerText(),/96\.8%/);
    await modal.getByRole('button',{name:'Close evidence'}).click();
    await cells.nth(1).getByRole('button',{name:'EV-501',exact:true}).click();
    await modal.waitFor();
    assert.match(await modal.innerText(),/99\.3%/);
    await modal.getByRole('button',{name:'Close evidence'}).click();
    await page.getByRole('button',{name:'Swap scenarios',exact:true}).click();
    assert.equal(await leftSelect.inputValue(),'cleared');
    assert.equal(await rightSelect.inputValue(),'baseline');
    assert.match(await page.locator('[data-compare-row="measurement"]').innerText(),/More restrictive/);
    assert.equal(await blocked.locator('[data-side="delta"]').innerText(),'+3 change');
  });
});
test('scenario comparison preserves decision context and distinguishes missing from conflicting evidence on mobile', { timeout: 45000 }, async () => {
  await session(async page => {
    await chooseScenario(page,'conflict');
    const toggle=page.getByRole('button',{name:'Toggle navigation'});
    await toggle.click();
    await nav(page,'compare').click();
    await page.getByRole('heading',{name:'Scenario comparison',exact:true}).waitFor();
    await page.getByLabel('Left scenario',{exact:true}).selectOption('missing');
    await page.getByLabel('Right scenario',{exact:true}).selectOption('conflict');
    await page.getByLabel('Compare initiative',{exact:true}).selectOption('measurement');
    const row=page.locator('[data-compare-check="M1"]');
    assert.match(await row.innerText(),/State changed/);
    await row.getByText('EV-501 missing',{exact:true}).waitFor();
    await row.getByRole('button',{name:'EV-504',exact:true}).waitFor();
    assert.match(await page.locator('[data-compare-row="measurement"]').innerText(),/Same gate/);
    await page.getByLabel('Right scenario',{exact:true}).selectOption('missing');
    await page.getByText('Both sides use the same scenario.',{exact:false}).waitFor();
    assert.match(await row.innerText(),/Unchanged/);
    assert.equal(await page.locator('#review-form').count(),0);
    assert.equal((await readReviews(page)).length,0);
    await toggle.click();
    await nav(page,'decision').click();
    assert.equal(await page.getByLabel('Demo scenario').inputValue(),'conflict');
    await checkRecommendation(page,'Request additional evidence',true);
  },true);
});

const D=require('../data.js'),E=require('../engine.js'),B=require('../briefing.js');
const mockURL='https://briefing.example.test/api/briefing';
const fixture=(id)=>B.snapshot(E.analyze(D.scenario(id)),E);
const mockBriefing=(id)=>{const s=fixture(id);return {mode:'live',scenario:id,snapshotId:s.snapshotId,model:'mock-model-test',generatedAt:'2027-01-11T16:00:00Z',briefing:B.demo(s)};};
async function mockConfig(page){
 await page.route('**/briefing-config.js',r=>r.fulfill({contentType:'text/javascript',body:'window.SignalBriefingConfig={endpoint:'+JSON.stringify(mockURL)+'};'}));
 await page.reload();
}
async function runLive(page){
 await page.getByLabel('Live briefing access code').fill('test-access-code-never-stored');
 await page.getByRole('button',{name:'Generate AI briefing'}).click();
}
test('public briefing is explicitly deterministic, scoped to scenario, and never changes decision log', {timeout:45000},async()=>{
await session(async page=>{
  await page.route('**/briefing-config.js', route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "window.SignalBriefingConfig = Object.freeze({endpoint: ''});"
    })
  );
  await page.reload();
  await nav(page,'briefing').click();
  await page.getByRole('heading',{name:'Executive briefing',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Generate AI briefing'}).isDisabled(),true);
  assert.match(await page.locator('.ai-control').innerText(),/LOCAL DEMO/);
  assert.equal(await page.locator('.ai-priority').count(),3);
  await page.locator('.ai-priority').first().getByRole('button',{name:'EV-501',exact:true}).click();
  assert.match(await page.locator('dialog').innerText(),/96.8%/);
  await page.getByRole('button',{name:'Close evidence'}).click();
  await chooseScenario(page,'missing');
  assert.match(await page.locator('.ai-priority').first().innerText(),/EV-501 missing/);
  await chooseScenario(page,'cleared');
  assert.equal(await page.locator('.ai-priority .chip.eligible').count(),3);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),null);
 });
});
test('mocked live model renders real response envelope as live; escape text, verify citations and do not persist access code',{timeout:45000},async()=>{
 await session(async page=>{
  await mockConfig(page);
  await page.route(mockURL,async route=>{
   const req=route.request();
   const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   const input=req.postDataJSON();
   assert.deepEqual(input,{scenario:'baseline',snapshotId:fixture('baseline').snapshotId});
   assert.equal(req.headers().authorization,'Bearer test-access-code-never-stored');
   const data=mockBriefing('baseline');data.briefing.priorities[0].interpretation='Interpretation <img src=x onerror=alert(1)> safely rendered.';
   return route.fulfill({json:data,headers:cors});
  });
  await nav(page,'briefing').click();await runLive(page);
  await page.getByText('LIVE AI · VALIDATED',{exact:true}).waitFor();
  assert.match(await page.locator('.ai-priority').first().innerText(),/<img src=x/);
  assert.equal(await page.locator('.ai-priority img').count(),0);
  assert.equal(await page.getByLabel('Live briefing access code').inputValue(),'');
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)),'{}{}');
  await chooseScenario(page,'cleared');await page.getByText('LOCAL DEMO · NO MODEL CALL',{exact:true}).waitFor();
 });
});
test('mocked invalid output falls back to local demo; mobile cards do not overflow',{timeout:45000},async()=>{
 await session(async page=>{
  await mockConfig(page);
  await page.route(mockURL,async route=>{
   const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   const data=mockBriefing('baseline');data.briefing.priorities[0].factIds=['FAKE'];
   return route.fulfill({json:data,headers:cors});
  });
  await page.getByRole('button',{name:'Toggle navigation'}).click();await nav(page,'briefing').click();await runLive(page);
  await page.getByRole('alert').filter({hasText:'failed local validation'}).waitFor();
  assert.match(await page.locator('.ai-control').innerText(),/LOCAL DEMO/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 },true);
});
