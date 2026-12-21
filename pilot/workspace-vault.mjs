// Server-only. Use an independently generated 32-byte key stored as a Worker secret.
import {approvedScopeSet} from "./workspace-bundle.mjs";
const TOKEN_URL="https://oauth2.googleapis.com/token";
const REVOKE_URL="https://oauth2.googleapis.com/revoke";
export const CALLBACK="https://tumlio.wholewren.com/oauth/google/callback/";
const enc=new TextEncoder(),dec=new TextDecoder();
const validUid=x=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
function b64(a){return btoa(String.fromCharCode(...new Uint8Array(a)));}
function raw(x){return Uint8Array.from(atob(x),c=>c.charCodeAt(0));}
function validate(uid,env){
 if(!validUid(uid)||!env.GWS_OAUTH_CLIENT_ID||!env.GWS_OAUTH_CLIENT_SECRET||typeof env.GWS_VAULT_KEY!=="string")throw Error("Workspace persistent connection is not configured.");
}
async function keyFor(env){const bytes=raw(env.GWS_VAULT_KEY);if(bytes.byteLength!==32)throw Error("Workspace vault not configured.");return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"]);}
const aad=uid=>enc.encode("tumlio:gws:unified-five:v2:"+uid);
export async function sealWorkspaceRefresh(uid,token,env){
 validate(uid,env);if(typeof token!=="string"||token.length<10||token.length>3000)throw Error("Invalid refresh token.");
 const iv=crypto.getRandomValues(new Uint8Array(12));const key=await keyFor(env);
 return {iv:b64(iv),ciphertext:b64(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(uid)},key,enc.encode(token)))};
}
export async function openWorkspaceRefresh(uid,row,env){
 validate(uid,env);const key=await keyFor(env);
 return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:raw(row.iv),additionalData:aad(uid)},key,raw(row.ciphertext)));
}
const table="CREATE TABLE IF NOT EXISTS workspace_vault_v2 (user_id TEXT PRIMARY KEY, iv TEXT NOT NULL, ciphertext TEXT NOT NULL, linked_at INTEGER NOT NULL)";
async function rowFor(uid,env){await env.DB.prepare(table).run();return env.DB.prepare("SELECT iv,ciphertext,linked_at FROM workspace_vault_v2 WHERE user_id=?").bind(uid).first();}
async function tokenRequest(env,params,network){
 const r=await network(TOKEN_URL,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:env.GWS_OAUTH_CLIENT_ID,client_secret:env.GWS_OAUTH_CLIENT_SECRET,...params}),redirect:"manual",signal:AbortSignal.timeout(8000)});
 const x=await r.json().catch(()=>({}));if(!r.ok||!x.access_token)throw Error(x.error==="invalid_grant"?"Google access was revoked or expired. Reconnect in Tumlio.":"Google did not verify Workspace authorization.");
 return x;
}
function checkScope(x,env){
 const wanted=new Set(approvedScopeSet(env));
 const have=new Set((x.scope||"").split(/\s+/).filter(Boolean));
 if(have.size!==wanted.size||[...wanted].some(scope=>!have.has(scope)))throw Error("Google did not grant the reviewed scope set.");
}
async function save(uid,refresh,env){
 const e=await sealWorkspaceRefresh(uid,refresh,env);
 await env.DB.prepare("INSERT INTO workspace_vault_v2(user_id,iv,ciphertext,linked_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET iv=excluded.iv,ciphertext=excluded.ciphertext,linked_at=excluded.linked_at").bind(uid,e.iv,e.ciphertext,Date.now()).run();
}
export async function linkWorkspace(uid,code,verifier,env,network=fetch){
 validate(uid,env);if(typeof code!=="string"||!/^[A-Za-z0-9./_~+%-]{15,2000}$/.test(code))throw Error("Google did not return a usable authorization code.");
 if(typeof verifier!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(verifier))throw Error("Invalid Google connection verifier.");
 await env.DB.prepare(table).run();
 const x=await tokenRequest(env,{code,grant_type:"authorization_code",redirect_uri:CALLBACK,code_verifier:verifier},network);
 checkScope(x,env);
 if(!x.refresh_token)throw Error("Google returned only short-lived access. No persistent connection was saved.");
 await save(uid,x.refresh_token,env);return {connected:true};
}
export async function workspaceConnectionStatus(uid,env){
 validate(uid,env);const row=await rowFor(uid,env);return {connected:Boolean(row),linkedAt:row?.linked_at??null};
}
export async function acquireWorkspaceAccess(uid,env,network=fetch){
 approvedScopeSet(env); validate(uid,env);const row=await rowFor(uid,env);if(!row)throw Error("Connect Google Workspace first.");
 const refresh=await openWorkspaceRefresh(uid,row,env);
 const x=await tokenRequest(env,{grant_type:"refresh_token",refresh_token:refresh},network);
 if(x.scope)checkScope(x,env); // Omission means unchanged; the v2 vault only accepts the reviewed bundle.
 if(x.refresh_token&&x.refresh_token!==refresh){const e=await sealWorkspaceRefresh(uid,x.refresh_token,env);
 const changed=await env.DB.prepare("UPDATE workspace_vault_v2 SET iv=?,ciphertext=? WHERE user_id=? AND ciphertext=?").bind(e.iv,e.ciphertext,uid,row.ciphertext).run();
 if(!changed.meta?.changes)throw Error("Workspace connection changed while refreshing.");
 }
 return x.access_token; // Caller must not return or log this.
}
export async function unlinkWorkspace(uid,env,network=fetch){
 validate(uid,env);const row=await rowFor(uid,env);if(!row)return {connected:false};
 const refresh=await openWorkspaceRefresh(uid,row,env);
 const r=await network(REVOKE_URL,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token:refresh}),redirect:"manual",signal:AbortSignal.timeout(7000)});
 if(!r.ok){const e=await r.json().catch(()=>({}));if(e.error!=="invalid_token")throw Error("Google could not confirm revocation. Try again or revoke from your Google Account.");}
 const result=await env.DB.prepare("DELETE FROM workspace_vault_v2 WHERE user_id=? AND ciphertext=?").bind(uid,row.ciphertext).run();
 if(!result.meta?.changes)throw Error("Workspace connection changed while disconnecting.");
 return {connected:false};
}
