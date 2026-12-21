
import {test} from 'node:test';
import {homeEntry,blFreePlan} from './home-bridge.worker.mjs';
import assert from 'node:assert/strict';
const site="https://tumlio.wholewren.com",id="12345678-1234-1234-1234-123456789abc", fake="synthetic-key-for-unit-tests-only";
const req=(patch={},origin=site)=>new Request("https://worker.example/api/home-chat/browserless",{method:"POST",headers:{origin,authorization:"Bearer "+"a".repeat(40),"content-type":"application/json"},body:JSON.stringify({key:fake,action:"verify",adultFree:true,...patch})});
async function exercise({request=req(),plan={name:"Free"},allow=true,user=id}={}){
 const calls=[];
 const env={SUPABASE_PUBLISHABLE_KEY:"fixture",HOME_OPERATOR_ID:"aaaaaaaa-1111-2222-3333-444444444444",DB:{prepare:()=>({run:async()=>{},bind:(uid)=>{assert.equal(uid,user);return {first:async()=>allow?{attempts:1}:null};}})}};
 const r=await homeEntry(request,env,{},async(url,o)=>{
  if(url.endsWith("/auth/v1/user"))return Response.json({id:user,email_confirmed_at:"yes"});
  assert.equal(url,"https://mcp.browserless.io/mcp");assert.equal(o.headers.authorization,"Bearer "+fake);assert.equal(o.redirect,"manual");
  const p=JSON.parse(o.body);calls.push(p);
  if(p.method==="notifications/initialized")return new Response(null,{status:202});
  let result;
  if(p.method==="initialize")result={protocolVersion:"2025-03-26"};
  else if(p.params.name==="browserless_account")result={content:[{type:"text",text:JSON.stringify({subscription:{plan}})}]};
  else {assert.equal(p.params.name,"browserless_function");assert.deepEqual(p.params.arguments.context,{url:"https://wholewren.com/"});assert.ok(!JSON.stringify(p).includes(fake));result={content:[{type:"text",text:JSON.stringify({url:"https://wholewren.com/",status:200,title:"Wholewren"})}]};}
  const out={jsonrpc:"2.0",id:p.id,result};return p.method==="initialize"?new Response("event: message\ndata: "+JSON.stringify(out)+"\n\n",{headers:{"content-type":"text/event-stream"}}):Response.json(out);
 });
 return {status:r.status,payload:await r.json(),calls};
}
test("a confirmed non-owner uses their own allowance; verify alone does not run",async()=>{const r=await exercise();assert.equal(r.status,200);assert.deepEqual(r.payload,{plan:"Free"});assert.equal(r.calls.length,3);});
test("paid, unverifiable and conflicting plans never launch a browser",async()=>{for(const plan of [{name:"Starter"},{name:"Free",slug:"pro"},{name:""},null]){const r=await exercise({plan,request:req({action:"run",site:"wholewren"})});assert.equal(r.status,409);assert.equal(r.calls.length,3);}});
test("Free run ignores injected URLs and code and returns only approved public page",async()=>{const r=await exercise({request:req({action:"run",site:"wholewren",url:"https://other.invalid/",code:"untrusted"})});assert.equal(r.status,200);assert.deepEqual(r.payload,{url:"https://wholewren.com/",status:200,title:"Wholewren",engine:"Personal Browserless"});assert.equal(r.calls.length,4);});
test("cross-origin, unauthorized, invalid targets, absent attestation and throttled users never call Browserless",async()=>{for(const opts of [{request:req({},"https://other.invalid")},{user:"unknown"},{request:req({action:"run",site:"constructor"})},{request:req({adultFree:false})},{allow:false}]){const r=await exercise(opts);assert.equal(r.calls.length,0);assert.ok(r.status>=400);}});
test("billing display text requires an explicit Free plan",()=>{assert.equal(blFreePlan({content:[{type:"text",text:"**Plan:** Free\nUnits: 1000"}]}),true);assert.equal(blFreePlan({structuredContent:{units:1000,monthlyPrice:0}}),false);});
