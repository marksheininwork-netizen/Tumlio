// Linear read-only MCP authentication pilot; server only. Caller validates Origin/session.
const HOME="https://tumlio.wholewren.com";
const CLIENT=HOME+"/oauth/linear/client.json";
const CALLBACK=HOME+"/oauth/linear/verify/";
const HOST="https://mcp.linear.app";
const RESOURCE=HOST+"/mcp/readonly";
const VERSION="2025-11-25";
const E=new TextEncoder();
const safeId=(s,max=4096)=>typeof s==="string"&&s.length<=max&&/^[A-Za-z0-9._~+/-]+={0,2}$/.test(s);
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
function base64url(a){return btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
const hash=async v=>base64url(await crypto.subtle.digest("SHA-256",E.encode(v)));
function reject(){return new Error("Linear read-only verification was not confirmed.")}
function authorized(env,owner){return env.LINEAR_MCP_ENABLED==="yes"&&typeof owner==="string"&&owner===env.HOME_OPERATOR_ID&&/^[a-f0-9-]{36}$/i.test(owner)&&safeId(env.LINEAR_MCP_STATE_KEY,128)&&env.LINEAR_MCP_STATE_KEY.length>=43;}
async function verifier(env,owner,state){
 const k=await crypto.subtle.importKey("raw",E.encode(env.LINEAR_MCP_STATE_KEY),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return base64url(await crypto.subtle.sign("HMAC",k,E.encode("linear-mcp-v1\0"+owner+"\0"+state)));
}
const schema="CREATE TABLE IF NOT EXISTS linear_mcp_attempts (state_hash TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER DEFAULT 0)";
export async function beginLinearMcp(env,owner,{confirmed,input,now=Date.now()}={}){
 if(!authorized(env,owner)||confirmed!==true||input!==RESOURCE)throw reject();
 await env.DB.prepare(schema).run();
 await env.DB.prepare("DELETE FROM linear_mcp_attempts WHERE expires<?").bind(now).run();
 const state=random(),v=await verifier(env,owner,state);
 // At most one pending attempt per operator; serialize by atomic conditional write.
 const row=await env.DB.prepare("INSERT INTO linear_mcp_attempts (state_hash,owner,expires) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM linear_mcp_attempts WHERE owner=?) RETURNING state_hash").bind(await hash(state),owner,now+300000,owner).first();
 if(!row)throw new Error("A Linear sign-in is already pending. Wait five minutes before restarting.");
 const u=new URL(HOST+"/authorize");
 u.search=new URLSearchParams({client_id:CLIENT,redirect_uri:CALLBACK,scope:"read",response_type:"code",resource:RESOURCE,state,code_challenge:await hash(v),code_challenge_method:"S256"}).toString();
 return {authorizationUrl:u.href};
}
async function bounded(response){
 const reader=response.body?.getReader();if(!reader)throw reject();
 const d=new TextDecoder(),max=100000;let bytes=0,raw="";
 try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>max)throw reject();raw+=d.decode(value,{stream:true});}return raw+d.decode();}
 finally{void reader.cancel().catch(()=>{});}
}
async function inspectMcp(token,send){
 let session, counter=0;
 async function rpc(method,params,notify=false){
  const id=notify?undefined:++counter;
  const r=await send(RESOURCE,{headers:{authorization:"Bearer "+token,accept:"application/json, text/event-stream","content-type":"application/json",...(id!==1?{"mcp-protocol-version":VERSION}:{}),...(session?{"mcp-session-id":session}:{})},body:JSON.stringify({jsonrpc:"2.0",id,method,params})});
  if(!r.ok||r.redirected)throw reject();
  if(notify){if(![202,204].includes(r.status))throw reject();return;}
  if(id===1){const header=r.headers.get("mcp-session-id");if(header&&!/^[!-~]{1,150}$/.test(header))throw reject();session=header;}
  const raw=await bounded(r),ct=r.headers.get("content-type")||"";
  let j;
  if(/^application\/json\b/i.test(ct))j=JSON.parse(raw);
  else if(/^text\/event-stream\b/i.test(ct)){
   for(const event of raw.split(/\r?\n\r?\n/).slice(0,12)){
    const data=event.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");if(!data)continue;
    const m=JSON.parse(data);if(m.id===id){j=m;break;}
   }
  }
  if(j?.jsonrpc!=="2.0"||j.id!==id||j.error||typeof j.result!=="object"||!j.result)throw reject();
  return j.result;
 }
 const init=await rpc("initialize",{protocolVersion:VERSION,capabilities:{},clientInfo:{name:"Tumlio Linear test",version:"0.1.0"}});
 if(init.protocolVersion!==VERSION||!init.capabilities?.tools)throw reject();
 await rpc("notifications/initialized",undefined,true);
 const list=await rpc("tools/list",{});
 if(!Array.isArray(list.tools)||!list.tools.length||list.tools.length>200||list.tools.some(x=>!safeId(x?.name,128)||x.annotations?.readOnlyHint===false))throw reject();
 return list.tools.length;
}
export async function finishLinearMcp(env,owner,{state,code,iss,now=Date.now(),network=fetch}={}){
 if(!authorized(env,owner)||typeof state!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(state)||!safeId(code)||iss!==HOST)throw reject();
 const row=await env.DB.prepare("DELETE FROM linear_mcp_attempts WHERE state_hash=? AND owner=? AND expires>=? RETURNING state_hash").bind(await hash(state),owner,now).first();
 if(!row)throw reject();
 const deadline=AbortSignal.timeout(21000);
 const send=(url,init,cleanup=false)=>{
  if(url!==RESOURCE&&url!==HOST+"/token")throw reject();
  return network(url,{...init,method:"POST",redirect:"error",credentials:"omit",signal:cleanup?AbortSignal.timeout(5000):deadline});
 };
 const form=fields=>({headers:{accept:"application/json","content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(fields).toString()});
 const allowed=["access_token","refresh_token","expires_in","scope","token_type","id_token"];
 let access,refresh,count=0,clean=true;
 try{
  const r=await send(HOST+"/token",form({grant_type:"authorization_code",client_id:CLIENT,redirect_uri:CALLBACK,code,code_verifier:await verifier(env,owner,state),resource:RESOURCE}));
  if(!r.ok||r.redirected||!/^application\/json\b/i.test(r.headers.get("content-type")||""))throw reject();
  const data=JSON.parse(await bounded(r));
  if(safeId(data.access_token,8192))access=data.access_token;
  if(safeId(data.refresh_token,8192))refresh=data.refresh_token;
  if(!access||data.scope!=="read"||String(data.token_type).toLowerCase()!=="bearer"||Object.keys(data).some(x=>!allowed.includes(x)))throw reject();
  count=await inspectMcp(access,send);
 }catch{count=0;}
 finally{
  for(const [token,token_type_hint] of [[refresh,"refresh_token"],[access,"access_token"]]){
   if(!token)continue;
   try{
    const r=await send(HOST+"/token",form({client_id:CLIENT,token,token_type_hint}),true);
    if(!r.ok||r.redirected)clean=false;
   }catch{clean=false;}
  }
 }
 if(!clean)throw new Error("Linear token cleanup could not be confirmed. Revoke Tumlio in Linear’s authorized applications.");
 if(!count)throw reject();
 return {verified:true,scope:"read",advertisedTools:count,cleanupConfirmed:true,workspaceDataRead:false};
}
