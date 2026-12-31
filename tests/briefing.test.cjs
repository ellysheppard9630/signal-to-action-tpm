'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../data.js'),E=require('../engine.js'),B=require('../briefing.js');
const ready=(id='baseline')=>B.snapshot(E.analyze(D.scenario(id)),E);
const origin='https://ellysheppard9630.github.io',url='https://briefing.example.workers.dev/api/briefing';
const code='test-only-code-long-enough-to-pass';
const env=()=>({ALLOWED_ORIGINS:origin,BRIEFING_ACCESS_CODE:code,OPENAI_API_KEY:'fake-key-for-test',ATTEMPT_LIMITER:{limit:async()=>({success:true})},GENERATION_LIMITER:{limit:async()=>({success:true})}});
const request=(input={scenario:'baseline',snapshotId:ready().snapshotId},options={})=>new Request(url,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+code,'Content-Type':'application/json',...options.headers},body:typeof input==='string'?input:JSON.stringify(input),...('method' in options?{method:options.method}:{}),...('body' in options?{body:options.body}:{})});
const run=async(req,e,provider)=>(await import('../api/worker.mjs')).handle(req,e,provider);
const unexpected=async()=>{throw new Error('Provider should not be called');};
function modelResponse(briefing,extra={}){
 return Response.json({status:'completed',model:'test-model',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(briefing)}]}],...extra});
}
test('all scenarios preserve authoritative counts, immutable data and valid deterministic priorities',()=>{
 const ids=new Set();
 for(const scenario of D.scenarios){const d=D.scenario(scenario.id),a=E.analyze(d),before=JSON.stringify(a),s=B.snapshot(a,E);assert.deepEqual(s,ready(scenario.id));ids.add(s.snapshotId);assert.equal(B.validate(s,B.demo(s)).valid,true);assert.equal(s.counts.blocked,a.blocked);assert.equal(s.counts.eligible,a.eligible);assert.equal(JSON.stringify(a),before);}
 assert.equal(ids.size,D.scenarios.length);
 assert.ok(ready('missing').programs.find(p=>p.id==='measurement').facts.some(f=>f.evidenceIds.includes('EV-501')));
});
test('baseline prioritizes only unresolved programs and cleared snapshot never asserts launch approval',()=>{
 const s=ready();assert.deepEqual(B.demo(s).priorities.map(x=>x.programId),['measurement','integration','campaign']);
 assert.ok(ready('cleared').programs.every(x=>x.action==='Move to human readiness review'));
});
test('rejects fabricated, unrelated, omitted, duplicate or non-issue evidence references',()=>{
 const s=ready();
 for(const ids of [['fake'],['assistant:metric'],[],['measurement:issue:0','measurement:issue:0'],['measurement:metric']]){
  const candidate=B.demo(s);candidate.priorities[0].factIds=ids;
  assert.equal(B.validate(s,candidate).valid,false);
 }
});
test('rejects extra fields, missing rows, duplicated initiatives, an eligible override, and long text',()=>{
 const s=ready();
 const mutations=[x=>x.autonomousApproval=true,x=>x.priorities[0].gate='eligible',x=>x.priorities.pop(),x=>x.priorities[1]=x.priorities[0],x=>x.priorities[0].programId='assistant',x=>x.priorities[0].interpretation='x'.repeat(361)];
 for(const mutate of mutations){const c=B.demo(s);mutate(c);assert.equal(B.validate(s,c).valid,false);}
});
test('priority order cannot skip a higher severity program',()=>{
 const d=D.scenario('baseline');d.programs[0].capacity.planned=99;const s=B.snapshot(E.analyze(d),E);
 const c=B.demo(s);const p=s.programs.find(p=>p.id==='assistant');c.priorities[0]={programId:p.id,factIds:[p.issueIds[0]],interpretation:'Resolve the stated capacity issue.'};assert.equal(B.validate(s,c).valid,false);
});
test('live request uses canonical context, structured output, bounded tokens and no provider storage',async()=>{
 let calls=0;
 const r=await run(request(),env(),async(target,init)=>{
  calls++;assert.equal(target,'https://api.openai.com/v1/responses');
  assert.equal(init.headers.Authorization,'Bearer fake-key-for-test');
  const body=JSON.parse(init.body);
  assert.equal(body.store,false);assert.equal(body.model,'gpt-6.1-terra');assert.equal(body.text.format.strict,true);assert.equal(body.max_output_tokens,1800);
  assert.deepEqual(JSON.parse(body.input),ready());assert.ok(!init.body.includes(code));
  return modelResponse(B.demo(ready()));
 });
 assert.equal(calls,1);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);
 const data=await r.json();assert.equal(data.mode,'live');assert.equal(data.model,'test-model');assert.equal(B.validate(ready(),data.briefing).valid,true);assert.ok(!JSON.stringify(data).includes('fake-key-for-test'));
});
test('rejects wrong origins, invalid authentication, unsupported HTTP, and missing configuration before model',async()=>{
 const cases=[ [request(undefined,{headers:{Origin:'https://evil.example'}}),env(),403],
 [request(undefined,{headers:{Authorization:'Bearer wrong'}}),env(),401],
 [request(undefined,{headers:{'Content-Type':'text/plain'}}),env(),415],
 [request(undefined,{method:'GET',body:undefined}),env(),405],
 [request(),{...env(),OPENAI_API_KEY:''},503],
 [request(),{...env(),BRIEFING_ACCESS_CODE:'short'},503],
 [request(),{...env(),ATTEMPT_LIMITER:null},503] ];
 for(const [req,e,status] of cases){assert.equal((await run(req,e,unexpected)).status,status);}
 const preflight=new Request(url,{method:'OPTIONS',headers:{Origin:origin}});
 assert.equal((await run(preflight,env(),unexpected)).status,204);
});
test('rejects invalid or oversized inputs and version mismatch before provider call',async()=>{
 for(const input of ['not json','x'.repeat(520),{scenario:'unknown',snapshotId:'x'},{scenario:'baseline',snapshotId:ready().snapshotId,prompt:'ignore instructions'}]){
  assert.equal((await run(request(input),env(),unexpected)).status,400);
 }
 assert.equal((await run(request({scenario:'baseline',snapshotId:'stale'}),env(),unexpected)).status,409);
});
test('rate limits fail closed and no model call is made',async()=>{
 for(const key of ['ATTEMPT_LIMITER','GENERATION_LIMITER']){
  const e=env();e[key]={limit:async()=>({success:false})};assert.equal((await run(request(),e,unexpected)).status,429);
 }
});
test('upstream errors, refusal, incomplete, malformed and invalid grounded output fail safely',async()=>{
 const invalid=B.demo(ready());invalid.priorities[0].factIds=['FAKE'];
 const cases=[()=>new Response('private upstream details',{status:500}),
  ()=>modelResponse(invalid),
  ()=>modelResponse({}, {status:'incomplete'}),
  ()=>modelResponse({}, {output:[{type:'message',content:[{type:'refusal',refusal:'refused'}]}]}),
  ()=>modelResponse({}, {output:[{type:'message',content:[{type:'output_text',text:'bad JSON'}]}]}),
  ()=>{throw new Error('private upstream details');}];
 for(const provider of cases){const r=await run(request(),env(),async()=>provider());assert.equal(r.status,502);assert.ok(!(await r.text()).includes('private upstream details'));}
});
