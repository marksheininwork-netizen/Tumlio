import {approvedScopeSet} from "./workspace-bundle.mjs";
import {CALLBACK,linkWorkspace,workspaceConnectionStatus,unlinkWorkspace,acquireWorkspaceAccess} from "./workspace-vault.mjs";
const AUTH="https://accounts.google.com/o/oauth2/v2/auth";
const table="CREATE TABLE IF NOT EXISTS workspace_auth_v2 (user_id TEXT PRIMARY KEY, state TEXT NOT NULL, verifier TEXT NOT NULL, expires INTEGER NOT NULL)";
const enc=new TextEncoder();
const url64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const rand=()=>url64(crypto.getRandomValues(new Uint8Array(32)));
function check(uid,env){
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(uid||"")||!env.GWS_OAUTH_CLIENT_ID||!env.GWS_OAUTH_CLIENT_SECRET||!env.GWS_VAULT_KEY)throw Error("Google Workspace connection is unavailable.");
 return approvedScopeSet(env);
}
export async function beginGoogleConnection(uid,env){
 const scopes=check(uid,env);
 const state=rand(),verifier=rand(),challenge=url64(await crypto.subtle.digest("SHA-256",enc.encode(verifier)));
 await env.DB.prepare(table).run();
 await env.DB.prepare("INSERT INTO workspace_auth_v2(user_id,state,verifier,expires) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET state=excluded.state,verifier=excluded.verifier,expires=excluded.expires").bind(uid,state,verifier,Date.now()+600000).run();
 const url=new URL(AUTH);
 url.search=new URLSearchParams({client_id:env.GWS_OAUTH_CLIENT_ID,redirect_uri:CALLBACK,response_type:"code",scope:scopes.join(" "),access_type:"offline",include_granted_scopes:"false",prompt:"consent",state,code_challenge:challenge,code_challenge_method:"S256"});
 return {authorizeUrl:url.href};
}
export async function finishGoogleConnection(uid,env,input,network=fetch){
 check(uid,env);
 if(typeof input?.state!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(input.state))throw Error("This Google connection request is invalid.");
 const row=await env.DB.prepare("DELETE FROM workspace_auth_v2 WHERE user_id=? AND state=? AND expires>? RETURNING verifier").bind(uid,input.state,Date.now()).first();
 if(!row)throw Error("This Google connection request has expired or was already used.");
 return linkWorkspace(uid,input.code,row.verifier,env,network);
}
export async function googleConnectionRoute({operation,uid,env,input,network=fetch}){
 // Only call from an authenticated exact-origin POST route; never source uid from the request body.
 if(operation==="disconnect")return unlinkWorkspace(uid,env,network);
 check(uid,env);
 if(operation==="status")return workspaceConnectionStatus(uid,env);
 if(operation==="connect")return beginGoogleConnection(uid,env);
 if(operation==="callback")return finishGoogleConnection(uid,env,input,network);
 throw Error("Unknown Google connection action.");
}
// Tested/reviewed server jobs only: tokens may not be returned through the HTTP route.
export async function withWorkspaceAccess(uid,env,run,network=fetch){
 check(uid,env);
 return run(await acquireWorkspaceAccess(uid,env,network));
}
