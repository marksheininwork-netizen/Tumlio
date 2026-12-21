
import assert from 'node:assert/strict';
import {homeEntry} from './home-bridge.worker.mjs';
const uid='12345678-1234-1234-1234-123456789abc', site='https://tumlio.wholewren.com';
const req=(value,o=site)=>new Request('https://worker.example/api/home-chat/browser-check',{method:'POST',headers:{origin:o,authorization:'Bearer '+'x'.repeat(40),'content-type':'application/json'},body:JSON.stringify(value)});
const net=async()=>Response.json({id:uid,email_confirmed_at:'confirmed'});
let calls=0;
const env={HOME_OPERATOR_ID:uid,SUPABASE_PUBLISHABLE_KEY:'fixture',PILOT_TOKEN:'fixture',DB:{prepare:()=>({run:async()=>{},bind:()=>({first:async()=>({attempts:1})})})},WEB_BROWSER:{quickAction:async(method,o)=>{calls++;assert.equal(o.url,'https://wholewren.com/');assert.equal(o.browser,'kitesurf');assert.ok(new RegExp(o.allowRequestPattern[0]).test(o.url));return Response.json({result:'<html><title>Wholewren</title></html>',meta:{status:200}});}}};
assert.equal((await homeEntry(req({site:'wholewren'},'https://unknown.example'),env,{},net)).status,403);
assert.equal((await homeEntry(req({site:'https://unknown.example/'}),env,{},net)).status,400);
assert.deepEqual(await (await homeEntry(req({site:'wholewren',url:'https://not-approved.example'}),env,{},net)).json(),{title:'Wholewren',status:200,engine:'Cloudflare Kitesurf'});
assert.equal(calls,1);console.log('Cloud browser: origin, site allowlist, and verified result passed.');
