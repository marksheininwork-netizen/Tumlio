
import {makeMcpOAuthHandoff} from "./mcp-oauth-handoff.mjs";
import {callReviewedReadOnlyTool,textOutput} from "./public-mcp-catalog.mjs";
const origin="https://auth.buffer.com",host="https://tumlio.wholewren.com",resource="https://mcp.buffer.com/mcp";
const redirect=host+"/oauth/mcp/buffer/";
const policy={id:"buffer",issuer:origin,authorize:origin+"/auth",token:origin+"/token",resource,redirect,clientOrigin:host,scopes:["account:read"],implicitScope:true,dynamic:true};
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const un64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
const schema="CREATE TABLE IF NOT EXISTS mcp_oauth_attempts (state TEXT PRIMARY KEY, actor TEXT NOT NULL, provider TEXT NOT NULL, expiry INTEGER NOT NULL, iv TEXT NOT NULL, payload TEXT NOT NULL)";
const clients="CREATE TABLE IF NOT EXISTS buffer_mcp_registration (id INTEGER PRIMARY KEY, client TEXT NOT NULL)";
export async function bufferOAuthPilot(env,network=fetch,createClient=false){
 if(!env.MCP_OAUTH_ATTEMPT_KEY||!env.DB)throw Error("Buffer pilot unavailable.");
 const key=async()=>{const v=un64(env.MCP_OAUTH_ATTEMPT_KEY);if(v.length!==32)throw Error("Buffer pilot unavailable.");return crypto.subtle.importKey("raw",v,{name:"AES-GCM"},false,["encrypt","decrypt"]);};
 const aad=(state,actor,provider,expiry)=>enc.encode(JSON.stringify([state,actor,provider,expiry]));
 await env.DB.prepare(clients).run();
 let row=await env.DB.prepare("SELECT client FROM buffer_mcp_registration WHERE id=1").first(), id=row?.client;
 if(!id&&createClient){
  const r=await network(origin+"/reg",{method:"POST",headers:{accept:"application/json","content-type":"application/json","user-agent":"Tumlio Public Buffer MCP Client"},body:JSON.stringify({client_name:"Tumlio",client_uri:host+"/",redirect_uris:[redirect],grant_types:["authorization_code"],response_types:["code"],token_endpoint_auth_method:"none",scope:"account:read"}),redirect:"manual",signal:AbortSignal.timeout(7000)});
  if(!/^application\/json\b/i.test(r.headers.get("content-type")||"")||!r.body)throw Object.assign(Error("Buffer client registration unavailable."),{diagnostic:"registration-http-"+r.status});
  const rd=r.body.getReader(), d=new TextDecoder();let size=0,txt="";
  try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>20000)throw Error("Registration response too large.");txt+=d.decode(value,{stream:true});}txt+=d.decode();}finally{await rd.cancel().catch(()=>{});}
  const x=JSON.parse(txt);
  if(r.status!==201&&r.status!==200){const failure=String(x.error_description||x.error||"").replace(/[^a-zA-Z0-9 .:_-]/g," ").slice(0,155);throw Object.assign(Error("Buffer client registration unavailable."),{diagnostic:"registration-http-"+r.status,publicDetail:failure});}
  id=x.client_id;
  if(!/^[A-Za-z0-9._-]{8,240}$/.test(id||"")||(x.token_endpoint_auth_method&&x.token_endpoint_auth_method!=="none")||x.client_secret||(x.redirect_uris&&(!Array.isArray(x.redirect_uris)||x.redirect_uris.length!==1||x.redirect_uris[0]!==redirect)))throw Object.assign(Error("Buffer OAuth registration did not match the reviewed client policy."),{diagnostic:"registration-metadata"});
  await env.DB.prepare("INSERT INTO buffer_mcp_registration (id,client) VALUES(1,?) ON CONFLICT(id) DO NOTHING").bind(id).run();
  id=(await env.DB.prepare("SELECT client FROM buffer_mcp_registration WHERE id=1").first())?.client;
 }
 if(!id)throw Error("Buffer OAuth registration required.");
 const store={
  async put(x){await env.DB.prepare(schema).run();await env.DB.prepare("DELETE FROM mcp_oauth_attempts WHERE expiry<=?").bind(Date.now()).run();const iv=crypto.getRandomValues(new Uint8Array(12));const payload=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(x.state,x.actor,x.provider,x.exp)},await key(),enc.encode(JSON.stringify({verifier:x.verifier,scope:x.scope})));await env.DB.prepare("INSERT INTO mcp_oauth_attempts (state,actor,provider,expiry,iv,payload) VALUES(?,?,?,?,?,?)").bind(x.state,x.actor,x.provider,x.exp,b64(iv),b64(payload)).run();},
  async claim({state,actor,provider,now}){await env.DB.prepare(schema).run();const row=await env.DB.prepare("DELETE FROM mcp_oauth_attempts WHERE state=? AND actor=? AND provider=? AND expiry>? RETURNING expiry,iv,payload").bind(state,actor,provider,now).first();if(!row)return null;const body=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(row.iv),additionalData:aad(state,actor,provider,row.expiry)},await key(),un64(row.payload));return {...JSON.parse(dec.decode(body)),actor,provider,exp:row.expiry};}
 };
 const oauth=makeMcpOAuthHandoff({policy:{...policy,clientId:id},store,network:async(url,opt)=>{if(url!==policy.token||opt.method!=="POST"||opt.redirect!=="manual")throw Error("Unexpected OAuth endpoint.");return network(url,opt);}});
 return {
  begin:actor=>oauth.begin({actor,scope:"account:read"}),
  async finish(actor,input){
   const r=await oauth.finish({actor,state:input.state,code:input.code,issuer:input.issuer,error:input.error});
   if(r.status==="cancelled")return {status:"cancelled"};
   const token=r.serverOnly.accessToken;let proof=null,step="not-verified";
   const provider={
    name:"Buffer MCP",endpoint:resource,anyServerName:true,tool:"get_account",args:()=>({}),source:()=>"https://publish.buffer.com/",
    extract:x=>{
     const list=[x.structuredContent];
     for(const t of textOutput(x)){try{list.push(JSON.parse(t));}catch{}}
     for(const p of list){const email=p?.email??p?.account?.email??p?.result?.email??p?.data?.account?.email??p?.data?.email;
      if(typeof email==="string"&&email.toLowerCase()==="marksheininwork@gmail.com")return [{title:"Expected Buffer account verified",excerpt:"The official read-only get_account MCP tool verified the expected account.",url:"https://publish.buffer.com/"}];}
     return [];
    }
   };
   try{proof=await callReviewedReadOnlyTool(provider,"Verify the expected Buffer account",async(url,opt)=>{
    if(url!==resource||opt.method!=="POST"||opt.redirect!=="manual")throw Error("Unexpected MCP endpoint.");return network(url,{...opt,headers:{...opt.headers,authorization:"Bearer "+token}});
   });step="returned";}catch(e){if(typeof e?.diagnostic==="string"&&/^[a-z0-9-]{1,60}$/.test(e.diagnostic))step=e.diagnostic;}
   // No provider revocation endpoint advertised. This access token is never saved or returned to the browser.
   return {status:proof?.hits?.length?"verified":"not-verified",signInVerified:true,liveReadVerified:Boolean(proof?.hits?.length),temporaryTokenStored:false,diagnostic:step};
  }
 };
}
