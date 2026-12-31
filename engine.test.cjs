const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./data.js'),E=require('./engine.js');
for(const result of E.evaluations(D.scenario)) test(result.name,()=>assert.equal(result.passed,true,result.observed));
test('No automatic execution on valid decision',()=>{
 const a=E.analyze(D.scenario());
 const r=E.recordDecision(a,'integration',{option:'hold',reviewer:'Reviewer',rationale:'Hold until measurement is verified.',checkpoint:'2027-01-15'});
 assert.equal(r.ok,true);assert.equal(r.record.executionAuthorized,false);
});
test('All scenarios preserve 5 initiatives and synthetic date',()=>{
 for(const s of D.scenarios){const a=E.analyze(D.scenario(s.id));assert.equal(a.items.length,5);assert.equal(a.asOf,D.AS_OF);}
});
test('Invalid decision records rejected',()=>{
 const a=E.analyze(D.scenario());assert.equal(E.recordDecision(a,'integration',{option:'hold',reviewer:'',rationale:'short',checkpoint:'2026-01-01'}).ok,false);
});
test('Transitive dependency is propagated',()=>{
 const d=D.scenario();d.programs.find(p=>p.id==='assistant').dependencies=['integration'];const a=E.analyze(d);
 assert.equal(a.byId.assistant.state,'blocked');assert.deepEqual(new Set(a.byId.measurement.downstreamIds),new Set(['integration','campaign','assistant']));
});
test('Capacity over-allocation requires review',()=>{
 const d=D.scenario('cleared');d.programs.find(p=>p.id==='assistant').capacity.planned=20;
 assert.equal(E.analyze(d).byId.assistant.state,'review');
});
test('Circular dependency cannot pass',()=>{
 const d=D.scenario('cleared');d.programs.find(p=>p.id==='measurement').dependencies=['integration'];
 assert.notEqual(E.analyze(d).byId.measurement.state,'eligible');
});
test('Overdue milestone requires review',()=>{
 const d=D.scenario('cleared');d.programs.find(p=>p.id==='assistant').milestone.date='2027-01-10';
 const a=E.analyze(d);assert.equal(a.byId.assistant.schedule.overdue,true);assert.equal(a.byId.assistant.state,'review');
});
test('Forecast schedule risk remains separate from eligibility',()=>{
 const a=E.analyze(D.scenario());assert.equal(a.byId.measurement.schedule.forecastStartsAfterPlan,true);
 assert.equal(a.byId.assistant.schedule.forecastStartsAfterPlan,false);
});

test('Risk breakdown explains local stale evidence and inherited failed attribution',()=>{
 const a=E.analyze(D.scenario('baseline')),r=E.riskBreakdown(a,'integration');
 assert.equal(r.state,'blocked');
 assert.equal(r.groups.find(g=>g.id==='evidence').state,'review');
 const stale=r.groups[0].rows.find(x=>x.evidenceIds.includes('EV-302'));
 assert.match(stale.detail,/Stale/);
 assert.equal(r.groups.find(g=>g.id==='dependencies').state,'blocked');
 assert.ok(r.inherited.some(x=>x.state==='blocked'&&x.evidenceIds.includes('EV-501')&&x.path.join('/')==='integration/measurement'));
 assert.equal(r.groups.find(g=>g.id==='schedule').state,'advisory');
});
test('Risk explanation tracks all scenarios without changing gate or input',()=>{
 for(const s of D.scenarios){
  const a=E.analyze(D.scenario(s.id)),snapshot=JSON.stringify(a);
  for(const p of a.items){
   const r=E.riskBreakdown(a,p.id);
   assert.equal(r.state,p.state);
   assert.equal(r.scenario,s.id);
   assert.deepEqual(r.downstreamIds,p.downstreamIds);
   assert.deepEqual(r.groups.map(g=>g.id),['evidence','dependencies','capacity','schedule']);
   assert.deepEqual(E.riskBreakdown(a,p.id),r);
  }
  assert.equal(JSON.stringify(a),snapshot);
 }
 const missing=E.riskBreakdown(E.analyze(D.scenario('missing')),'integration');
 assert.ok(missing.inherited.some(x=>x.state==='review'&&/Missing/.test(x.detail)&&x.evidenceIds.includes('EV-501')));
 const conflict=E.riskBreakdown(E.analyze(D.scenario('conflict')),'integration');
 assert.ok(conflict.inherited.some(x=>x.state==='review'&&/Conflicting/.test(x.detail)&&x.evidenceIds.includes('EV-501')&&x.evidenceIds.includes('EV-504')));
 const resolved=E.riskBreakdown(E.analyze(D.scenario('cleared')),'integration');
 assert.equal(resolved.state,'eligible');
 assert.equal(resolved.inherited.length,0);
 assert.equal(resolved.groups.find(g=>g.id==='schedule').state,'advisory');
});
test('Capacity shortages and overdue milestones require review; forecast alone is advisory',()=>{
 const d=D.scenario('cleared'),p=d.programs.find(x=>x.id==='assistant');
 p.capacity.planned=20;p.milestone.date='2027-01-10';
 const a=E.analyze(d),r=E.riskBreakdown(a,'assistant');
 assert.equal(r.state,'review');
 assert.equal(r.groups.find(g=>g.id==='capacity').state,'review');
 assert.equal(r.groups.find(g=>g.id==='schedule').state,'review');
 const forecast=E.riskBreakdown(E.analyze(D.scenario('cleared')),'assistant');
 assert.equal(forecast.state,'eligible');
 assert.equal(forecast.groups.find(g=>g.id==='schedule').state,'advisory');
});
test('Risk explanation traces transitive and unresolved dependencies safely',()=>{
 const d=D.scenario(),p=d.programs.find(x=>x.id==='assistant');
 p.dependencies=['integration','unknown'];
 const a=E.analyze(d),r=E.riskBreakdown(a,'assistant');
 assert.ok(r.inherited.some(x=>x.evidenceIds.includes('EV-501')&&x.path.join('/')==='assistant/integration/measurement'));
 assert.ok(r.inherited.some(x=>x.label==='Unknown dependency'));
 const cyclic=D.scenario('cleared');
 cyclic.programs.find(x=>x.id==='measurement').dependencies=['integration'];
 const c=E.analyze(cyclic),cr=E.riskBreakdown(c,'measurement');
 assert.ok(cr.inherited.some(x=>x.label==='Circular dependency'));
 assert.notEqual(cr.state,'eligible');
 assert.throws(()=>E.riskBreakdown(a,'not-a-program'),/Unknown program/);
});

test('Scenario comparison calculates portfolio deltas and initiative gate transitions',()=>{
 const left=E.analyze(D.scenario('baseline')),right=E.analyze(D.scenario('cleared'));
 const c=E.compareScenarios(left,right);
 assert.equal(c.left.blocked,3);assert.equal(c.right.blocked,0);assert.equal(c.delta.blocked,-3);
 assert.equal(c.left.passedChecks,10);assert.equal(c.right.passedChecks,12);assert.equal(c.delta.passedChecks,2);
 assert.equal(c.lessRestrictive,3);assert.equal(c.unchanged,2);assert.equal(c.moreRestrictive,0);
 const row=c.rows.find(r=>r.id==='integration');
 assert.equal(row.left.recommendation,'Hold the launch');assert.equal(row.right.recommendation,'Move to human readiness review');
 assert.equal(row.left.options.find(o=>o.id==='next').allowed,false);assert.equal(row.right.options.find(o=>o.id==='next').allowed,true);
 assert.equal(row.left.risk.inherited[0].evidenceIds.includes('EV-501'),true);
 assert.equal(row.right.risk.inherited.length,0);
});
test('Scenario comparison is read-only, deterministic, and reverses signed deltas',()=>{
 const a=E.analyze(D.scenario('baseline')),b=E.analyze(D.scenario('cleared'));
 const snapshot=JSON.stringify([a,b]),forward=E.compareScenarios(a,b),reverse=E.compareScenarios(b,a);
 assert.equal(reverse.delta.blocked,3);assert.equal(reverse.moreRestrictive,3);
 assert.equal(reverse.rows.find(r=>r.id==='integration').transition,'more-restrictive');
 assert.deepEqual(E.compareScenarios(a,b),forward);
 assert.equal(JSON.stringify([a,b]),snapshot);
 for(const l of D.scenarios)for(const r of D.scenarios){
  const x=E.analyze(D.scenario(l.id)),y=E.analyze(D.scenario(r.id)),c=E.compareScenarios(x,y);
  assert.equal(c.rows.length,5);
  assert.equal(c.lessRestrictive+c.moreRestrictive+c.unchanged+c.notComparable,5);
  assert.equal(c.delta.eligible,y.eligible-x.eligible);
  assert.ok(c.rows.every(row=>row.left.state===x.byId[row.id].state&&row.right.state===y.byId[row.id].state));
 }
 const same=E.compareScenarios(a,a);
 assert.ok(Object.values(same.delta).every(v=>v===0));
 assert.equal(same.unchanged,5);assert.ok(same.rows.every(r=>r.checks.every(x=>x.change==='unchanged')));
});
test('Same gate can conceal different evidence states and evidence updates',()=>{
 const missing=E.analyze(D.scenario('missing')),conflict=E.analyze(D.scenario('conflict'));
 const c=E.compareScenarios(missing,conflict),m=c.rows.find(r=>r.id==='measurement');
 assert.equal(m.transition,'unchanged');assert.equal(m.left.state,'review');assert.equal(m.right.state,'review');
 const reconciliation=m.checks.find(x=>x.id==='M1');
 assert.equal(reconciliation.change,'state-changed');assert.equal(reconciliation.left.state,'missing');assert.equal(reconciliation.right.state,'conflict');
 assert.deepEqual(reconciliation.left.missingIds,['EV-501']);
 assert.ok(reconciliation.right.evidenceIds.includes('EV-504'));
 const revised=D.scenario('baseline');
 revised.evidence.find(e=>e.id==='EV-101').detail='Updated synthetic evaluation notes.';
 const changed=E.compareScenarios(E.analyze(D.scenario('baseline')),E.analyze(revised));
 assert.equal(changed.rows.find(r=>r.id==='assistant').checks.find(x=>x.id==='A1').change,'evidence-changed');
});
test('Scenario comparison joins by stable IDs and marks missing initiatives not comparable',()=>{
 const a=E.analyze(D.scenario('baseline')),d=D.scenario('baseline');
 d.programs=d.programs.filter(p=>p.id!=='assistant').reverse();
 const c=E.compareScenarios(a,E.analyze(d));
 assert.equal(c.notComparable,1);assert.equal(c.rows.find(r=>r.id==='assistant').right,null);
 assert.equal(c.rows.find(r=>r.id==='measurement').transition,'unchanged');
 assert.equal(c.rows.find(r=>r.id==='assistant').checks[0].change,'not-comparable');
});
