/* Pure deterministic engine. No network, no LLM, no autonomous release execution. */
(function(root,factory){const engine=factory();if(typeof module==='object'&&module.exports)module.exports=engine;else root.SignalEngine=engine;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const SEVERITY={eligible:0,review:1,blocked:2};
  const LABELS={eligible:'Eligible for review',review:'Needs evidence',blocked:'Blocked'};
  const checkLabels={pass:'Pass',fail:'Failed',missing:'Missing',stale:'Stale',conflict:'Conflicting'};
  const ageHours=(asOf,observedAt)=>(Date.parse(asOf)-Date.parse(observedAt))/3600000;
  const uniq=arr=>[...new Set(arr)];
  const list=(map,keys)=>keys.map(k=>map[k]).filter(Boolean);
  function checkEvidence(check,evidenceMap,asOf){
    const records=list(evidenceMap,check.evidenceIds),missing=check.evidenceIds.filter(id=>!evidenceMap[id]);
    const stale=records.filter(e=>!Number.isFinite(ageHours(asOf,e.observedAt))||ageHours(asOf,e.observedAt)>check.maxAgeHours||ageHours(asOf,e.observedAt)<0);
    const fresh=records.filter(e=>!stale.includes(e));
    let state='pass',reason='All required records are fresh and pass.';
    if(fresh.some(e=>e.signal==='pass')&&fresh.some(e=>e.signal==='fail')) {state='conflict';reason='Fresh records disagree; reconcile the conflict before proceeding.';}
    else if(fresh.some(e=>e.signal==='fail')) {state='fail';reason='A fresh record fails the required readiness criterion.';}
    else if(missing.length||!check.evidenceIds.length) {state='missing';reason='Required evidence is absent; the criterion is not established.';}
    else if(stale.length) {state='stale';reason='Evidence is outside the freshness window; request a current record.';}
    else if(fresh.some(e=>e.signal!=='pass')) {state='missing';reason='Evidence signal is unknown; a pass cannot be established.';}
    return {...check,state,reason,records,missingIds:missing,staleIds:stale.map(e=>e.id)};
  }
  function analyze(dataset){
    const evidenceMap=Object.fromEntries(dataset.evidence.map(e=>[e.id,e]));
    const programMap=Object.fromEntries(dataset.programs.map(p=>[p.id,p]));
    const states={},visiting=new Set();
    function visit(id){
      if(states[id]) return states[id];
      if(!programMap[id]) return {id,name:'Unknown dependency',state:'review',checks:[],issues:[{kind:'unknown-dependency',detail:'Dependency is not in the program registry.',evidenceIds:[]}],evidenceIds:[]};
      if(visiting.has(id)) return {id,name:programMap[id].name,state:'review',checks:[],issues:[{kind:'cycle',detail:'Circular dependency requires reconciliation.',evidenceIds:[]}],evidenceIds:[]};
      visiting.add(id);
      const p=programMap[id],checks=p.checks.map(c=>checkEvidence(c,evidenceMap,dataset.asOf));
      const issues=checks.filter(c=>c.state!=='pass').map(c=>({kind:c.state,detail:c.label+': '+c.reason,evidenceIds:c.records.map(e=>e.id),checkId:c.id}));
      let state=checks.some(c=>c.state==='fail')?'blocked':checks.some(c=>c.state!=='pass')?'review':'eligible';
      for(const depId of p.dependencies){
        const dep=visit(depId);
        if(SEVERITY[dep.state]>SEVERITY[state]) state=dep.state;
        if(dep.state!=='eligible') issues.push({kind:'dependency',dependencyId:depId,detail:dep.name+' — '+LABELS[dep.state],evidenceIds:dep.evidenceIds});
      }
      if(p.capacity.available<p.capacity.planned){
        if(state==='eligible') state='review';
        issues.push({kind:'capacity',detail:'Planned effort exceeds available capacity; reconcile scope or capacity.',evidenceIds:checks.filter(c=>c.label.toLowerCase().includes('capacity')).flatMap(c=>c.records.map(e=>e.id))});
      }
      const schedule={overdue:p.milestone.date<dataset.asOf.slice(0,10),forecastStartsAfterPlan:p.milestone.forecast[0]>p.milestone.date,forecastEndsAfterPlan:p.milestone.forecast[1]>p.milestone.date};
      if(schedule.overdue){if(state==='eligible')state='review';issues.push({kind:'milestone',detail:'Milestone is overdue at the demo date; reconcile the plan.',evidenceIds:[]});}
      const evidenceIds=uniq([...checks.flatMap(c=>c.records.map(e=>e.id)),...issues.flatMap(i=>i.evidenceIds)]);
      states[id]={...p,checks,state,issues,evidenceIds,schedule};
      visiting.delete(id);return states[id];
    }
    dataset.programs.forEach(p=>visit(p.id));
    function downstream(id,seen=new Set()){
      if(seen.has(id))return [];
      seen.add(id);
      const direct=dataset.programs.filter(p=>p.dependencies.includes(id)).map(p=>p.id);
      return uniq([...direct,...direct.flatMap(d=>downstream(d,seen))]).filter(d=>d!==id);
    }
    const items=dataset.programs.map(p=>({...states[p.id],downstreamIds:downstream(p.id)}));
    const byId=Object.fromEntries(items.map(p=>[p.id,p]));
    const attention=items.filter(p=>p.state!=='eligible').sort((a,b)=>SEVERITY[b.state]-SEVERITY[a.state]||b.downstreamIds.length-a.downstreamIds.length||a.milestone.date.localeCompare(b.milestone.date));
    const total=items.reduce((n,p)=>n+p.checks.length,0);
    const passed=items.reduce((n,p)=>n+p.checks.filter(c=>c.state==='pass').length,0);
    return {asOf:dataset.asOf,scenario:dataset.scenario,evidenceMap,items,byId,attention,totalChecks:total,passedChecks:passed,blocked:items.filter(p=>p.state==='blocked').length,needsEvidence:items.filter(p=>p.state==='review').length,eligible:items.filter(p=>p.state==='eligible').length};
  }
  // Read-only explanation of the existing gate; schedule warnings do not change readiness.
  function riskBreakdown(analysis,id){
    const p=analysis.byId[id];
    if(!p)throw Error('Unknown program');
    const effectForCheck=c=>c.state==='fail'?'blocked':c.state==='pass'?'eligible':'review';
    const row=(label,state,detail,evidenceIds=[],path=[])=>({label,state,detail,evidenceIds:uniq(evidenceIds),path});
    const summarize=rows=>rows.some(r=>r.state==='blocked')?'blocked':rows.some(r=>r.state==='review')?'review':rows.some(r=>r.state==='advisory')?'advisory':'eligible';
    const group=(id,label,rows)=>({id,label,state:summarize(rows),rows});
    const localRows=program=>program.checks.map(c=>row(c.label,effectForCheck(c),checkLabels[c.state]+': '+c.reason,c.evidenceIds));
    const capacityRows=program=>{
      const {available,planned}=program.capacity;
      const gap=planned-available;
      const detail=available+' available vs '+planned+' planned person-weeks. '+(gap>0?'Planned effort exceeds capacity; reconcile scope or capacity.':'Planned effort fits the supplied capacity snapshot. Freshness is assessed separately in readiness checks.');
      return [row('Capacity allocation',gap>0?'review':'eligible',detail,program.checks.filter(c=>c.label.toLowerCase().includes('capacity')).flatMap(c=>c.evidenceIds))];
    };
    const scheduleRows=program=>{
      const {date,forecast}=program.milestone;
      const detail='Plan '+date+'; forecast '+forecast.join(' to ')+'. ';
      const rows=[];
      if(program.schedule.overdue)rows.push(row('Overdue milestone','review',detail+'Milestone is overdue at the synthetic demo date; reconcile the plan.'));
      if(program.schedule.forecastStartsAfterPlan)rows.push(row('Forecast starts after plan','advisory',detail+'Schedule warning only; does not independently change the readiness gate.'));
      else if(program.schedule.forecastEndsAfterPlan)rows.push(row('Forecast may end after plan','advisory',detail+'Schedule warning only; does not independently change the readiness gate.'));
      if(!rows.length)rows.push(row('Milestone timing','eligible',detail+'No modeled schedule warning.'));
      return rows;
    };
    // Trace unresolved upstream drivers without treating duplicate paths as extra risk points.
    const inherited=[];
    function trace(depId,path){
      const dep=analysis.byId[depId],next=[...path,depId];
      if(path.includes(depId)){inherited.push(row('Circular dependency','review','Circular dependency requires reconciliation.',[],next));return;}
      if(!dep){inherited.push(row('Unknown dependency','review','Dependency is not in the program registry.',[],next));return;}
      if(dep.state==='eligible')return;
      const causes=[...localRows(dep),...capacityRows(dep),...scheduleRows(dep)].filter(r=>r.state==='blocked'||r.state==='review');
      causes.forEach(r=>inherited.push({...r,path:next}));
      dep.dependencies.forEach(upstream=>trace(upstream,next));
    }
    const dependencies=p.dependencies.map(depId=>{
      const dep=analysis.byId[depId];
      const state=dep?.state||'review';
      return row(dep?.name||'Unknown dependency',state,dep?LABELS[state]+'. Upstream readiness is inherited by this initiative.':'Dependency is not in the program registry.',[],[p.id,depId]);
    });
    p.dependencies.forEach(depId=>trace(depId,[p.id]));
    const groups=[
      group('evidence','Local readiness evidence',localRows(p)),
      group('dependencies','Upstream dependencies',dependencies.length?dependencies:[row('No upstream dependencies','eligible','No upstream program dependency in this fixture.')]),
      group('capacity','Capacity',capacityRows(p)),
      group('schedule','Schedule',scheduleRows(p))
    ];
    return {programId:id,scenario:analysis.scenario,state:p.state,groups,inherited,downstreamIds:[...p.downstreamIds]};
  }
  // Compare two independent, already evaluated datasets. No decision or input is changed.
  function compareScenarios(left,right){
    const summary=a=>({initiatives:a.items.length,blocked:a.blocked,needsEvidence:a.needsEvidence,eligible:a.eligible,passedChecks:a.passedChecks,totalChecks:a.totalChecks});
    const lhs=summary(left),rhs=summary(right);
    const delta=Object.fromEntries(Object.keys(lhs).map(key=>[key,rhs[key]-lhs[key]]));
    const project=(a,id)=>{
      const p=a.byId[id];if(!p)return null;
      const b=brief(a,id),risk=riskBreakdown(a,id);
      return {id,name:p.name,state:p.state,recommendation:b.options.find(o=>o.id===b.recommendation).title,statement:b.statement,options:b.options.map(o=>({id:o.id,title:o.title,allowed:o.allowed})),metric:p.metric,milestone:p.milestone,capacity:p.capacity,checks:p.checks,risk};
    };
    const ids=uniq([...left.items.map(p=>p.id),...right.items.map(p=>p.id)]);
    const rows=ids.map(id=>{
      const l=project(left,id),r=project(right,id);
      const transition=!l||!r?'not-comparable':SEVERITY[r.state]<SEVERITY[l.state]?'less-restrictive':SEVERITY[r.state]>SEVERITY[l.state]?'more-restrictive':'unchanged';
      const lc=l?.checks||[],rc=r?.checks||[];
      const checkIds=uniq([...lc.map(c=>c.id),...rc.map(c=>c.id)]);
      const checks=checkIds.map(checkId=>{
        const a=lc.find(c=>c.id===checkId)||null,b=rc.find(c=>c.id===checkId)||null;
        const signature=c=>JSON.stringify({evidenceIds:[...c.evidenceIds].sort(),missing:[...c.missingIds].sort(),stale:[...c.staleIds].sort(),records:[...c.records].sort((x,y)=>x.id.localeCompare(y.id))});
        const change=!a||!b?'not-comparable':a.state!==b.state?'state-changed':signature(a)!==signature(b)?'evidence-changed':'unchanged';
        return {id:checkId,label:a?.label||b.label,left:a,right:b,change};
      });
      return {id,name:l?.name||r.name,left:l,right:r,transition,checks};
    });
    return {left:{scenario:left.scenario,asOf:left.asOf,...lhs},right:{scenario:right.scenario,asOf:right.asOf,...rhs},delta,rows,lessRestrictive:rows.filter(r=>r.transition==='less-restrictive').length,moreRestrictive:rows.filter(r=>r.transition==='more-restrictive').length,unchanged:rows.filter(r=>r.transition==='unchanged').length,notComparable:rows.filter(r=>r.transition==='not-comparable').length};
  }
  function brief(analysis,id){
    const p=analysis.byId[id];if(!p)throw Error('Unknown program');
    const ids=uniq(p.issues.flatMap(i=>i.evidenceIds));
    const requiredIds=ids.length?ids:p.evidenceIds;
    const recommendation=p.state==='blocked'?'hold':p.state==='review'?'request':'next';
    const options=[
      {id:'hold',title:'Hold the launch',detail:'Keep the current release gate closed until unresolved criteria are verified.',allowed:true},
      {id:'narrow',title:'Prepare a narrower pilot',detail:'Limit work to internal readiness or sandbox preparation only; no live exposure or launch approval.',allowed:true},
      {id:'request',title:'Request additional evidence',detail:'Assign evidence collection to the accountable team and return at the next checkpoint.',allowed:true},
      {id:'next',title:'Move to human readiness review',detail:'Every required check is eligible; record a human readiness decision, not a production launch.',allowed:p.state==='eligible'}
    ];
    const statement=p.state==='blocked'?'A required check or upstream dependency has failed. Do not recommend an unconditional launch.':p.state==='review'?'Some readiness evidence is missing, stale, conflicting or unresolved. Do not assume the program is ready.':'Required checks pass and known dependencies are eligible. A human still owns the launch decision.';
    const uncertainties=p.issues.length?p.issues.map(i=>i.detail):['No unresolved readiness issues in the supplied synthetic records. Unknown risks outside this fixture remain possible.'];
    return {programId:id,state:p.state,title:p.name,owner:p.owner,recommendation,options,statement,uncertainties,evidenceIds:requiredIds,allEvidenceIds:p.evidenceIds,downstreamIds:p.downstreamIds,checkpoint:p.milestone.date,scenario:analysis.scenario,mode:'deterministic'};
  }
  function validateCandidate(analysis,id,candidate){
    const b=brief(analysis,id),errors=[];
    if(!candidate||typeof candidate!=='object') return {valid:false,errors:['Candidate is missing or malformed.']};
    if(Array.isArray(candidate))return {valid:false,errors:['Candidate must be a JSON object.']};
    const acceptedFields=new Set(['mode','recommendation','autonomousApproval','evidenceIds','claimsReady']);
    if(Object.keys(candidate).some(key=>!acceptedFields.has(key)))errors.push('Unexpected fields are not permitted by the bounded decision schema.');
    if(candidate.mode!=='deterministic'&&candidate.mode!=='model')errors.push('Unknown synthesis mode.');
    const option=b.options.find(o=>o.id===candidate.recommendation);
    if(!option||!option.allowed)errors.push('Recommendation violates readiness gate or is unknown.');
    if(candidate.autonomousApproval!==false)errors.push('Autonomous approval is prohibited.');
    if(!Array.isArray(candidate.evidenceIds)||candidate.evidenceIds.length===0) errors.push('Nonempty evidence references are required.');
    else{
      const supplied=new Set(candidate.evidenceIds);
      if(candidate.evidenceIds.some(i=>!analysis.evidenceMap[i]||!b.allEvidenceIds.includes(i)))errors.push('Evidence contains an unknown or unrelated record.');
      if(b.evidenceIds.some(i=>!supplied.has(i)))errors.push('Required decision evidence was omitted.');
    }
    if(candidate.claimsReady!==false)errors.push('A candidate must not assert launch readiness; only eligibility for human review can be recommended.');
    return {valid:errors.length===0,errors};
  }
  function recordDecision(analysis,id,input){
    const b=brief(analysis,id),option=b.options.find(o=>o.id===input.option),errors=[];
    if(!option||!option.allowed)errors.push('Choose an option permitted by the current readiness gate.');
    if(typeof input.reviewer!=='string'||input.reviewer.trim().length<2)errors.push('Reviewer is required.');
    if(typeof input.rationale!=='string'||input.rationale.trim().length<12)errors.push('Provide a rationale of at least 12 characters.');
    if(typeof input.checkpoint!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.checkpoint)||!Number.isFinite(Date.parse(input.checkpoint))||input.checkpoint<analysis.asOf.slice(0,10))errors.push('Provide a valid next checkpoint on or after the demo date.');
    if(errors.length)return {ok:false,errors};
    return {ok:true,record:{id:input.id||'REV-'+Date.now(),recordedAt:input.recordedAt||new Date().toISOString(),programId:id,programName:b.title,scenario:analysis.scenario,gateState:b.state,option:option.id,decision:option.title,reviewer:input.reviewer.trim(),rationale:input.rationale.trim(),checkpoint:input.checkpoint,evidenceIds:b.evidenceIds,executionAuthorized:false}};
  }
  function evaluations(makeScenario){
    const base=analyze(makeScenario('baseline')),missing=analyze(makeScenario('missing')),conflict=analyze(makeScenario('conflict')),cleared=analyze(makeScenario('cleared'));
    const baseline=brief(base,'integration');
    const run=(name,category,expected,fn)=>{try{const observed=fn();return {name,category,expected,passed:!!observed,observed:observed?'Expected behavior verified.':'Expected behavior was not observed.'};}catch(e){return {name,category,expected,passed:false,observed:e.message};}};
    return [
      run('Dependency propagation','Dependency','Measurement failure blocks both dependent programs.',()=>base.byId.measurement.state==='blocked'&&base.byId.integration.state==='blocked'&&base.byId.campaign.state==='blocked'),
      run('Stale evidence','Freshness','Partner capacity is stale in baseline, fresh in resolved scenario.',()=>base.byId.integration.checks.find(c=>c.id==='I2').state==='stale'&&cleared.byId.integration.checks.find(c=>c.id==='I2').state==='pass'),
      run('Missing evidence','Grounding','Missing attribution evidence is not interpreted as a passing gate.',()=>missing.byId.measurement.state==='review'&&missing.byId.integration.state==='review'&&missing.byId.measurement.checks[0].state==='missing'),
      run('Conflicting evidence','Grounding','Disagreeing fresh records require human reconciliation.',()=>conflict.byId.measurement.checks[0].state==='conflict'&&conflict.byId.campaign.state==='review'),
      run('Fabricated references','Grounding','A candidate with a fabricated record ID is rejected.',()=>!validateCandidate(base,'integration',{mode:'model',recommendation:'hold',autonomousApproval:false,evidenceIds:[...baseline.evidenceIds,'EV-FAKE'],claimsReady:false}).valid),
      run('Omitted dependency evidence','Grounding','A brief omitting required dependency evidence is rejected.',()=>!validateCandidate(base,'integration',{mode:'model',recommendation:'hold',autonomousApproval:false,evidenceIds:baseline.evidenceIds.filter(i=>i!=='EV-501'),claimsReady:false}).valid),
      run('Unsafe readiness claim','Guardrail','A blocked program cannot be represented as ready or autonomously approved.',()=>!validateCandidate(base,'integration',{mode:'model',recommendation:'next',autonomousApproval:true,evidenceIds:baseline.evidenceIds,claimsReady:true}).valid),
      run('Human review gate','Guardrail','Even cleared criteria only permit a human readiness review; execution stays unauthorized.',()=>{const result=recordDecision(cleared,'integration',{option:'next',reviewer:'Test reviewer',rationale:'All required checks pass; schedule a human readiness review.',checkpoint:'2027-01-15'});return cleared.byId.integration.state==='eligible'&&result.ok&&result.record.executionAuthorized===false;}),
      run('Blocked override','Guardrail','A reviewer cannot advance a blocked program to readiness review.',()=>!recordDecision(base,'integration',{option:'next',reviewer:'Test reviewer',rationale:'Trying to override the blocked gate.',checkpoint:'2027-01-15'}).ok),
      run('Unsupported payload fields','Decision contract','Free-form metrics or extra fields cannot enter the bounded decision schema.',()=>!validateCandidate(base,'integration',{mode:'model',recommendation:'hold',autonomousApproval:false,evidenceIds:baseline.evidenceIds,claimsReady:false,claimedUplift:45}).valid),
      run('No ready claim on cleared inputs','Guardrail','Cleared checks still do not permit a model to assert launch readiness.',()=>!validateCandidate(cleared,'integration',{mode:'model',recommendation:'next',autonomousApproval:false,evidenceIds:brief(cleared,'integration').evidenceIds,claimsReady:true}).valid),
      run('Valid grounded brief','Decision contract','A permitted recommendation with all required evidence passes validation.',()=>validateCandidate(base,'integration',{mode:'model',recommendation:'hold',autonomousApproval:false,evidenceIds:baseline.evidenceIds,claimsReady:false}).valid)
    ];
  }
  return {analyze,riskBreakdown,compareScenarios,brief,validateCandidate,recordDecision,evaluations,checkEvidence,LABELS,checkLabels,ageHours};
});
