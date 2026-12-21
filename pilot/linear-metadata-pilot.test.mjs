import {beginLinearMcp,finishLinearMcp} from "./linear-metadata-pilot.mjs";
// Linear read-only MCP authentication pilot; server only. Caller validates Origin/session.
const HOME="https://tumlio.wholewren.com";
const CLIENT=HOME+"/oauth/linear/client.json";
const CALLBACK=HOME+"/oauth/linear/verify/";
const HOST="https://mcp.linear.app";
const RESOURCE=HOST+"/mcp/readonly";
const VERSION="2025-11-25";
const E=new TextEncoder();

import assert from "node:assert/strict";
const owner="12345678-1234-1234-1234-123456789abc", rows=new Map();
let trace=[], profile={scope:"read", token_type:"Bearer",access_token:"fixture-access-token",refresh_token:"fixture-refresh-token",expires_in:3600}, revokeStatus=200;
const DB={prepare:sql=>({run:async()=>{},bind:(...a)=>({run:async()=>{},first:async()=>{
 if(sql.startsWith("INSERT")){if([...rows.values()].some(x=>x[0]===a[1]))return null;rows.set(a[0],[a[1],a[2]]);return {state_hash:a[0]};}
 const row=rows.get(a[0]);if(!row||row[0]!==a[1]||row[1]<a[2])return null;rows.delete(a[0]);return {state_hash:a[0]};
}})})};
const env={HOME_OPERATOR_ID:owner,LINEAR_MCP_ENABLED:"yes",LINEAR_MCP_STATE_KEY:"n".repeat(48),DB};
const network=async(url,opt)=>{
 trace.push([url,opt]);assert.equal(opt.redirect,"error");
 if(url.endsWith("/token")){
  const f=new URLSearchParams(opt.body);
  if(f.has("code")){assert.equal(f.get("resource"),RESOURCE);assert.equal(f.get("client_id"),CLIENT);return Response.json(profile);}
  assert.ok(f.get("token_type_hint").endsWith("_token"));return new Response(null,{status:revokeStatus});
 }
 assert.equal(url,RESOURCE);
 const m=JSON.parse(opt.body);assert.ok(["initialize","notifications/initialized","tools/list"].includes(m.method));
 if(m.method==="notifications/initialized")return new Response(null,{status:202});
 const result=m.method==="initialize"?{protocolVersion:VERSION,capabilities:{tools:{}}}:{tools:[{name:"get_issue",description:"untrusted"}]};
 return Response.json({jsonrpc:"2.0",id:m.id,result});
};
const start=()=>beginLinearMcp(env,owner,{confirmed:true,input:RESOURCE});
const finish=(state,over={})=>finishLinearMcp(env,owner,{state,code:"fixture-code",iss:HOST,network,...over});
await assert.rejects(beginLinearMcp(env,owner,{confirmed:false,input:RESOURCE}));
await assert.rejects(beginLinearMcp(env,owner,{confirmed:true,input:HOST+"/mcp"}));
let first=new URL((await start()).authorizationUrl);assert.equal(first.searchParams.get("scope"),"read");
await assert.rejects(start(),/already pending/);
let state=first.searchParams.get("state");
await assert.rejects(finish(state,{iss:"https://example.org"}));
assert.equal(trace.length,0);
const out=await finish(state);assert.deepEqual(out,{verified:true,scope:"read",advertisedTools:1,cleanupConfirmed:true,workspaceDataRead:false});
assert.equal(trace.length,6);await assert.rejects(finish(state));
state=new URL((await start()).authorizationUrl).searchParams.get("state");trace=[];profile={...profile,scope:"read write"};
await assert.rejects(finish(state));assert.equal(trace.length,3);
state=new URL((await start()).authorizationUrl).searchParams.get("state");profile={...profile,scope:"read"};revokeStatus=400;
await assert.rejects(finish(state),/cleanup/);
console.log("Linear consent gating, replay, scope, fixed MCP methods, cleanup and failure tests passed.");
