import {makeMcpOAuthHandoff} from "./mcp-oauth-handoff.mjs";

import assert from "node:assert/strict";
const digest=async v=>Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))).toString("base64url");
const provider={id:"synthetic",issuer:"https://identity.example",authorize:"https://identity.example/authorize",token:"https://identity.example/token",clientId:"https://tumlio.example/client.json",redirect:"https://tumlio.example/oauth/callback",resource:"https://api.example/mcp",scopes:["fixtures:read"]};
const rows=new Map();let time=1000000, expectedVerifier, exchanged=0, widened=false, redirected=false;
const store={
 async put(x){rows.set(x.state,x);expectedVerifier=x.verifier;},
 async claim({state,actor,provider,now}){const x=rows.get(state);if(!x||x.actor!==actor||x.provider!==provider||x.exp<=now)return null;rows.delete(state);return x;}
};
const f=makeMcpOAuthHandoff({policy:provider,store,now:()=>time,network:async(url,opt)=>{
 assert.equal(url,provider.token);assert.equal(opt.redirect,"manual");assert.equal(opt.body.get("resource"),provider.resource);assert.equal(opt.body.get("code_verifier"),expectedVerifier);exchanged++;
 if(redirected)return new Response(null,{status:302,headers:{location:"https://untrusted.example"}});
 return Response.json({scope:widened?"fixtures:read fixtures:write":"fixtures:read",token_type:"Bearer",access_token:"test-only-credential-do-not-use",expires_in:100});
}});
const open=async()=>{const {authorizationUrl}=await f.begin({actor:"owner",scope:"fixtures:read"}),u=new URL(authorizationUrl);
 assert.equal(u.searchParams.get("code_challenge_method"),"S256");assert.equal(u.searchParams.get("code_challenge"),await digest(expectedVerifier));assert.notEqual(u.searchParams.get("state"),expectedVerifier);assert.equal(u.searchParams.get("scope"),"fixtures:read");return u.searchParams.get("state");};
await assert.rejects(f.begin({actor:"owner",scope:"fixtures:write"}));
let state=await open();
await assert.rejects(f.finish({actor:"other",state,code:"mock",issuer:provider.issuer}));
await assert.rejects(f.finish({actor:"owner",state,code:"mock",issuer:"https://untrusted.example"}));
assert.equal(exchanged,0);
const accepted=await f.finish({actor:"owner",state,code:"mock",issuer:provider.issuer});assert.equal(accepted.serverOnly.scope,"fixtures:read");
await assert.rejects(f.finish({actor:"owner",state,code:"mock"}));
state=await open();time+=300001;await assert.rejects(f.finish({actor:"owner",state,code:"mock"}));
state=await open();assert.deepEqual(await f.finish({actor:"owner",state,error:"access_denied"}),{status:"cancelled"});
widened=true;state=await open();await assert.rejects(f.finish({actor:"owner",state,code:"mock"}));widened=false;
redirected=true;state=await open();await assert.rejects(f.finish({actor:"owner",state,code:"mock"}));assert.equal(exchanged,3);
console.log("Passed: S256, scope gate, actor isolation, issuer match, exchange, replay, expiry, cancellation, scope expansion, redirect denial.");
