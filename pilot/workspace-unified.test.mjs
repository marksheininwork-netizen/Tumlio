import assert from "node:assert/strict";
import {approvedScopeSet,GOOGLE_WORKSPACE_SCOPES} from "./workspace-bundle.mjs";
import {beginGoogleConnection,finishGoogleConnection,googleConnectionRoute,withWorkspaceAccess} from "./workspace-connection.mjs";
import {workspaceRequest} from "./workspace-tools.mjs";
const u="00000000-0000-0000-0000-111111111111",other="00000000-0000-0000-0000-222222222222";
const map=new Map(), vault=new Map();
const DB={prepare(sql){function perform([uid,a,b,c]){
 if(sql.startsWith("CREATE"))return {};
 if(sql.startsWith("INSERT INTO workspace_auth_v2")){map.set(uid,{state:a,verifier:b,expires:c});return {};}
 if(sql.startsWith("DELETE FROM workspace_auth_v2")){const x=map.get(uid);if(x?.state===a&&x.expires>b){map.delete(uid);return x;}return null;}
 if(sql.startsWith("INSERT INTO workspace_vault_v2")){vault.set(uid,{iv:a,ciphertext:b,linked_at:c});return {};}
 if(sql.startsWith("SELECT iv"))return vault.get(uid);
 if(sql.startsWith("DELETE FROM workspace_vault_v2"))return {meta:{changes:vault.get(uid)?.ciphertext===a&&vault.delete(uid)?1:0}};
 throw Error(sql);
 }return {run:async()=>perform([]),bind:(...args)=>({first:async()=>perform(args),run:async()=>perform(args)})};}};
const env={GWS_UNIFIED_REVIEWED:"yes",GWS_OAUTH_CLIENT_ID:"fixture-client",GWS_OAUTH_CLIENT_SECRET:"fixture-secret",GWS_VAULT_KEY:btoa("x".repeat(32)),DB};
assert.throws(()=>approvedScopeSet({}),/not live/);
assert.equal(GOOGLE_WORKSPACE_SCOPES.length,5);
const url=new URL((await beginGoogleConnection(u,env)).authorizeUrl);
assert.equal(url.origin,"https://accounts.google.com");assert.equal(url.searchParams.get("access_type"),"offline");
assert.equal(url.searchParams.get("code_challenge_method"),"S256");assert.equal(url.searchParams.get("code_challenge").length,43);
const body={state:url.searchParams.get("state"),code:"fixture-google-auth-code"};
let calls=0;
const network=async (url,{body:params})=>{
 calls++;
 if(url.endsWith("/revoke")){assert.equal(params.get("token"),"fixture-refresh-token");return new Response(null,{status:200});}
 if(params.get("grant_type")==="authorization_code"){assert.equal(params.get("code_verifier").length,43);return Response.json({scope:GOOGLE_WORKSPACE_SCOPES.join(" "),access_token:"fixture-access",refresh_token:"fixture-refresh-token"});}
 assert.equal(params.get("refresh_token"),"fixture-refresh-token");return Response.json({access_token:"fixture-renewed-access"});
};
await assert.rejects(finishGoogleConnection(other,env,body,network),/expired/);
assert.equal(calls,0);
assert.deepEqual(await finishGoogleConnection(u,env,body,network),{connected:true});
assert.ok(!JSON.stringify(vault.get(u)).includes("fixture-refresh-token"));
await assert.rejects(finishGoogleConnection(u,env,body,network),/expired/);
assert.equal(await withWorkspaceAccess(u,env,token=>token==="fixture-renewed-access",network),true);
assert.equal((await googleConnectionRoute({operation:"status",uid:other,env,network})).connected,false);
assert.deepEqual(await googleConnectionRoute({operation:"disconnect",uid:u,env,network}),{connected:false});
await assert.rejects(withWorkspaceAccess(u,env,()=>true,network),/Connect Google/);
assert.equal(calls,3);
const newUrl=new URL((await beginGoogleConnection(u,env)).authorizeUrl);
await assert.rejects(finishGoogleConnection(u,env,{...body,state:newUrl.searchParams.get("state")},async()=>Response.json({access_token:"x",refresh_token:"rejected-token",scope:GOOGLE_WORKSPACE_SCOPES[0]})),/reviewed scope set/);
assert.equal(vault.has(u),false);
assert.equal(workspaceRequest({kind:"calendarRead",start:"2027-01-01",end:"2027-01-08"}).name,"list_events");
assert.throws(()=>workspaceRequest({kind:"calendarRead",start:"2027-01-01",end:"2027-03-01"}),/32 days/);
assert.throws(()=>workspaceRequest({kind:"sendGmail"}),/approved Google action/);
console.log("Passed: feature gate, combined consent, account binding, replay, encrypted storage, refresh, disconnect, partial consent, Calendar bounds and Gmail-send exclusion.");
