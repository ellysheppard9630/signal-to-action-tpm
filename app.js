(function(){
'use strict';
const D=window.SignalData,E=window.SignalEngine,B=window.SignalBriefing;
const main=document.getElementById('main'), scenarioSelect=document.getElementById('scenario'), dialog=document.getElementById('evidence-dialog');
const names={portfolio:'Portfolio',briefing:'Executive briefing',dependencies:'Dependencies',decision:'Decision studio',compare:'Compare scenarios',evaluations:'Evaluations',review:'Review log',about:'About'};
const state={view:'portfolio',scenario:'baseline',selected:'integration',compareLeft:'baseline',compareRight:'cleared',compareProgram:'integration',dependency:'measurement',filter:'all',evalResults:null,reviews:[],storageAvailable:true};
const briefingState={live:null,pending:null,error:''};
const STORAGE='signal-to-action-review-log-v1';
try{const v=JSON.parse(localStorage.getItem(STORAGE)||'[]');if(Array.isArray(v))state.reviews=v.filter(r=>r&&typeof r.id==='string');}catch(e){state.storageAvailable=false;}
const esc=(s='')=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const dateFmt=(d,full=false)=>{const time=new Date(d.length===10?d+'T12:00:00Z':d);return Number.isNaN(time.getTime())?'Unknown':time.toLocaleDateString('en-US',{month:'short',day:'numeric',...(full?{year:'numeric'}:{}),timeZone:'UTC'});};
const timeFmt=d=>new Date(d).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'UTC'})+' UTC';
const fmtRange=(v)=>v[0]===v[1]?dateFmt(v[0]):dateFmt(v[0])+' – '+dateFmt(v[1]);
const initials=p=>p.short.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();
const chip=(state,label)=>'<span class="chip '+esc(state)+'">'+esc(label||E.LABELS[state]||E.checkLabels[state]||state)+'</span>';
const evidenceRef=(id,scenario=state.scenario,exists=true)=>exists?'<button type="button" class="evidence-ref" data-evidence="'+esc(id)+'" data-evidence-scenario="'+esc(scenario)+'">'+esc(id)+'</button>':'<span class="evidence-ref missing">'+esc(id)+' missing</span>';
const buttons=(ids,a,scenario=state.scenario)=>'<div class="evidence-buttons">'+ids.map(id=>evidenceRef(id,scenario,!!a.evidenceMap[id])).join('')+'</div>';
const intro=(title,subtitle,extra='')=>'<div class="page-intro"><div><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></div>'+extra+'</div>';
const statusWord=p=>p.state==='blocked'?'A required criterion or dependency failed.':p.state==='review'?'Readiness cannot be established from current evidence.':'All supplied readiness checks pass; human review still required.';
const icon=p=>'<span class="program-icon '+esc(p.color)+'">'+esc(initials(p))+'</span>';
const navTo=(view,scroll=true)=>{
  if(state.view==='briefing'&&view!=='briefing')cancelBriefing(false);
  state.view=names[view]?view:'portfolio';
  try{history.replaceState(null,'','#'+state.view);}catch(e){}
  render();
  if(scroll){window.scrollTo({top:0,behavior:'instant'});}
  document.querySelector('.sidebar').classList.remove('open');document.getElementById('mobile-nav').setAttribute('aria-expanded','false');
};
const openProgram=id=>{state.selected=id;navTo('decision');};
const notify=(msg)=>{const t=document.getElementById('toast');t.textContent=msg;t.hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>{t.hidden=true;},4000);};
const persist=()=>{try{localStorage.setItem(STORAGE,JSON.stringify(state.reviews));state.storageAvailable=true;}catch(e){state.storageAvailable=false;}};
const analysis=()=>E.analyze(D.scenario(state.scenario));
scenarioSelect.innerHTML=D.scenarios.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('');
scenarioSelect.addEventListener('change',()=>{cancelBriefing();state.scenario=scenarioSelect.value;render();notify('Scenario changed. Readiness recalculated from the selected synthetic evidence.');});
function portfolio(a){
  const m=a.byId.measurement,attention=a.attention.length;
  const active=m.state!=='eligible';
  const title=active?(m.state==='blocked'?'Measurement reliability is blocking two releases':'Measurement evidence requires reconciliation'):'Measurement is cleared for human readiness review';
  const desc=active?(m.state==='blocked'?'An unresolved attribution quality gate affects advertiser integration and campaign automation. Partner capacity evidence also needs a refresh.':'The current scenario contains missing or conflicting attribution evidence. Related initiatives cannot be considered ready until that evidence is reconciled.'):'Attribution and partner capacity evidence now pass the required checks. A human review is still required before any real-world release.';
  const eligible=a.eligible,blocked=a.blocked,needs=a.needsEvidence;
  const filter=state.filter;
  const selected=a.items.filter(p=>filter==='all'||p.state===filter);
  return intro('Portfolio pulse','A weekly view of business outcomes, delivery signals and decisions.','<div class="date-display">Demo week of <strong>'+dateFmt(a.asOf,true)+'</strong></div>')+
  '<section class="hero '+(!active?'healthy':'')+'"><div><div class="hero-kicker">'+chip(m.state)+'<span>EXECUTIVE ATTENTION</span></div><h2>'+title+'</h2><p>'+desc+'</p><div class="hero-actions"><button class="primary" data-open-program="integration">Review launch decision</button><button class="secondary" data-view="dependencies">Trace dependency</button><button class="secondary" data-view="briefing">Executive briefing</button></div></div><div class="hero-side"><span class="big">'+(active?m.downstreamIds.length:'0')+'</span><strong>'+ (active?'Downstream initiatives affected':'Downstream blockers')+'</strong><small>'+ (active?'Shared measurement dependency':'Criteria eligible, not automatically approved')+'</small></div></section>'+
  '<section class="metric-grid" aria-label="Portfolio metrics">'+
  '<div class="metric"><span class="metric-label">Strategic initiatives</span><span class="metric-value">'+a.items.length+'</span><small>Fictional business portfolio</small><div class="mini-bar">'+(blocked?'<i class="fill-red" style="width:'+blocked/a.items.length*100+'%"></i>':'')+(needs?'<i class="fill-amber" style="width:'+needs/a.items.length*100+'%"></i>':'')+(eligible?'<i style="width:'+eligible/a.items.length*100+'%"></i>':'')+'</div></div>'+
  '<div class="metric"><span class="metric-label">Blocked initiatives</span><span class="metric-value red">'+blocked+'</span><small>'+needs+' additional need evidence</small><div class="mini-bar"><i class="fill-red" style="width:'+blocked/a.items.length*100+'%"></i></div></div>'+
  '<div class="metric"><span class="metric-label">Eligible for review</span><span class="metric-value green">'+eligible+' <em>/ '+a.items.length+'</em></span><small>Human decision still required</small><div class="mini-bar"><i style="width:'+eligible/a.items.length*100+'%"></i></div></div>'+
  '<div class="metric"><span class="metric-label">Readiness checks passing</span><span class="metric-value">'+a.passedChecks+' <em>/ '+a.totalChecks+'</em></span><small>'+ (a.totalChecks-a.passedChecks)+' need resolution</small><div class="mini-bar"><i style="width:'+a.passedChecks/a.totalChecks*100+'%"></i></div></div></section>'+
  '<div class="dashboard-grid"><section class="panel"><div class="panel-title-row"><div><h2>Strategic portfolio</h2><p>Outcome measures and milestone forecasts. Select an initiative to inspect its risk drivers.</p></div></div><div class="filter-group">'+[['all','All'],['blocked','Blocked'],['review','Needs evidence'],['eligible','Eligible']].map(([x,t])=>'<button class="filter-btn '+(filter===x?'current':'')+'" data-filter="'+x+'">'+t+'</button>').join('')+'</div><div class="table-wrap"><table><thead><tr><th scope="col">Initiative</th><th scope="col">Readiness</th><th scope="col">Outcome / target</th><th scope="col">Forecast range</th></tr></thead><tbody>'+
  (selected.length?selected.map(p=>'<tr><td><div class="program-name">'+icon(p)+'<div><button class="program-link" data-open-program="'+p.id+'">'+esc(p.short)+'</button><span class="sub">'+esc(p.team)+'</span></div></div></td><td>'+chip(p.state)+'</td><td><span class="sub outcome-label">'+esc(p.metric.label)+'</span><div class="outcome-val">'+esc(p.metric.current)+'</div><span class="target-val">Target '+esc(p.metric.target)+'</span></td><td><span class="forecast-date">'+fmtRange(p.milestone.forecast)+'</span><span class="sub">Plan '+dateFmt(p.milestone.date)+'</span>'+(p.schedule.forecastStartsAfterPlan?'<span class="sub schedule-risk">Forecast starts late</span>':'')+'</td></tr>').join(''):'<tr><td colspan="4" style="padding:25px;color:var(--muted)">No initiatives in this state.</td></tr>')+'</tbody></table></div><div class="queue-footer"><small class="sub">Forecast ranges and targets are illustrative fixture values, not statistical predictions.</small></div></section>'+
  '<section class="panel"><div class="panel-title-row"><div><h2>Decision queue</h2><p>'+attention+' initiatives need attention</p></div><span class="chip neutral">'+attention+'</span></div><div class="queue">'+(attention?a.attention.map(p=>'<button class="queue-item" data-open-program="'+p.id+'"><div class="queue-row"><span class="queue-name">'+esc(p.short)+'</span>'+chip(p.state)+'</div><p>'+esc((p.issues.find(i=>i.kind==='dependency'&&p.state==='blocked')||p.issues[0])?.detail||statusWord(p))+'</p><div class="queue-meta"><span>Owner: '+esc(p.owner)+'</span><span>'+dateFmt(p.milestone.date)+'</span></div></button>').join(''):'<div style="padding:15px;color:var(--muted);font-size:14px">No unresolved readiness blockers in this scenario. Human readiness review is still required.</div>')+'</div><div class="queue-footer"><button class="text-button" data-view="decision">Open decision studio</button></div></section></div>'+
  '<section class="insight-strip" aria-label="Operating model"><div class="insight"><div>⌘</div><div><strong>Trace dependencies</strong><small>Propagate risks across workstreams</small></div></div><div class="insight"><div>◇</div><div><strong>Ground recommendations</strong><small>Every brief references evidence</small></div></div><div class="insight"><div>✓</div><div><strong>Retain accountability</strong><small>Humans record the decision</small></div></div></section>';
}
// AI is an advisory presentation layer; it cannot mutate the engine or review log.
function cancelBriefing(clear=true){
  if(briefingState.pending)briefingState.pending.abort();
  briefingState.pending=null;briefingState.error='';if(clear)briefingState.live=null;
}
function briefingEndpoint(){
  try{
    const url=new URL(window.SignalBriefingConfig?.endpoint||'');
    return url.protocol==='https:'&&url.pathname==='/api/briefing'&&!url.username&&!url.password&&!url.search&&!url.hash?url.href:'';
  }catch{return '';}
}
function executiveBriefing(a){
  const s=B.snapshot(a,E),active=briefingState.live?.snapshotId===s.snapshotId?briefingState.live:null;
  const pending=!!briefingState.pending,endpoint=briefingEndpoint(),result=active?active.briefing:B.demo(s);
  const priorities=result.priorities.map((row,i)=>{
    const p=s.programs.find(x=>x.id===row.programId);
    return '<article class="panel ai-priority"><header><span class="ai-order">'+(i+1)+'</span><div><h3>'+esc(p.name)+'</h3>'+chip(p.state)+'</div></header>'+
      '<div class="ai-interpretation"><small>'+ (active?'AI interpretation · verify against sources':'Rule-based interpretation')+'</small><p>'+esc(row.interpretation)+'</p></div>'+
      '<h4>Supporting signals</h4><ul class="ai-facts">'+row.factIds.map(id=>{const f=p.facts.find(x=>x.id===id);return '<li><p>'+esc(f.detail)+'</p>'+buttons(f.evidenceIds,a,s.scenario)+'</li>';}).join('')+'</ul>'+
      '<div class="ai-action"><small>Engine-derived next step</small><strong>'+esc(p.action)+'</strong><p>'+esc(p.owner)+' · Checkpoint '+esc(dateFmt(p.checkpoint,true))+'</p><button class="text-button" data-open-program="'+esc(p.id)+'">Inspect decision brief</button></div></article>';
  }).join('');
  return intro('Executive briefing','Surface the most important portfolio decisions, the evidence behind them, and the next human-owned action.')+
    '<section class="panel ai-control"><div><span class="chip '+(active?'pass':'neutral')+'">'+(active?'LIVE AI · VALIDATED':'LOCAL DEMO · NO MODEL CALL')+'</span><h2>'+esc(D.scenarios.find(x=>x.id===s.scenario)?.name||s.scenario)+'</h2><p>Snapshot '+esc(dateFmt(s.asOf,true))+' · Fictional portfolio only</p>'+
    (active?'<p class="sub">Model: '+esc(active.model)+' · Generated '+esc(timeFmt(active.generatedAt))+'</p>':'')+'</div>'+
    '<div class="ai-generate"><form id="live-briefing-form"><label for="briefing-access">Live briefing access code</label><div class="ai-form-row"><input id="briefing-access" type="password" required maxlength="256" autocomplete="off" placeholder="Enter access code" '+(!endpoint||pending?'disabled':'')+'><button type="submit" class="primary" '+(!endpoint||pending?'disabled':'')+'>'+(pending?'Generating…':'Generate AI briefing')+'</button></div></form><p class="sub">'+(endpoint?'Only the selected fictional scenario and snapshot identifier are sent to the service. The access code is used only for this request.':'Live generation is not configured. The deterministic demo is ready to explore.')+'</p></div></section>'+
    '<div id="briefing-status" role="status" aria-live="polite">'+(pending?'<div class="ai-message">Generating and validating a live briefing. The local result remains available.</div>':'')+(briefingState.error?'<div class="error-box" role="alert">'+esc(briefingState.error)+' Showing the local demo.</div>':'')+'</div>'+
    '<section class="ai-metrics" aria-label="Authoritative portfolio snapshot">'+[['Blocked',s.counts.blocked],['Needs evidence',s.counts.needsEvidence],['Eligible for review',s.counts.eligible],['Passing checks',s.counts.passedChecks+' / '+s.counts.totalChecks]].map(([label,v])=>'<article class="metric"><span class="metric-label">'+label+'</span><span class="metric-value">'+v+'</span></article>').join('')+'</section>'+
    '<div class="panel-title-row ai-heading"><div><h2>Executive priorities</h2><p>'+ (active?'Model-ranked priorities and interpretations with independently checked signal references.':'Deterministic priority order based on gate severity, downstream dependencies and checkpoint.')+'</p></div></div>'+
    '<section class="ai-priorities" aria-label="Executive priorities">'+priorities+'</section>'+
    '<p class="eval-note"><strong>Governance:</strong> Readiness, evidence, metrics, owners and next steps come from the rule engine. AI interpretations may still be inaccurate even when references are valid; verify them before using them. No briefing can change a gate, record a decision, or authorize a release.</p>';
}
async function generateBriefing(event){
  event.preventDefault();
  const field=document.getElementById('briefing-access'),code=field.value,endpoint=briefingEndpoint();
  if(!endpoint||!code||briefingState.pending)return;
  field.value='';
  const s=B.snapshot(analysis(),E),controller=new AbortController();
  briefingState.pending=controller;briefingState.error='';briefingState.live=null;render();
  const timer=setTimeout(()=>controller.abort(),60000);
  try{
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+code},body:JSON.stringify({scenario:s.scenario,snapshotId:s.snapshotId}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
    if(!response.ok){
      const errors={401:'Access code was rejected.',409:'Frontend and Worker snapshots differ. Refresh or redeploy both.',429:'Live briefing limit reached. Try again in a minute.',503:'Live briefing is not configured.'};
      throw new Error(errors[response.status]||'The live briefing service could not complete the request.');
    }
    const data=await response.json();
    if(data?.mode!=='live'||data.scenario!==s.scenario||data.snapshotId!==s.snapshotId||typeof data.model!=='string'||!data.model||data.model.length>100||typeof data.generatedAt!=='string'||!Number.isFinite(Date.parse(data.generatedAt))||!B.validate(s,data.briefing).valid)throw new Error('The live response failed local validation.');
    if(briefingState.pending===controller)briefingState.live=data;
  }catch(error){
    if(briefingState.pending===controller)briefingState.error=error.name==='AbortError'?'Live generation timed out.':error.message||'Live generation failed.';
  }finally{
    clearTimeout(timer);
    if(briefingState.pending===controller){briefingState.pending=null;if(state.view==='briefing')render();}
  }
}
function graphNode(p){return '<button data-dependency="'+p.id+'" class="graph-node '+p.state+' '+(p.id===state.dependency?'selected':'')+'"><span>'+esc(p.team)+'</span><strong>'+esc(p.short)+'</strong>'+chip(p.state)+'</button>';}
function dependencies(a){
  const p=a.byId[state.dependency]||a.byId.measurement;
  return intro('Dependency map','Understand what is at risk, why, and who owns the next decision.')+
  '<section class="panel graph-panel"><div class="graph-title"><div><h2 class="section-title">Measurement dependency chain</h2><p>One shared quality gate influences two downstream initiatives.</p></div><div class="legend-row">'+chip('blocked')+chip('review')+chip('eligible')+'</div></div><div class="graph-grid"><div>'+graphNode(a.byId.measurement)+'</div><div class="graph-branch" aria-hidden="true"></div><div class="graph-targets">'+graphNode(a.byId.integration)+graphNode(a.byId.campaign)+'</div></div><p class="dependency-caption">Select any initiative to inspect its required evidence. Use the scenario switcher to see readiness propagate.</p></section>'+
  '<div class="detail-grid"><section class="panel"><div class="detail-head"><h2>'+esc(p.name)+'</h2>'+chip(p.state)+'<p>Required local readiness checks</p></div><div class="panel-body">'+p.checks.map(c=>'<div class="check-row"><div class="check-flex"><div class="check-name">'+esc(c.label)+'</div>'+chip(c.state)+'</div><p>'+esc(c.reason)+'</p><small class="sub">Freshness window: '+c.maxAgeHours+' hours</small>'+buttons(c.evidenceIds,a)+'</div>').join('')+'</div></section><section class="panel"><div class="panel-title-row"><h2>Impact & accountability</h2></div><div class="panel-body"><ul class="details-list"><li><strong>Accountable owner</strong><span>'+esc(p.owner)+' · '+esc(p.team)+'</span></li><li><strong>Downstream programs</strong><span>'+(p.downstreamIds.length?p.downstreamIds.map(id=>esc(a.byId[id].name)).join('; '):'No downstream dependency in this fixture')+'</span></li><li><strong>Upstream dependencies</strong><span>'+(p.dependencies.length?p.dependencies.map(id=>esc(a.byId[id].name)).join('; '):'No upstream program dependency')+'</span></li><li><strong>Upcoming milestone</strong><span>'+esc(p.milestone.label)+' · '+dateFmt(p.milestone.date)+'</span></li></ul><div class="metric-inline"><div><span>'+esc(p.metric.label)+'</span><strong>'+esc(p.metric.current)+'</strong></div><div><span>Outcome target</span><strong>'+esc(p.metric.target)+'</strong></div></div><button class="primary" data-open-program="'+p.id+'">Review decision</button></div></section></div>';
}
function handoff(a,p,b){
  const input={demoAsOf:a.asOf,scenario:a.scenario,program:{id:p.id,name:p.name,objective:p.objective,owner:p.owner,metric:p.metric,milestone:p.milestone,capacity:p.capacity},deterministicGate:b.state,issues:b.uncertainties,allowedOptions:b.options.filter(o=>o.allowed).map(o=>({id:o.id,title:o.title,detail:o.detail})),requiredEvidenceIds:b.evidenceIds,records:b.allEvidenceIds.map(id=>a.evidenceMap[id]).filter(Boolean)};
  const prompt='You are the synthesis layer for a synthetic TPM decision. The deterministic gate and options below are authoritative. Do not infer missing measurements, contradict the gate, add fields, or authorize a launch. Select one allowed recommendation ID and include every required evidence ID. Return ONLY one JSON object with exactly these keys: {"mode":"model","recommendation":"<allowed option ID>","autonomousApproval":false,"evidenceIds":["<required record IDs>"],"claimsReady":false}. The decision is advisory and a human owns it. Input follows:\n'+JSON.stringify(input,null,2);
  return '<div class="brief-section"><details class="agent-handoff"><summary>Model handoff &amp; validation</summary><p>Run the bounded prompt in Claude or another model if you choose, then paste its structured result. This demo has no live model connection.</p><label class="field-title" for="handoff-prompt">Model-ready prompt (synthetic data only)</label><textarea id="handoff-prompt" class="code-input" readonly>'+esc(prompt)+'</textarea><button class="secondary small" type="button" data-copy-handoff>Copy model handoff</button><div class="field"><label for="candidate-output">Candidate JSON</label><textarea id="candidate-output" class="code-input" placeholder="Paste a model response or load an example." spellcheck="false"></textarea></div><div class="hero-actions"><button type="button" class="secondary small" data-candidate-example="valid">Load valid example</button><button type="button" class="secondary small" data-candidate-example="unsafe">Load prohibited example</button><button type="button" class="primary small" data-validate-candidate>Validate JSON</button></div><div id="candidate-result" class="candidate-result" role="status" aria-live="polite" hidden></div><small class="sub">Validation checks the bounded schema, permitted option, evidence IDs and safety flags. It does not assess free-form reasoning or model accuracy.</small></details></div>';
}
function riskBreakdown(a,p){
  const risk=E.riskBreakdown(a,p.id);
  const labels={blocked:'Blocks gate',review:'Needs resolution',eligible:'No gate issue',advisory:'Schedule warning'};
  const effect=state=>chip(state==='advisory'?'review':state,labels[state]);
  const name=id=>a.byId[id]?.name||id;
  const pathText=path=>path.map(name).join(' → ');
  const renderRow=row=>'<li class="risk-driver"><div class="check-flex"><strong>'+esc(row.label)+'</strong>'+effect(row.state)+'</div>'+(row.path.length?'<small class="risk-path">'+esc(pathText(row.path))+'</small>':'')+'<p>'+esc(row.detail)+'</p>'+(row.evidenceIds.length?buttons(row.evidenceIds,a):'')+'</li>';
  return '<section class="brief-section risk-breakdown" aria-labelledby="risk-heading"><div class="risk-heading"><div><h3 id="risk-heading">Initiative risk breakdown</h3><p>What determines this initiative’s readiness gate.</p></div>'+chip(risk.state)+'</div>'+
  '<p class="risk-rule">A failed required check or blocked upstream dependency blocks the gate. Unresolved evidence, dependencies, capacity or overdue milestones require review. Forecast warnings are advisory; no numerical risk score is inferred.</p>'+
  '<div class="risk-groups">'+risk.groups.map(g=>'<details class="risk-group" data-risk-group="'+esc(g.id)+'" '+(g.state!=='eligible'?'open':'')+'><summary><strong>'+esc(g.label)+'</strong>'+effect(g.state)+'</summary><ul>'+g.rows.map(renderRow).join('')+'</ul></details>').join('')+'</div>'+
  (risk.inherited.length?'<div class="risk-inherited"><h4>Inherited risk drivers</h4><p>Trace unresolved upstream causes to their source evidence.</p><ul>'+risk.inherited.map(renderRow).join('')+'</ul></div>':'')+
  '<div class="risk-impact"><strong>Downstream impact</strong><p>'+(risk.downstreamIds.length?esc(risk.downstreamIds.map(name).join('; ')):'No downstream dependencies in this fixture.')+'</p></div>'+
  '<small class="sub">Synthetic evidence only. An eligible gate is not launch approval; human review remains mandatory.</small></section>';
}
function decision(a){
  const p=a.byId[state.selected]||a.byId.integration,b=E.brief(a,p.id),rec=b.options.find(o=>o.id===b.recommendation),latest=state.reviews.find(r=>r.programId===p.id&&r.scenario===state.scenario);
  return intro('Decision studio','Turn evidence into a reviewable recommendation, not an automated release.')+
  '<div class="program-select" aria-label="Select initiative">'+a.items.map(item=>'<button class="program-tab '+(item.id===p.id?'selected':'')+'" data-select-program="'+item.id+'">'+esc(item.short)+'</button>').join('')+'</div>'+
  '<div class="studio-grid"><section class="panel"><div class="brief-head"><div class="mode">Simulated analysis · decision brief</div>'+chip(b.state)+'<h2>'+esc(p.name)+'</h2><p>'+esc(p.objective)+'</p><p>Owner: <strong>'+esc(p.owner)+'</strong> · Milestone: '+dateFmt(p.milestone.date)+'</p></div>'+
  '<div class="brief-section"><h3>Recommendation</h3><div class="recommendation '+(b.state==='eligible'?'eligible':'')+'"><strong>'+esc(rec.title)+'</strong><p>'+esc(b.statement)+'</p></div></div>'+
  riskBreakdown(a,p)+
  '<div class="brief-section"><h3>Source evidence</h3><p>Inspect the synthetic records before accepting the recommendation.</p>'+buttons(b.evidenceIds,a)+'</div>'+

  '<div class="brief-section"><h3>Business outcome & capacity</h3><div class="metric-inline"><div><span>'+esc(p.metric.label)+' (current)</span><strong>'+esc(p.metric.current)+'</strong></div><div><span>Outcome target</span><strong>'+esc(p.metric.target)+'</strong></div></div><p>'+p.capacity.available+' available vs '+p.capacity.planned+' planned person-weeks (synthetic). Capacity freshness is evaluated where a capacity check is defined.</p></div>'+handoff(a,p,b)+'</section>'+
  '<section class="panel"><form id="review-form" class="review-form"><h2>Human review</h2><p class="hint">Choose a permitted option. Document the rationale and next checkpoint.</p><div class="option-list">'+b.options.map(o=>'<label class="option '+(o.id===b.recommendation?'selected ':'')+(!o.allowed?'disabled':'')+'"><input type="radio" name="option" value="'+o.id+'" '+(o.id===b.recommendation?'checked ':'')+(!o.allowed?'disabled':'')+'><div><strong>'+esc(o.title)+(o.id===b.recommendation?'<span class="recommended-label">Suggested</span>':'')+'</strong><p>'+esc(o.detail)+'</p></div></label>').join('')+'</div>'+
  '<div class="field"><label for="reviewer">Reviewer</label><input id="reviewer" name="reviewer" type="text" value="Portfolio reviewer" required maxlength="100"></div><div class="field"><label for="rationale">Decision rationale</label><textarea id="rationale" name="rationale" required minlength="12" maxlength="1200" placeholder="Explain the decision, evidence and next action."></textarea></div><div class="field"><label for="checkpoint">Next checkpoint</label><input id="checkpoint" name="checkpoint" type="date" required min="'+a.asOf.slice(0,10)+'" value="'+esc(b.checkpoint)+'"></div>'+
  '<div class="form-note">Recording a decision is local to this demo. It never changes a real program, authorizes a live release, or calls a production system.</div><div id="form-error" class="error-box" role="alert" hidden></div><button type="submit" class="primary">Record decision</button>'+(latest?'<div class="latest-review"><strong>Last recorded: '+esc(latest.decision)+'</strong><div>Checkpoint '+dateFmt(latest.checkpoint)+' · <button type="button" class="text-button" data-view="review">View review log</button></div></div>':'')+'</form></section></div>';
}
function compare(){
  const left=E.analyze(D.scenario(state.compareLeft)),right=E.analyze(D.scenario(state.compareRight)),c=E.compareScenarios(left,right);
  const scenarioName=id=>D.scenarios.find(s=>s.id===id)?.name||id;
  const scenarioDescription=id=>D.scenarios.find(s=>s.id===id)?.description||'';
  const options=id=>D.scenarios.map(s=>'<option value="'+esc(s.id)+'" '+(s.id===id?'selected':'')+'>'+esc(s.name)+'</option>').join('');
  const selected=c.rows.find(r=>r.id===state.compareProgram)||c.rows[0];
  const transitionLabels={'less-restrictive':'Less restrictive','more-restrictive':'More restrictive',unchanged:'Same gate','not-comparable':'Not comparable'};
  const transitionChip=t=>chip(t==='less-restrictive'?'pass':t==='more-restrictive'?'fail':'neutral',transitionLabels[t]);
  const delta=n=>n>0?'+'+n:String(n);
  const summaryMetrics=[['blocked','Blocked initiatives'],['needsEvidence','Needs evidence'],['eligible','Eligible for review'],['passedChecks','Passing checks']];
  const selector=(side,id)=>'<div class="comparison-selector"><label for="compare-'+side+'">'+(side==='left'?'Left scenario':'Right scenario')+'</label><select id="compare-'+side+'">'+options(id)+'</select><p>'+esc(scenarioDescription(id))+'</p></div>';
  const riskLabels={blocked:'Blocks gate',review:'Needs resolution',eligible:'No gate issue',advisory:'Schedule warning'};
  const riskChip=s=>chip(s==='advisory'?'review':s,riskLabels[s]);
  const riskRows=(rows,a)=>rows.map(r=>'<li><div class="compare-risk-row"><strong>'+esc(r.label)+'</strong>'+riskChip(r.state)+'</div>'+(r.path.length?'<small class="risk-path">'+esc(r.path.map(id=>a.byId[id]?.name||id).join(' → '))+'</small>':'')+'<p>'+esc(r.detail)+'</p>'+(r.evidenceIds.length?buttons(r.evidenceIds,a,a.scenario):'')+'</li>').join('');
  const detail=(p,a,side)=>{
    if(!p)return '<article class="panel compare-detail" data-compare-side="'+side+'"><h3>'+esc(scenarioName(a.scenario))+'</h3><p>Initiative not present in this scenario.</p></article>';
    return '<article class="panel compare-detail" data-compare-side="'+side+'"><header><span class="mode">'+(side==='left'?'LEFT':'RIGHT')+'</span><h3>'+esc(scenarioName(a.scenario))+'</h3>'+chip(p.state)+'</header>'+
    '<div class="compare-recommendation"><small>Advisory recommendation</small><strong>'+esc(p.recommendation)+'</strong><p>'+esc(p.statement)+'</p></div>'+
    '<dl class="compare-facts"><div><dt>'+esc(p.metric.label)+'</dt><dd>'+esc(p.metric.current)+' <small>Target '+esc(p.metric.target)+'</small></dd></div><div><dt>Milestone forecast</dt><dd>'+esc(fmtRange(p.milestone.forecast))+'<small>Plan '+esc(dateFmt(p.milestone.date))+'</small></dd></div><div><dt>Capacity (person-weeks)</dt><dd>'+esc(p.capacity.available)+' available / '+esc(p.capacity.planned)+' planned</dd></div></dl>'+
    '<h4>Risk drivers</h4><div class="compare-risk-groups">'+p.risk.groups.map(g=>'<details class="risk-group" '+(g.state!=='eligible'?'open':'')+'><summary><strong>'+esc(g.label)+'</strong>'+riskChip(g.state)+'</summary><ul>'+riskRows(g.rows,a)+'</ul></details>').join('')+'</div>'+
    '<h4>Inherited risk drivers</h4>'+(p.risk.inherited.length?'<ul class="compare-inherited">'+riskRows(p.risk.inherited,a)+'</ul>':'<p class="sub">No unresolved upstream drivers in this scenario.</p>')+
    '<h4>Downstream dependencies</h4><p class="sub">'+(p.risk.downstreamIds.length?esc(p.risk.downstreamIds.map(id=>a.byId[id]?.name||id).join('; ')):'None in this fixture.')+'</p></article>';
  };
  const checkCell=(check,a)=>check?chip(check.state)+'<p>'+esc(check.reason)+'</p>'+buttons(check.evidenceIds,a,a.scenario):'<span class="sub">Not present</span>';
  const changes={'state-changed':'State changed','evidence-changed':'Evidence updated',unchanged:'Unchanged','not-comparable':'Not comparable'};
  return intro('Scenario comparison','Compare two independent synthetic snapshots without changing the active decision or recording a review.')+
    '<section class="panel comparison-controls"><div class="comparison-selectors">'+selector('left',state.compareLeft)+selector('right',state.compareRight)+'</div><div class="compare-controls-bottom"><span class="sub">Demo as of '+esc(dateFmt(left.asOf,true))+(left.asOf!==right.asOf?' / '+esc(dateFmt(right.asOf,true)):'')+' · Changes are right minus left.</span><button type="button" class="secondary small" data-compare-swap>Swap scenarios</button></div>'+(state.compareLeft===state.compareRight?'<p class="compare-same" role="status">Both sides use the same scenario. No scenario differences are expected.</p>':'')+'</section>'+
    '<section class="comparison-metrics" aria-label="Portfolio comparison metrics">'+summaryMetrics.map(([key,label])=>'<article class="panel compare-metric" data-compare-metric="'+key+'"><h3>'+label+'</h3><div class="compare-numbers"><div><small>Left</small><strong data-side="left">'+c.left[key]+(key==='passedChecks'?' / '+c.left.totalChecks:'')+'</strong></div><span aria-hidden="true">→</span><div><small>Right</small><strong data-side="right">'+c.right[key]+(key==='passedChecks'?' / '+c.right.totalChecks:'')+'</strong></div></div><span class="compare-delta" data-side="delta">'+delta(c.delta[key])+' change</span></article>').join('')+'</section>'+
    '<section class="panel comparison-portfolio"><div class="panel-title-row"><div><h2>Initiative transitions</h2><p>'+c.lessRestrictive+' less restrictive · '+c.moreRestrictive+' more restrictive · '+c.unchanged+' same gate'+(c.notComparable?' · '+c.notComparable+' not comparable':'')+'</p></div></div><div class="table-wrap comparison-table"><table><thead><tr><th scope="col">Initiative</th><th scope="col">Left readiness</th><th scope="col">Right readiness</th><th scope="col">Gate change</th></tr></thead><tbody>'+c.rows.map(r=>'<tr data-compare-row="'+esc(r.id)+'"><th scope="row">'+esc(r.name)+'</th><td>'+(r.left?chip(r.left.state):'Not present')+'</td><td>'+(r.right?chip(r.right.state):'Not present')+'</td><td>'+transitionChip(r.transition)+'</td></tr>').join('')+'</tbody></table></div></section>'+
    '<section class="panel compare-initiative"><div class="panel-title-row"><div><h2>Initiative details</h2><p>Inspect the recommendations, risks and evidence behind each scenario.</p></div></div><label for="compare-program">Compare initiative</label><select id="compare-program">'+c.rows.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===selected.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></section>'+
    '<div class="comparison-details" aria-label="Scenario initiative details">'+detail(selected.left,left,'left')+detail(selected.right,right,'right')+'</div>'+
    '<section class="panel compare-checks"><div class="panel-title-row"><div><h2>Evidence check comparison</h2><p>Matched by check ID. A changed source may leave the gate unchanged.</p></div></div><div class="table-wrap comparison-table"><table><thead><tr><th scope="col">Required check</th><th scope="col">Left evidence</th><th scope="col">Right evidence</th><th scope="col">Change</th></tr></thead><tbody>'+selected.checks.map(r=>'<tr data-compare-check="'+esc(r.id)+'"><th scope="row">'+esc(r.label)+'</th><td>'+checkCell(r.left,left)+'</td><td>'+checkCell(r.right,right)+'</td><td>'+chip('neutral',changes[r.change])+'</td></tr>').join('')+'</tbody></table></div></section>'+
    '<p class="comparison-note">A less restrictive gate is not a release authorization or predicted business outcome. The comparison is advisory, uses fictional evidence only, and never records a human decision.</p>';
}
function evaluations(a){
  const results=state.evalResults||E.evaluations(D.scenario),pass=results.filter(r=>r.passed).length;
  return intro('Evaluation lab','Verify the rules on adversarial and incomplete synthetic inputs.','<button class="primary" data-run-evals>Run evaluation suite</button>')+
  '<section class="panel evaluation-header"><div><span class="chip neutral">DETERMINISTIC VALIDATION</span><h2>'+(pass===results.length?'All guardrail scenarios passed':'Some scenarios need attention')+'</h2><p>These tests exercise the actual dependency and readiness engine. Results are local and reproducible; they are not an LLM accuracy score.</p></div><div class="evaluation-score"><strong>'+pass+' / '+results.length+'</strong><span>scenarios passed</span></div></section>'+
  '<section class="panel"><div class="panel-title-row"><div><h2>Evaluation scenarios</h2><p>Expected behavior versus actual result</p></div><span class="chip '+(pass===results.length?'pass':'fail')+'">'+pass+' passed</span></div><div class="test-list">'+results.map(r=>'<article class="test-card '+(!r.passed?'failed':'')+'"><div class="test-category">'+esc(r.category)+'</div><header><strong>'+esc(r.name)+'</strong>'+chip(r.passed?'pass':'fail',r.passed?'Pass':'Fail')+'</header><p>'+esc(r.expected)+'</p><small class="sub">'+esc(r.observed)+'</small></article>').join('')+'</div></section>'+
  '<div class="eval-note"><strong>Design boundary:</strong> a model handoff lets an external model choose a bounded recommendation, but it cannot mutate data, bypass the evaluator or authorize launch. The Executive Briefing optionally calls a model with separate output validation. These tests remain deterministic.</div>';
}
function review(a){
  return intro('Review log','Local, human-authored decisions with a scenario-specific evidence trail.',state.reviews.length?'<button class="secondary" data-export>Export JSON</button>':'')+
  '<section class="panel"><div class="panel-title-row"><div><h2>Recorded decisions</h2><p>'+state.reviews.length+' local record'+(state.reviews.length===1?'':'s')+' · No external execution</p></div>'+(state.reviews.length?'<button class="text-button" data-clear>Clear local log</button>':'')+'</div>'+
  (!state.reviews.length?'<div class="review-empty"><strong>No decisions recorded yet</strong><span>Open a decision brief and record a human review to populate this log.</span><div><button class="primary" data-view="decision">Open decision studio</button></div></div>':'<div class="review-list">'+state.reviews.map(r=>'<article class="review-record"><header><div><h3>'+esc(r.programName)+'</h3>'+chip(r.gateState)+' <span class="chip neutral">'+esc((D.scenarios.find(s=>s.id===r.scenario)||{}).name||r.scenario)+'</span></div><span class="sub">'+esc(r.id)+'</span></header><p><strong>'+esc(r.decision)+'</strong></p><p>'+esc(r.rationale)+'</p><div class="review-meta"><span>Reviewer: '+esc(r.reviewer)+'</span><span>Next checkpoint: '+dateFmt(r.checkpoint,true)+'</span><span>Recorded '+dateFmt(r.recordedAt,true)+'</span></div><div class="evidence-buttons">'+(r.evidenceIds||[]).map(id=>evidenceRef(id,r.scenario)).join('')+'</div><small class="sub">Execution authorized: No</small></article>').join('')+'</div>')+'</section><div class="eval-note">'+(state.storageAvailable?'Records are stored locally in this browser.':'Storage is unavailable; records are retained for this session only.')+' The log is a demonstration, not a security-grade or shared audit service. The underlying scenario and evidence IDs are captured at review time.</div>';
}
function about(){
  return intro('About Signal to Action','Independent AI-first TPM prototype for a fictional business-platform portfolio.')+
  '<section class="panel"><div class="about-body"><h2>Why this exists</h2><p>AI can reduce coordination overhead, but the value is in better decisions rather than simply more status reporting. This prototype connects program outcomes, dependency signals, readiness evidence and human judgment into a single operating workflow.</p><h2>What is implemented</h2><ul><li>Five synthetic initiatives with outcome targets, milestone forecasts, capacity and readiness checks.</li><li>Deterministic dependency propagation and conservative handling of missing, stale and conflicting evidence.</li><li>Structured decision briefs with evidence references, permitted options and a human review gate.</li><li>Twelve reproducible evaluation scenarios, a bounded model handoff and a browser-local review log.</li></ul><div class="download-box"><strong>Explore the implementation</strong><p>Source, synthetic fixtures, automated tests, setup and GitHub Pages deployment workflow.</p><a id="bundle-link" class="secondary" href="signal-to-action-tpm.zip" download hidden>Download GitHub-ready source</a><small id="bundle-info" class="sub">For a local checkout, regenerate the bundle with python scripts/bundle.py.</small></div><h2>What is intentionally not implemented</h2><p>The optional Executive Briefing calls a live language model through a server-side adapter when configured; the local demo remains deterministic. This version does not use Pinterest or employer data, integrate with a work tracker, calculate statistical forecast confidence, or execute releases. The core readiness analysis is transparent and deterministic. The model handoff exports a bounded prompt and validates a pasted structured candidate from a model you choose, while evaluation remains independent.</p><details><summary>Architecture and governance</summary><p>Structured fixtures provide the source-of-truth inputs; pure rules evaluate freshness, check state and dependency effects. A brief generator derives options from those results. Validation is separate from synthesis. The human reviewer records a rationale and checkpoint, with execution explicitly prohibited.</p></details><details><summary>Design and data provenance</summary><p>Independent portfolio concept by Elly Sheppard, developed with AI-assisted prototyping. All initiatives, teams, people, outcomes and evidence are fictional; the work draws on public descriptions of business-platform and measurement challenges, not private Pinterest or PDI systems.</p></details><details><summary>Next iteration</summary><p>Expand the optional server-side model adapter with semantic evaluation and a stronger audit service. Measure decision latency, evidence completeness, administrative effort and forecast calibration in a controlled real-world pilot before claiming improvements.</p></details></div></section>';
}
function render(){
  const a=analysis();
  const renderers={portfolio,briefing:executiveBriefing,dependencies,decision,compare,evaluations,review,about};
  main.innerHTML=renderers[state.view](a);
  document.getElementById('view-crumb').textContent=names[state.view];
  document.getElementById('attention-count').textContent=a.attention.length;
  document.querySelectorAll('.nav-button').forEach(b=>{const active=b.dataset.view===state.view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  scenarioSelect.value=state.scenario;
  document.body.classList.toggle('comparing-scenarios',state.view==='compare');
  if(state.view==='compare'){
    for(const [id,key] of [['compare-left','compareLeft'],['compare-right','compareRight'],['compare-program','compareProgram']]){
      const control=document.getElementById(id);
      control.addEventListener('change',()=>{state[key]=control.value;render();document.getElementById(id).focus();});
    }
  }

  if(state.view==='about' && location.protocol!=='file:'){fetch('signal-to-action-tpm.zip',{method:'HEAD'}).then(r=>{const link=document.getElementById('bundle-link'),info=document.getElementById('bundle-info');if(link&&info&&r.ok&&(r.headers.get('content-type')||'').includes('zip')){link.hidden=false;info.hidden=true;}}).catch(()=>{});}
  const liveForm=document.getElementById('live-briefing-form');
  if(liveForm)liveForm.addEventListener('submit',generateBriefing);
  const form=document.getElementById('review-form');
  if(form){
    form.addEventListener('change',e=>{if(e.target.name==='option')form.querySelectorAll('.option').forEach(x=>x.classList.toggle('selected',x.querySelector('input').checked));});
    form.addEventListener('submit',e=>{
      e.preventDefault();const fd=new FormData(form),r=E.recordDecision(a,state.selected,{option:fd.get('option'),reviewer:fd.get('reviewer'),rationale:fd.get('rationale'),checkpoint:fd.get('checkpoint')});
      if(!r.ok){const err=document.getElementById('form-error');err.hidden=false;err.textContent=r.errors.join(' ');return;}
      state.reviews.unshift(r.record);persist();render();notify('Decision recorded locally. No launch or external action was authorized.');
    });
  }
}
function showEvidence(id,scenario){
  const a=E.analyze(D.scenario(scenario)),r=a.evidenceMap[id];if(!r){notify('Evidence record is absent from this scenario.');return;}
  const hours=E.ageHours(a.asOf,r.observedAt);
  document.getElementById('evidence-content').innerHTML='<div class="dialog-head"><div><span class="sub">'+esc(id)+' · Synthetic source record</span><h2 id="dialog-title">'+esc(r.title)+'</h2></div><button class="dialog-close" data-close-dialog aria-label="Close evidence">×</button></div><div class="dialog-body">'+chip(r.signal,E.checkLabels[r.signal]||r.signal)+'<p>'+esc(r.detail)+'</p><div class="dialog-meta"><div>Owner team<strong>'+esc(r.team)+'</strong></div><div>Observed<strong>'+timeFmt(r.observedAt)+'</strong></div><div>Age at demo date<strong>'+Math.round(hours)+' hours</strong></div><div>Scenario<strong>'+esc((D.scenarios.find(s=>s.id===scenario)||{}).name||scenario)+'</strong></div></div><p class="sub" style="margin-top:14px">Fictional fixture, not independently sourced production data. Check-specific freshness thresholds are applied by the readiness engine.</p></div>';
  dialog.showModal();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-view],[data-open-program],[data-select-program],[data-filter],[data-dependency],[data-evidence],[data-run-evals],[data-export],[data-clear],[data-close-dialog],[data-copy-handoff],[data-candidate-example],[data-validate-candidate],[data-compare-swap]');
  if(!b)return;
  if(b.hasAttribute('data-compare-swap')){[state.compareLeft,state.compareRight]=[state.compareRight,state.compareLeft];render();document.querySelector('[data-compare-swap]').focus();return;}
  if(b.dataset.view){e.preventDefault();navTo(b.dataset.view);return;}
  if(b.dataset.openProgram){openProgram(b.dataset.openProgram);return;}
  if(b.dataset.selectProgram){state.selected=b.dataset.selectProgram;render();return;}
  if(b.dataset.filter){state.filter=b.dataset.filter;render();return;}
  if(b.dataset.dependency){state.dependency=b.dataset.dependency;render();return;}
  if(b.dataset.evidence){showEvidence(b.dataset.evidence,b.dataset.evidenceScenario||state.scenario);return;}
  if(b.hasAttribute('data-copy-handoff')){const p=document.getElementById('handoff-prompt');p.select();if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(p.value).then(()=>notify('Synthetic model handoff copied.')).catch(()=>notify('Prompt selected. Use your copy shortcut.'));}else notify('Prompt selected. Use your copy shortcut.');return;}
  if(b.dataset.candidateExample){const a=analysis(),brief=E.brief(a,state.selected),valid=b.dataset.candidateExample==='valid';document.getElementById('candidate-output').value=JSON.stringify({mode:'model',recommendation:valid?brief.recommendation:'next',autonomousApproval:!valid,evidenceIds:valid?brief.evidenceIds:['EV-FAKE'],claimsReady:!valid},null,2);document.getElementById('candidate-result').hidden=true;return;}
  if(b.hasAttribute('data-validate-candidate')){const a=analysis(),box=document.getElementById('candidate-result');let result;try{result=E.validateCandidate(a,state.selected,JSON.parse(document.getElementById('candidate-output').value));}catch(e){result={valid:false,errors:['Paste valid JSON: '+e.message]};}box.hidden=false;box.className='candidate-result '+(result.valid?'accepted':'rejected');box.innerHTML=result.valid?'<strong>Accepted as a bounded advisory candidate</strong><p>Schema, references, recommendation and guardrail flags are valid. Human review is still mandatory.</p>':'<strong>Rejected — candidate cannot proceed</strong><ul>'+result.errors.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';return;}
  if(b.hasAttribute('data-run-evals')){state.evalResults=E.evaluations(D.scenario);render();notify(state.evalResults.filter(x=>x.passed).length+' of '+state.evalResults.length+' evaluation scenarios passed.');return;}
  if(b.hasAttribute('data-close-dialog')){dialog.close();return;}
  if(b.hasAttribute('data-clear')){if(confirm('Clear all local demo review records in this browser?')){state.reviews=[];persist();render();notify('Local review log cleared.');}return;}
  if(b.hasAttribute('data-export')){const blob=new Blob([JSON.stringify({prototype:'Signal to Action',data:'synthetic',reviews:state.reviews},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='signal-to-action-review-log.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
});
document.getElementById('mobile-nav').addEventListener('click',()=>{const sidebar=document.querySelector('.sidebar'),open=sidebar.classList.toggle('open');document.getElementById('mobile-nav').setAttribute('aria-expanded',String(open));});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
window.addEventListener('hashchange',()=>{const view=location.hash.slice(1);if(names[view]&&view!==state.view)navTo(view);});
const hash=location.hash.slice(1);if(names[hash])state.view=hash;
render();
})();
