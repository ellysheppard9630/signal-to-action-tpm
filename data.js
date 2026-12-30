/* Signal to Action — wholly fictional fixtures; no employer or platform data. */
(function (root, factory) {
  const data = factory();
  if (typeof module === 'object' && module.exports) module.exports = data;
  else root.SignalData = data;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const AS_OF = '2027-01-11T16:00:00Z';
  const source = (id,title,team,date,signal,detail) => ({id,title,team,observedAt:date,signal,detail});
  const evidence = [
    source('EV-101','Assistant evaluation run','AI Enablement','2027-01-10T18:00:00Z','pass','121 of 125 scripted requests met the fixture acceptance bar (≥ 95%). No unresolved critical safety cases.'),
    source('EV-102','Pilot operations walkthrough','Merchant Experience','2027-01-11T09:00:00Z','pass','Pilot onboarding, escalation and operator feedback routes have named owners.'),
    source('EV-201','Campaign workflow regression','Campaign Platform','2027-01-10T14:00:00Z','pass','All 42 scripted campaign creation and pause cases passed in the synthetic test record.'),
    source('EV-202','Campaign capacity snapshot','Campaign Platform','2027-01-11T10:00:00Z','pass','5.5 available person-weeks against 4.0 planned for the pilot checkpoint.'),
    source('EV-301','Partner integration contract review','Partner Platform','2027-01-10T15:00:00Z','pass','Read-only reporting endpoints passed contract checks; partner access is scoped to approved fixtures.'),
    source('EV-302','Partner capacity snapshot','Partner Platform','2027-01-07T10:00:00Z','pass','4.0 available person-weeks against 3.5 planned. Snapshot is older than the 48-hour review threshold.'),
    source('EV-303','Partner permission checklist','Partner Platform','2027-01-10T16:00:00Z','pass','Sandbox permissions and audit logging verified for limited, read-only internal testing.'),
    source('EV-401','Creative suitability review','Discovery Experience','2027-01-08T15:00:00Z','pass','Creative suitability review complete for the initial synthetic asset set.'),
    source('EV-402','Experiment owner confirmation','Discovery Experience','2027-01-11T12:00:00Z','pass','Experiment owner, review date and rollback owner documented.'),
    source('EV-501','Attribution reconciliation','Measurement Infrastructure','2027-01-11T11:00:00Z','fail','Event match rate is 96.8% against a required 99.0% threshold. Unresolved attribution discrepancy affects downstream reporting.'),
    source('EV-502','Measurement rollback drill','Measurement Infrastructure','2027-01-10T14:00:00Z','pass','Rollback procedure tested in synthetic staging. Monitoring and rollback owners assigned.'),
    source('EV-503','Measurement capacity snapshot','Measurement Infrastructure','2027-01-11T09:00:00Z','pass','3.5 available person-weeks against 3.0 planned; evidence reviewed for this checkpoint.')
  ];
  const check=(id,label,ids,maxAgeHours=168) => ({id,label,evidenceIds:ids,maxAgeHours});
  const programs = [
    {id:'assistant',code:'PRG-01',name:'Merchant guidance assistant',short:'Merchant assistant',team:'AI Enablement',owner:'Jordan Kim',color:'violet',objective:'Help merchants create a campaign with less manual effort',metric:{label:'Median setup time',current:'26 min',target:'18 min',baseline:'30 min'},milestone:{label:'Guided pilot review',date:'2027-01-21',forecast:['2027-01-19','2027-01-22']},capacity:{available:4.5,planned:4},dependencies:[],checks:[check('A1','Evaluation quality threshold',['EV-101']),check('A2','Pilot operations readiness',['EV-102'])]},
    {id:'campaign',code:'PRG-02',name:'Campaign automation',short:'Campaign automation',team:'Campaign Platform',owner:'Maya Chen',color:'orange',objective:'Increase successful campaign activation',metric:{label:'Activation success',current:'93%',target:'96%',baseline:'92%'},milestone:{label:'Limited automation pilot',date:'2027-01-20',forecast:['2027-01-18','2027-01-25']},capacity:{available:5.5,planned:4},dependencies:['measurement'],checks:[check('C1','Workflow regression',['EV-201']),check('C2','Capacity data freshness',['EV-202'],48)]},
    {id:'integration',code:'PRG-03',name:'Advertiser tools integration',short:'Advertiser integration',team:'Partner Platform',owner:'Alex Rivera',color:'blue',objective:'Enable three pilot partners to access reliable campaign insights',metric:{label:'Pilot partners ready',current:'2 of 3',target:'3 of 3',baseline:'0 of 3'},milestone:{label:'Partner pilot launch',date:'2027-01-15',forecast:['2027-01-15','2027-01-22']},capacity:{available:4,planned:3.5},dependencies:['measurement'],checks:[check('I1','API contract review',['EV-301']),check('I2','Capacity data freshness',['EV-302'],48),check('I3','Partner access safeguards',['EV-303'])]},
    {id:'discovery',code:'PRG-04',name:'Visual discovery ads',short:'Visual discovery ads',team:'Discovery Experience',owner:'Sam Patel',color:'pink',objective:'Improve relevance and qualified engagement in visual discovery',metric:{label:'Qualified engagement',current:'4.2%',target:'4.8%',baseline:'4.0%'},milestone:{label:'Experiment design review',date:'2027-01-22',forecast:['2027-01-20','2027-01-25']},capacity:{available:5,planned:4.5},dependencies:[],checks:[check('V1','Creative suitability',['EV-401']),check('V2','Experiment ownership',['EV-402'])]},
    {id:'measurement',code:'PRG-05',name:'Attribution & measurement reliability',short:'Measurement',team:'Measurement Infrastructure',owner:'Robin Diaz',color:'teal',objective:'Provide reliable conversion and attribution data to downstream tools',metric:{label:'Event match rate',current:'96.8%',target:'99.0%',baseline:'96.0%'},milestone:{label:'Attribution quality gate',date:'2027-01-12',forecast:['2027-01-13','2027-01-19']},capacity:{available:3.5,planned:3},dependencies:[],checks:[check('M1','Attribution reconciliation',['EV-501'],48),check('M2','Rollback readiness',['EV-502']),check('M3','Capacity data freshness',['EV-503'],48)]}
  ];
  const scenarios = [
    {id:'baseline',name:'Blocked measurement',description:'The measurement gate fails and partner capacity evidence is stale.'},
    {id:'missing',name:'Missing evidence',description:'Attribution evidence is absent. Readiness must remain unknown, not pass.'},
    {id:'conflict',name:'Conflicting evidence',description:'Two equally recent attribution records disagree; a human must reconcile them.'},
    {id:'cleared',name:'Resolved & refreshed',description:'Attribution now passes and partner capacity is current; eligible for human review.'}
  ];
  function scenario(id='baseline'){
    const dataset=JSON.parse(JSON.stringify({asOf:AS_OF,programs,evidence,scenario:id}));
    const m=dataset.programs.find(p=>p.id==='measurement');
    const ev=dataset.evidence.find(e=>e.id==='EV-501');
    if(id==='missing') {dataset.evidence=dataset.evidence.filter(e=>e.id!=='EV-501');m.metric.current='Unknown';}
    if(id==='conflict') {
      m.checks[0].evidenceIds.push('EV-504');
      dataset.evidence.push(source('EV-504','Conflicting reconciliation report','Measurement Infrastructure','2027-01-11T11:30:00Z','pass','A second synthetic report shows 99.2% event match rate. It conflicts with EV-501 and requires reconciliation.'));
      m.metric.current='Conflicting';
    }
    if(id==='cleared'){
      ev.signal='pass';ev.observedAt='2027-01-11T14:00:00Z';ev.detail='Synthetic remediation verified: 99.3% event match rate against the required 99.0% threshold.';
      m.metric.current='99.3%';m.milestone.forecast=['2027-01-12','2027-01-12'];
      const capacity=dataset.evidence.find(e=>e.id==='EV-302');capacity.observedAt='2027-01-11T14:00:00Z';capacity.detail='Fresh capacity snapshot confirms 4.0 available person-weeks against 3.5 planned.';
    }
    return dataset;
  }
  return {scenario,scenarios,AS_OF};
});
