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
