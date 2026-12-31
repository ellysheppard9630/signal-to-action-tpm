import D from '../data.js';
import E from '../engine.js';
import B from '../briefing.js';

const MAX_REQUEST_BYTES=512;
const PROVIDER_URL='https://api.openai.com/v1/responses';
const enc=new TextEncoder();

function headers(origin){
  return {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin',
    'X-Content-Type-Options':'nosniff',...(origin?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'600'}:{})};
}
const json=(status,body,origin)=>new Response(JSON.stringify(body),{status,headers:headers(origin)});
async function constantTimeEqual(a,b){
  const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))]);
  const aa=new Uint8Array(x),bb=new Uint8Array(y);let diff=0;
  for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];
  return diff===0;
}
async function readInput(request){
  if(!request.body)throw new Error('no body');
  const reader=request.body.getReader();const decoder=new TextDecoder();let bytes=0,raw='';
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>MAX_REQUEST_BYTES){await reader.cancel();throw new Error('too large');}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();return JSON.parse(raw);
  }finally{reader.releaseLock();}
}
export async function handle(request,env,fetchModel=fetch){
  const origin=request.headers.get('Origin')||'';
  const origins=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!origins.includes(origin))return json(403,{error:'Origin not allowed.'});
  const deny=(status,error)=>json(status,{error},origin);
  if(new URL(request.url).pathname!=='/api/briefing')return deny(404,'Not found.');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:headers(origin)});
  if(request.method!=='POST')return deny(405,'Use POST.');
  if(!env.OPENAI_API_KEY||typeof env.BRIEFING_ACCESS_CODE!=='string'||env.BRIEFING_ACCESS_CODE.length<24||!env.ATTEMPT_LIMITER||!env.GENERATION_LIMITER)return deny(503,'Live briefing is not configured.');
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return deny(415,'Expected application/json.');
  try{
    const {success}=await env.ATTEMPT_LIMITER.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});
    if(!success)return deny(429,'Too many attempts. Try again in a minute.');
    const auth=request.headers.get('Authorization')||'';
    if(!auth.startsWith('Bearer ')||auth.length>300||!(await constantTimeEqual(auth.slice(7),env.BRIEFING_ACCESS_CODE)))return deny(401,'Invalid briefing access code.');
    let input;
    try{input=await readInput(request);}catch{return deny(400,'Invalid or oversized request.');}
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==2||!D.scenarios.some(s=>s.id===input.scenario)||typeof input.snapshotId!=='string')return deny(400,'Only a known synthetic scenario and snapshot ID are accepted.');
    const s=B.snapshot(E.analyze(D.scenario(input.scenario)),E);
    if(input.snapshotId!==s.snapshotId)return deny(409,'Frontend and briefing service snapshots differ. Refresh or redeploy both.');
    const quota=await env.GENERATION_LIMITER.limit({key:'all-live-generations'});
    if(!quota.success)return deny(429,'Live generation is busy. Try again in a minute.');
    const model=env.OPENAI_MODEL||'gpt-6.1-terra';
    const response=await fetchModel(PROVIDER_URL,{method:'POST',headers:{'Authorization':'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model,store:false,instructions:B.prompt(s),input:JSON.stringify(s),max_output_tokens:1800,reasoning:{effort:'low'},text:{format:{type:'json_schema',name:'executive_briefing',strict:true,schema:B.schema}}}),
      signal:AbortSignal.timeout(50000)});
    if(!response.ok)return deny(502,'Model service declined the request. No live briefing was produced.');
    const result=await response.json();
    if(result.status!=='completed'||!Array.isArray(result.output))return deny(502,'Model response was incomplete.');
    const parts=result.output.filter(o=>o.type==='message').flatMap(o=>Array.isArray(o.content)?o.content:[]);
    if(parts.some(p=>p.type==='refusal'))return deny(502,'Model did not produce a briefing.');
    const texts=parts.filter(p=>p.type==='output_text');
    if(texts.length!==1)return deny(502,'Model did not produce one structured briefing.');
    let briefing;
    try{briefing=JSON.parse(texts[0].text);}catch{return deny(502,'Model response was not valid JSON.');}
    if(!B.validate(s,briefing).valid)return deny(502,'Model response failed independent evidence or priority validation.');
    return json(200,{mode:'live',scenario:s.scenario,snapshotId:s.snapshotId,generatedAt:new Date().toISOString(),model:typeof result.model==='string'?result.model:model,briefing},origin);
  }catch{
    // Never log upstream bodies, authorization headers, access codes or provider keys.
    return deny(502,'Live briefing unavailable. The local demo remains available.');
  }
}
export default {fetch(request,env){return handle(request,env);}};
