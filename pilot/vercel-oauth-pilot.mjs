
import {makeMcpOAuthHandoff} from "./mcp-oauth-handoff.mjs";
import {callReviewedReadOnlyTool,textOutput} from "./public-mcp-catalog.mjs";
const policy=Object.freeze({
 id:"vercel",issuer:"https://vercel.com",authorize:"https://vercel.com/oauth/authorize",tokenOrigin:"https://api.vercel.com",
 token:"https://api.vercel.com/login/oauth/token",resource:"https://mcp.vercel.com/",
 clientId:"https://tumlio.wholewren.com/.well-known/tumlio-mcp-client.json",redirect:"https://tumlio.wholewren.com/oauth/mcp/callback/",
 scopes:["openid"],implicitScope:true
});
const revocation="https://api.vercel.com/login/oauth/token/revoke";
const expectedTeam="marksheininwork-5600s-projects";
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const un64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
const schema="CREATE TABLE IF NOT EXISTS mcp_oauth_attempts (state TEXT PRIMARY KEY, actor TEXT NOT NULL, provider TEXT NOT NULL, expiry INTEGER NOT NULL, iv TEXT NOT NULL, payload TEXT NOT NULL)";
export function vercelOAuthPilot(env,network=fetch){
 if(!env.MCP_OAUTH_ATTEMPT_KEY||!env.DB)throw Error("Vercel pilot is unavailable.");
 const key=async()=>{const v=un64(env.MCP_OAUTH_ATTEMPT_KEY);if(v.length!==32)throw Error("Vercel pilot is unavailable.");return crypto.subtle.importKey("raw",v,{name:"AES-GCM"},false,["encrypt","decrypt"]);};
 const aad=(state,actor,provider,expiry)=>enc.encode(JSON.stringify([state,actor,provider,expiry]));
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

 const ping=async(vercelToken)=>{
  const provider={
   name:"Vercel MCP",endpoint:policy.resource,serverNames:["vercel","Vercel","vercel-mcp","Vercel MCP","vercel-mcp-server","Vercel MCP Server"],tool:"list_teams",args:()=>({}),source:()=>"https://vercel.com/dashboard",
   extract:r=>{
    const candidates=[r.structuredContent];
    for(const t of textOutput(r)){try{candidates.push(JSON.parse(t));}catch{}}
    for(const x of candidates){const teams=x?.teams??x?.result?.teams??x?.data?.teams??(Array.isArray(x)?x:null);
     if(Array.isArray(teams)&&teams.some(z=>z?.slug===expectedTeam))return [{title:"Selected Vercel workspace verified",excerpt:"The official list_teams MCP tool confirmed the selected workspace.",url:"https://vercel.com/dashboard"}];}
    return [];
   }
  };
  return callReviewedReadOnlyTool(provider,"Verify the selected workspace",async(url,opt)=>{
   if(url!==policy.resource||opt.method!=="POST"||opt.redirect!=="manual")throw Error("Unexpected MCP endpoint.");
   return network(url,{...opt,headers:{...opt.headers,authorization:"Bearer "+vercelToken}});
  });
 };
 const dispose=async(token)=>{
  const r=await network(revocation,{method:"POST",headers:{accept:"application/json","content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token,client_id:policy.clientId}),redirect:"manual",signal:AbortSignal.timeout(6000)});
  return r.status===200||r.status===204;
 };
 const oauth=makeMcpOAuthHandoff({policy,store,network:exchange,disposeUnverified:dispose});
 return {
  begin:actor=>oauth.begin({actor,scope:"openid"}),
  async finish(actor,input){
   const r=await oauth.finish({actor,state:input.state,code:input.code,issuer:input.issuer,error:input.error});
   if(r.status==="cancelled")return {status:"cancelled"};
   const token=r.serverOnly.accessToken;let proof=null,revoked=false;
   try{proof=await ping(token);}catch{}finally{try{revoked=await dispose(token);}catch{}}
   return {status:proof?.hits?.length&&revoked?"verified":"not-verified",signInVerified:true,liveReadVerified:Boolean(proof?.hits?.length),temporaryTokenRevoked:revoked};
  }
 };
}
