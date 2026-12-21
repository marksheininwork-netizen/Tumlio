import assert from 'node:assert/strict';
import {test} from 'node:test';
import {homeEntry} from './home-bridge.worker.mjs';
const origin='https://tumlio.wholewren.com', api='https://worker.example/api/home-chat/personal';
const uid='12345678-1234-1234-1234-123456789abc';
const env={HOME_OPERATOR_ID:uid,SUPABASE_PUBLISHABLE_KEY:'fixture',PILOT_TOKEN:'fixture'};
const fake='sk-or-fixture-fake-key-1234567890';
const run=async (patch={},originValue=origin,{authorized=true,upstream=200,verb='POST'}={})=>{
 let calls=[];
 const r=await homeEntry(new Request(api,{method:verb,headers:{origin:originValue,authorization:'Bearer '+ 'x'.repeat(40),'content-type':'application/json'},...(verb==='POST'?{body:JSON.stringify({provider:'openrouter',key:fake,message:'fictional prompt',...patch})}:{})}),env,{},async(url,opts)=>{
  calls.push([url,opts]);
  if(url.endsWith('/auth/v1/user'))return Response.json({id:authorized?uid:'different',email_confirmed_at:'confirmed'});
  return Response.json({choices:[{message:{content:'test reply'}}],secret:'provider diagnostic'},{status:upstream});
 });
 return {status:r.status,headers:r.headers,v:await r.json(),calls};
};
test('OpenRouter sends exactly one free-only provider request and returns text only',async()=>{
 const r=await run({model:'paid',url:'https://other.invalid'});
 assert.equal(r.status,200);assert.deepEqual(r.v,{answer:'test reply'});
 const [u,o]=r.calls[1];assert.equal(u,'https://openrouter.ai/api/v1/chat/completions');assert.equal(o.headers.authorization,'Bearer '+fake);assert.equal(o.redirect,'manual');
 const p=JSON.parse(o.body);assert.equal(p.model,'openrouter/free');assert.deepEqual(p.provider.max_price,{prompt:0,completion:0});assert.equal(p.provider.data_collection,'deny');assert.ok(!o.body.includes(fake));assert.equal(r.headers.get('cache-control'),'no-store');
});
test('Reject origin, wrong user, arbitrary provider and key mixups',async()=>{
 const results=await Promise.all([run({},'https://other.invalid'),run({},origin,{authorized:false}),run({provider:'constructor'}),run({provider:'openai',billingAccepted:true})]);
 assert.deepEqual(results.map(r=>r.status),[403,403,400,400]);assert.deepEqual(results.map(r=>r.calls.length),[0,1,1,1]);
});
test('OpenAI requires explicit cost consent and never forwards another provider key',async()=>{
 const key='sk-proj-fixture-fake-key-1234567890';const no=await run({provider:'openai',key});assert.equal(no.calls.length,1);assert.equal(no.status,400);
 const yes=await run({provider:'openai',key,billingAccepted:true});assert.equal(yes.status,200);assert.equal(yes.calls[1][0],'https://api.openai.com/v1/chat/completions');assert.equal(JSON.parse(yes.calls[1][1].body).store,false);
});
test('Provider errors are sanitized and never cause a fallback',async()=>{
 for(const [upstream,status] of [[401,403],[402,429],[429,429],[302,502],[500,502]]){const r=await run({},origin,{upstream});assert.equal(r.status,status);assert.equal(r.calls.length,2);assert.ok(!JSON.stringify(r.v).includes(fake));}
});
