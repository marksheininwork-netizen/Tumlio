// GitHub App user OAuth. Only a Contents:read / Metadata:read App may enable this module.
import {githubFileEdits} from "./github-file-edits.mjs";
const WRITE_MODE=env=>env.GITHUB_CONNECT_PERMISSION_MODE==="write"&&env.GITHUB_CONNECT_WRITE_CONFIRMED==="yes";
const LOGIN="https://github.com/login/oauth", API="https://api.github.com";
const CALLBACK="https://tumlio.wholewren.com/oauth/github/callback/";
const ORIGIN="https://tumlio.wholewren.com";
const enc=new TextEncoder(),dec=new TextDecoder();
const uidRe=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const random=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
const hash=async s=>b64(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const fail=(message,status)=>Object.assign(Error(message),{status});
const clean=(x,n)=>typeof x==="string"?x.replace(/[\x00-\x1f\x7f]/g,"").slice(0,n):"";
const numeric=x=>Number.isSafeInteger(x)&&x>0;
const safeToken=s=>typeof s==="string"&&/^[A-Za-z0-9._~+\/=-]{20,8192}$/.test(s);
const noStore={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:noStore});
async function limitedJSON(r,max=262144){
 if(Number(r.headers.get("content-length"))>max||!r.body)throw fail("GitHub response above preview limit.",502);
 const rd=r.body.getReader(),readerDecoder=new TextDecoder();let n=0,out="";
 try {for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>max)throw fail("GitHub response above preview limit.",502);out+=readerDecoder.decode(value,{stream:true});}out+=readerDecoder.decode();return JSON.parse(out);}
 finally {await rd.cancel().catch(()=>{});}
}
async function vaultKey(env){
 const raw=un64(env.GITHUB_CONNECT_VAULT_KEY);
 if(raw.length!==32)throw fail("GitHub connection is not configured.",503);
 return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
}
async function seal(key,owner,purpose,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("tumlio-github-editor-v1:"+purpose+":"+owner)},key,enc.encode(JSON.stringify(value)));
 return b64(iv)+"."+b64(ct);
}
async function openSeal(key,owner,purpose,value){
 const p=value.split(".");if(p.length!==2)throw Error();
 return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(p[0]),additionalData:enc.encode("tumlio-github-v1:"+purpose+":"+owner)},key,un64(p[1]))));
}
async function github(network,path,{token,body,oauth=false}={}){
 const r=await network((oauth?LOGIN:API)+path,{method:body?"POST":"GET",redirect:"error",signal:AbortSignal.timeout(8000),headers:{accept:oauth?"application/json":"application/vnd.github+json","User-Agent":"Tumlio-GitHub-Connect","x-github-api-version":"2022-11-28",...(token?{authorization:"Bearer "+token}:{}),...(body?{"content-type":oauth?"application/x-www-form-urlencoded":"application/json"}:{})},...(body?{body:oauth?new URLSearchParams(body):JSON.stringify(body)}:{})});
 if(!r.ok)throw fail([401,403,404].includes(r.status)?"GitHub access is unavailable. Check the selected installation or reconnect.":r.status===429?"GitHub rate-limited this connection.":"GitHub did not complete the request.",r.status===429?429:r.status===401?401:r.status===403?403:r.status===404?404:502);
 return limitedJSON(r);
}
export async function githubUserEntry(request,env,{authenticate,network=fetch,now=Date.now}={}){
 try {
  if(request.method!=="POST"||request.headers.get("origin")!==ORIGIN)return reply({error:"Not authorized."},403);
  if(typeof authenticate!=="function")return reply({error:"Not authorized."},403);
  const owner=await authenticate(request,env);
  if(typeof owner!=="string"||!uidRe.test(owner))return reply({error:"Not authorized."},403);
  if(owner!==env.HOME_OPERATOR_ID)return reply({error:"GitHub editing is in a private pilot."},503);
  env={...env,GITHUB_CONNECT_ENABLED:env.GITHUB_EDITOR_ENABLED,GITHUB_CONNECT_CLIENT_ID:env.GITHUB_EDITOR_CLIENT_ID,GITHUB_CONNECT_CLIENT_SECRET:env.GITHUB_EDITOR_CLIENT_SECRET,GITHUB_CONNECT_VAULT_KEY:env.GITHUB_EDITOR_VAULT_KEY,GITHUB_CONNECT_APP_SLUG:env.GITHUB_EDITOR_APP_SLUG,GITHUB_CONNECT_PERMISSION_MODE:"write",GITHUB_CONNECT_WRITE_CONFIRMED:env.GITHUB_EDITOR_WRITE_CONFIRMED};
  if(env.GITHUB_CONNECT_ENABLED!=="yes"||(env.GITHUB_CONNECT_PERMISSION_MODE==="write"?!WRITE_MODE(env):env.GITHUB_CONNECT_READ_ONLY_CONFIRMED!=="yes")||!/^([A-Za-z0-9_.-]{6,80})$/.test(env.GITHUB_CONNECT_CLIENT_ID||"")||!env.GITHUB_CONNECT_CLIENT_SECRET||!env.GITHUB_CONNECT_VAULT_KEY)return reply({error:"GitHub connection is not configured."},503);
  const slug=env.GITHUB_CONNECT_APP_SLUG||"";
  const installUrl=/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&slug.length<=80?"https://github.com/apps/"+slug+"/installations/new":null;
  const db=env.DB,key=await vaultKey(env),t=now();
  const ct=request.headers.get("content-type")||"";
  if(!ct.startsWith("application/json"))return reply({error:"Use JSON."},400);
  const input=await limitedJSON(request,65536);
  if(!input||typeof input!=="object")return reply({error:"Invalid GitHub operation."},400);
  const op=input.operation;
  if(["begin","finish","installations","repositories","preview_edit","apply_edit"].includes(op)){
   const day=Math.floor(t/86400000);
   const allowed=await db.prepare("INSERT INTO github_editor_quota (owner,day,attempts) VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET attempts=CASE WHEN day=excluded.day THEN attempts+1 ELSE 1 END,day=excluded.day WHERE day<>excluded.day OR attempts<24 RETURNING attempts").bind(owner,day).first();
   if(!allowed)return reply({error:"GitHub connection beta has reached today’s request limit."},429);
  }
  if(op==="begin"){
   const state=random(32),verifier=random(32);
   const wrapped=await seal(key,owner,"oauth-state",{verifier});
   await db.prepare("INSERT INTO github_editor_state (owner,state_hash,wrapped,expires_at,claimed) VALUES(?,?,?,?,0) ON CONFLICT(owner) DO UPDATE SET state_hash=excluded.state_hash,wrapped=excluded.wrapped,expires_at=excluded.expires_at,claimed=0").bind(owner,await hash(state),wrapped,t+600000).run();
   const qp=new URLSearchParams({client_id:env.GITHUB_CONNECT_CLIENT_ID,redirect_uri:CALLBACK,state,code_challenge:await hash(verifier),code_challenge_method:"S256",scope:"offline_access",allow_signup:"false",prompt:"select_account"});
   return reply({authorizeUrl:LOGIN+"/authorize?"+qp});
  }
  if(op==="finish"){
   if(typeof input.state!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(input.state)||typeof input.code!=="string"||!/^[A-Za-z0-9_-]{8,512}$/.test(input.code))return reply({error:"Invalid GitHub callback."},400);
   const stateHash=await hash(input.state);
   const row=await db.prepare("UPDATE github_editor_state SET claimed=1 WHERE owner=? AND state_hash=? AND expires_at>? AND claimed=0 RETURNING wrapped").bind(owner,stateHash,t).first();
   if(!row)return reply({error:"GitHub callback expired or already used."},409);
   const {verifier}=await openSeal(key,owner,"oauth-state",row.wrapped);
   const grant=await github(network,"/access_token",{oauth:true,body:{client_id:env.GITHUB_CONNECT_CLIENT_ID,client_secret:env.GITHUB_CONNECT_CLIENT_SECRET,code:input.code,redirect_uri:CALLBACK,code_verifier:verifier}});
   const ttl=Number(grant.expires_in);
   if(grant.error||!safeToken(grant.access_token)||!Number.isFinite(ttl)||ttl<30||ttl>86400||String(grant.token_type).toLowerCase()!=="bearer")throw fail("GitHub did not issue an expiring connection.",502);
   const u=await github(network,"/user",{token:grant.access_token});
   if(!numeric(u.id)||!/^[A-Za-z0-9-]{1,100}$/.test(u.login||""))throw fail("GitHub identity could not be verified.",502);
   // Intentionally discard the refresh token. Beta access expires and requires reconnect.
   const wrapped=await seal(key,owner,"user-token",{token:grant.access_token});
   const saved=await db.prepare("INSERT INTO github_editor_grant (owner,gh_id,login,wrapped,expires_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM github_editor_state WHERE owner=? AND state_hash=? AND claimed=1 AND expires_at>?) ON CONFLICT(owner) DO UPDATE SET gh_id=excluded.gh_id,login=excluded.login,wrapped=excluded.wrapped,expires_at=excluded.expires_at RETURNING owner").bind(owner,u.id,u.login,wrapped,t+ttl*1000,owner,stateHash,now()).first();
   if(!saved)return reply({error:"GitHub connection changed while authorizing."},409);
   return reply({connected:true,login:u.login});
  }
  if(op==="forget"){
   await db.batch([db.prepare("DELETE FROM github_editor_state WHERE owner=?").bind(owner),db.prepare("DELETE FROM github_editor_grant WHERE owner=?").bind(owner),db.prepare("DELETE FROM github_edit_preview WHERE owner=?").bind(owner)]);
   return reply({connected:false,localOnly:true});
  }
  if(!["status","installations","repositories","preview_edit","apply_edit"].includes(op))return reply({error:"Invalid GitHub operation."},400);
  const row=await db.prepare("SELECT login,wrapped,expires_at FROM github_editor_grant WHERE owner=? AND expires_at>?").bind(owner,t).first();
  if(!row)return reply(op==="status"?{connected:false,permission:WRITE_MODE(env)?"write":"read",installUrl}:{error:"Connect GitHub first."},op==="status"?200:409);
  if(op==="status")return reply({permission:WRITE_MODE(env)?"write":"read",connected:true,login:row.login,expiresAt:row.expires_at,installUrl});
  const {token}=await openSeal(key,owner,"user-token",row.wrapped);
  if(!safeToken(token))throw fail("Connect GitHub again.",409);
  const writeMode=WRITE_MODE(env);
  if(["preview_edit","apply_edit"].includes(op)){
   if(!writeMode)return reply({error:"This connection is read-only."},403);
   const checked=()=>githubFileEdits({github:(path,body)=>github(network,path,{token,body}),now,makeId:()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,"0")).join(""),decodeBase64:s=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0))),approval:{
    save:async(owner,id,plan,expires)=>{const wrapped=await seal(key,owner,"edit:"+id,plan);await db.prepare("INSERT INTO github_edit_preview (owner,id,wrapped,expires_at) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET id=excluded.id,wrapped=excluded.wrapped,expires_at=excluded.expires_at").bind(owner,id,wrapped,expires).run();},
    claim:async(owner,id,t)=>{const found=await db.prepare("DELETE FROM github_edit_preview WHERE owner=? AND id=? AND expires_at>? RETURNING wrapped").bind(owner,id,t).first();return found?openSeal(key,owner,"edit:"+id,found.wrapped):null;}
   }});
   return reply(await checked()(owner,input));
  }
  if(op==="repositories"&&!numeric(input.installationId))return reply({error:"Select a GitHub installation."},400);
  const installations=await github(network,"/user/installations?per_page=30",{token});
  const readOnly=x=>numeric(x?.id)&&!x.suspended_at&&x.repository_selection==="selected"&&x.permissions?.contents===(writeMode?"write":"read")&&x.permissions?.metadata==="read"&&Object.entries(x.permissions).every(([k,v])=>(k==="contents"&&v===(writeMode?"write":"read"))||(k==="metadata"&&v==="read"));
  const allowed=Array.isArray(installations.installations)?installations.installations.filter(readOnly):[];
  if(op==="installations")return reply({installations:allowed.slice(0,30).map(x=>({id:x.id,owner:clean(x.account?.login,100)})),permission:writeMode?"write":"read"});
  if(!allowed.some(x=>x.id===input.installationId))return reply({error:"That installation does not match the selected repository permissions."},403);
  const p=await github(network,"/user/installations/"+input.installationId+"/repositories?per_page=30",{token});
  return reply({repositories:(Array.isArray(p.repositories)?p.repositories:[]).filter(x=>numeric(x?.id)&&/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(x.full_name||"")).slice(0,30).map(x=>({id:x.id,name:x.full_name,private:x.private===true})),hasMore:Number(p.total_count)>30});
 }catch(e){return reply({error:e.status?e.message:"The GitHub connection could not be completed."},Number.isInteger(e.status)?e.status:502);}
}
