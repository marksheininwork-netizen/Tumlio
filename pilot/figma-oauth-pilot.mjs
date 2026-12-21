
import {makeMcpOAuthHandoff} from "./mcp-oauth-handoff.mjs";
import {callReviewedReadOnlyTool,textOutput} from "./public-mcp-catalog.mjs";
const basePolicy=Object.freeze({
 id:"figma",issuer:"https://api.figma.com",authorize:"https://www.figma.com/oauth/mcp",authorizeOrigin:"https://www.figma.com",
 token:"https://api.figma.com/v1/oauth/token",resource:"https://mcp.figma.com/mcp",
 redirect:"https://tumlio.wholewren.com/oauth/mcp/figma/",clientOrigin:"https://tumlio.wholewren.com",
 scopes:["mcp:connect"],implicitScope:true,confidential:true
});
const revocation="https://api.figma.com/v1/oauth/revoke", registration="https://api.figma.com/v1/oauth/mcp/register";
const expectedUser="1696712344674119260";
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const un64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
const schema="CREATE TABLE IF NOT EXISTS mcp_oauth_attempts (state TEXT PRIMARY KEY, actor TEXT NOT NULL, provider TEXT NOT NULL, expiry INTEGER NOT NULL, iv TEXT NOT NULL, payload TEXT NOT NULL)";
export async function figmaOAuthPilot(env,network=fetch,createClient=false){
 if(!env.MCP_OAUTH_ATTEMPT_KEY||!env.DB)throw Error("Figma pilot is unavailable.");
 const key=async()=>{const v=un64(env.MCP_OAUTH_ATTEMPT_KEY);if(v.length!==32)throw Error("Figma pilot is unavailable.");return crypto.subtle.importKey("raw",v,{name:"AES-GCM"},false,["encrypt","decrypt"]);};
 const aad=(state,actor,provider,expiry)=>enc.encode(JSON.stringify([state,actor,provider,expiry]));
 const clientSchema="CREATE TABLE IF NOT EXISTS figma_mcp_registration (id INTEGER PRIMARY KEY, expires INTEGER NOT NULL, iv TEXT NOT NULL, encrypted TEXT NOT NULL)";
 const validClient=c=>c&&/^[A-Za-z0-9._-]{8,240}$/.test(c.id||"")&&typeof c.secret==="string"&&/^[!-~]{12,1000}$/.test(c.secret);
 await env.DB.prepare(clientSchema).run();
 let stored=await env.DB.prepare("SELECT expires,iv,encrypted FROM figma_mcp_registration WHERE id=1").first(), client;
 if(stored&&(stored.expires===0||stored.expires*1000>Date.now())){
  const opened=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(stored.iv),additionalData:enc.encode("tumlio-figma-mcp-client-v1")},await key(),un64(stored.encrypted));
  client=JSON.parse(dec.decode(opened));
 }else if(createClient){
  const r=await network(registration,{method:"POST",headers:{accept:"application/json","content-type":"application/json","user-agent":"Tumlio Figma MCP Pilot"},body:JSON.stringify({client_name:"Tumlio",client_uri:basePolicy.clientOrigin+"/",redirect_uris:[basePolicy.redirect],grant_types:["authorization_code"],response_types:["code"],token_endpoint_auth_method:"client_secret_post",scope:"mcp:connect"}),redirect:"manual",signal:AbortSignal.timeout(7000)});
  if((r.status!==201&&r.status!==200)||!/^application\/json\b/i.test(r.headers.get("content-type")||"")||!r.body)throw Object.assign(Error("Figma did not register the OAuth client."),{diagnostic:"registration-http-"+r.status});
  const rd=r.body.getReader(),d=new TextDecoder();let size=0,txt="";
  try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>20000)throw Error("Figma registration response too large.");txt+=d.decode(value,{stream:true});}txt+=d.decode();}finally{await rd.cancel().catch(()=>{});}
  const x=JSON.parse(txt); client={id:x.client_id,secret:x.client_secret};
  if(!validClient(client))throw Object.assign(Error("Figma returned unexpected client metadata."),{diagnostic:"registration-client-shape"});
  if(x.token_endpoint_auth_method!==undefined&&x.token_endpoint_auth_method!=="client_secret_post"&&x.token_endpoint_auth_method!=="client_secret_basic")throw Object.assign(Error("Figma returned unexpected client metadata."),{diagnostic:"registration-client-method"});
  if(x.redirect_uris!==undefined&&(!Array.isArray(x.redirect_uris)||x.redirect_uris.length!==1||x.redirect_uris[0]!==basePolicy.redirect))throw Object.assign(Error("Figma returned unexpected client metadata."),{diagnostic:"registration-client-redirect"});
  if(!Number.isInteger(x.client_secret_expires_at??0)||(x.client_secret_expires_at??0)<0)throw Object.assign(Error("Figma returned unexpected client metadata."),{diagnostic:"registration-client-expiry"});
  client.method=x.token_endpoint_auth_method||"client_secret_post";
  const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("tumlio-figma-mcp-client-v1")},await key(),enc.encode(JSON.stringify(client)));
  await env.DB.prepare("INSERT INTO figma_mcp_registration (id,expires,iv,encrypted) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET expires=excluded.expires,iv=excluded.iv,encrypted=excluded.encrypted").bind(x.client_secret_expires_at??0,b64(iv),b64(encrypted)).run();
 }
 if(!validClient(client))throw Error("Figma did not register the OAuth client.");
 const policy={...basePolicy,clientId:client.id,clientSecret:client.secret,clientMethod:client.method||"client_secret_post"};

 const store={
  async put(x){
   await env.DB.prepare(schema).run();await env.DB.prepare("DELETE FROM mcp_oauth_attempts WHERE expiry<=?").bind(Date.now()).run();
   const iv=crypto.getRandomValues(new Uint8Array(12));const payload=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(x.state,x.actor,x.provider,x.exp)},await key(),enc.encode(JSON.stringify({verifier:x.verifier,scope:x.scope})));
   await env.DB.prepare("INSERT INTO mcp_oauth_attempts (state,actor,provider,expiry,iv,payload) VALUES(?,?,?,?,?,?)").bind(x.state,x.actor,x.provider,x.exp,b64(iv),b64(payload)).run();
  },
  async claim({state,actor,provider,now}){
   await env.DB.prepare(schema).run();
   const row=await env.DB.prepare("DELETE FROM mcp_oauth_attempts WHERE state=? AND actor=? AND provider=? AND expiry>? RETURNING expiry,iv,payload").bind(state,actor,provider,now).first();
   if(!row)return null;
   const body=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(row.iv),additionalData:aad(state,actor,provider,row.expiry)},await key(),un64(row.payload));
   return {...JSON.parse(dec.decode(body)),actor,provider,exp:row.expiry};
  }
 };
 const exchange=async(url,opt)=>{if(url!==policy.token||opt.method!=="POST"||opt.redirect!=="manual")throw Error("Unexpected OAuth endpoint.");return network(url,opt);};

 const ping=async(figmaToken)=>{
  const provider={
   name:"Figma MCP",endpoint:policy.resource,serverNames:["figma","Figma","figma-mcp","Figma MCP","figma-mcp-server","Figma MCP Server","figma_remote_mcp"],anyServerName:true,tool:"whoami",args:()=>({}),source:()=>"https://www.figma.com/files",
   extract:r=>{
    const candidates=[r.structuredContent];
    for(const t of textOutput(r)){try{candidates.push(JSON.parse(t));}catch{}}
    for(const x of candidates){const id=x?.whoami?.user_id??x?.user_id??x?.userId??x?.result?.user_id??x?.result?.whoami?.user_id;
     if(String(id)===expectedUser)return [{title:"Figma identity verified",excerpt:"The official whoami MCP tool acknowledged the expected account.",url:"https://www.figma.com/files"}];}
    return [];
   }
  };
  return callReviewedReadOnlyTool(provider,"Verify signed-in Figma identity",async(url,opt)=>{
   if(url!==policy.resource||opt.method!=="POST"||opt.redirect!=="manual")throw Error("Unexpected MCP endpoint.");
   return network(url,{...opt,headers:{...opt.headers,authorization:"Bearer "+figmaToken}});
  });
 };
 const dispose=async(token)=>{
  const headers={accept:"application/json","content-type":"application/x-www-form-urlencoded"},body=new URLSearchParams({token});
  if(policy.clientMethod==="client_secret_basic")headers.authorization="Basic "+btoa(encodeURIComponent(policy.clientId)+":"+encodeURIComponent(policy.clientSecret));
  else{body.set("client_id",policy.clientId);body.set("client_secret",policy.clientSecret);}
  const r=await network(revocation,{method:"POST",headers,body,redirect:"manual",signal:AbortSignal.timeout(6000)});
  return r.status===200||r.status===204;
 };
 const oauth=makeMcpOAuthHandoff({policy,store,network:exchange,disposeUnverified:dispose});
 return {
  begin:actor=>oauth.begin({actor,scope:"mcp:connect"}),
  async finish(actor,input){
   const r=await oauth.finish({actor,state:input.state,code:input.code,issuer:input.issuer,error:input.error});
   if(r.status==="cancelled")return {status:"cancelled"};
   const token=r.serverOnly.accessToken;let proof=null,revoked=false;
   try{proof=await ping(token);}catch{}finally{try{revoked=await dispose(token);}catch{}}
   return {status:proof?.hits?.length&&revoked?"verified":"not-verified",signInVerified:true,liveReadVerified:Boolean(proof?.hits?.length),temporaryTokenRevoked:revoked};
  }
 };
}
