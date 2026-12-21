import assert from 'node:assert/strict';
import {PROVIDERS} from './provider-catalog.mjs';
import {homeApi} from './home-api.mjs';
const origin='https://pilot.example',uuid='06d2a55c-f1b4-45f6-8c43-8045af10e000';
const call=(path,env={},options={})=>homeApi(new Request(origin+'/api/home-chat/'+path,{
 method:options.data?'POST':'GET',headers:{...(options.data?{origin:options.from||origin,'content-type':'application/json'}:{}),...(options.token?{authorization:'Bearer '+options.token}:{})},...(options.data?{body:JSON.stringify(options.data)}:{})
}),env,options.net);
assert.equal(PROVIDERS.length,12);assert.equal(new Set(PROVIDERS.map(x=>x.id)).size,12);
const data={id:uuid,thread:uuid,provider:'cloudflare',message:'Fictional bakery'};
const demo={HOME_MODE:'demo'};const noNet=()=>{throw Error('Unexpected network request');};
let r=await call('config',demo,{net:noNet});assert.equal((await r.json()).mode,'demo');
r=await call('message',demo,{data,net:noNet});assert.equal(r.status,200);assert.ok((await r.json()).sample.title);
r=await call('message',demo,{data:{...data,provider:'groq'},net:noNet});assert.equal(r.status,409);
r=await call('message',demo,{data,from:'https://wrong.example',net:noNet});assert.equal(r.status,403);
r=await call('message',demo,{data:{...data,message:'x'.repeat(10001)},net:noNet});assert.equal(r.status,400);
r=await call('message',{}, {data,net:noNet});assert.equal(r.status,403);
const args={HOME_MODE:'pilot',HOME_OPERATOR_ID:uuid,HOME_ALLOWED_ORIGIN:origin,SUPABASE_PUBLISHABLE_KEY:'test-public',PILOT_TOKEN:'test-server-only'};
const token='a'.repeat(64);let urls=[];
const mock=async(u,o)=>{urls.push(u);if(u.includes('/auth/v1/user'))return Response.json({id:uuid,email_confirmed_at:'confirmed'});
 assert.equal(o.headers.authorization,'Bearer test-server-only');assert.equal(JSON.parse(o.body).message,'Fictional bakery');
 return Response.json({status:'queued'},{status:202});};
r=await call('message',args,{data,net:mock});assert.equal(r.status,403);assert.equal(urls.length,0);
r=await call('message',args,{data,token,net:async()=>Response.json({id:crypto.randomUUID(),email_confirmed_at:'confirmed'})});assert.equal(r.status,403);
r=await call('message',args,{data,token,net:mock});assert.equal(r.status,202);assert.equal(urls.length,2);
assert.ok(urls[0].includes('supabase.co'));assert.ok(urls[1].includes('tumlio-planner-pilot.'));
console.log('Passed: 12 unique providers, sample, no guest forwarding, provider lock, origin, size, allowlisted session, and server-side credentials.');