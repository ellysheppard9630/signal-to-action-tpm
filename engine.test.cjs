const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../docs/data.js'),E=require('../docs/engine.js');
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
