// Server-only. Call only after verifying the exact owner's Tumlio session.
const API="https://slack.com/api/";
const RETURN="https://tumlio.wholewren.com/oauth/slack/callback/";
const SCOPE="channels:read,channels:history";
const enc=new TextEncoder(), dec=new TextDecoder();
const id=(s,p)=>typeof s==="string"&&new RegExp("^"+p+"[A-Z0-9]{5,24}$").test(s);
const token=x=>typeof x==="string"&&/^[A-Za-z0-9._~-]{20,2048}$/.test(x);
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const un=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const rand=()=>b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const hash=async x=>b64(await crypto.subtle.digest("SHA-256",enc.encode(x)));
const exact=x=>typeof x==="string"&&x.split(",").sort().join(",")==="channels:history,channels:read";
const bad=()=>Error("Slack did not confirm this pilot operation.");
const blocked=()=>Error("Slack pilot is unavailable for this account.");
const again=()=>Error("Reconnect Slack to continue.");
const busy=()=>Error("Another Slack connection operation is in progress.");
export function makeSlackPilot(env,{network=fetch,clock=Date.now}={}){
 const owner=env.HOME_OPERATOR_ID,team=env.SLACK_PILOT_TEAM_ID,channel=env.SLACK_PILOT_CHANNEL_ID,app=env.SLACK_PILOT_APP_ID,name=env.SLACK_PILOT_CHANNEL_NAME;
 const aad=enc.encode(["tumlio-slack-v1",owner,team,channel,app].join("|"));
 function gate(user){
  if(env.SLACK_PILOT_ENABLED!=="yes"||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(owner||""))||user!==owner||!id(team,"T")||!id(channel,"C")||!id(app,"A")||!/^tumlio-[a-z0-9-]{3,60}$/.test(name||"")||!/^[0-9]{3,24}\.[0-9]{3,24}$/.test(env.SLACK_PILOT_CLIENT_ID||"")||!token(env.SLACK_PILOT_CLIENT_SECRET)||typeof env.SLACK_PILOT_VAULT_KEY!=="string")throw blocked();
 }
 async function key(){
  const k=un(env.SLACK_PILOT_VAULT_KEY);if(k.length!==32)throw blocked();
  return crypto.subtle.importKey("raw",k,"AES-GCM",false,["encrypt","decrypt"]);
 }
 async function seal(d){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  return b64(iv)+"."+b64(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad},await key(),enc.encode(JSON.stringify(d))));
 }
 async function open(blob){
  const [iv,crypt]=blob.split(".");
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un(iv),additionalData:aad},await key(),un(crypt))));
 }
 // Expired concurrent claims are quarantined. Never replay a refresh token
 // after a provider timeout: it may already have been consumed.
 async function prepare(){
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS slack_pilot_v1 (owner TEXT PRIMARY KEY, phase TEXT NOT NULL, state_hash TEXT, state_exp INTEGER, claim TEXT, claim_exp INTEGER, sealed TEXT, expires INTEGER, last_read INTEGER)").run();
  await env.DB.prepare("UPDATE slack_pilot_v1 SET phase='reconnect',claim=NULL,claim_exp=NULL,sealed=NULL,expires=NULL WHERE owner=? AND claim_exp<=? AND phase='busy'").bind(owner,clock()).run();
 }
 const q=(sql,...args)=>env.DB.prepare(sql).bind(...args);
 const row=()=>q("SELECT phase,sealed,expires,last_read FROM slack_pilot_v1 WHERE owner=?",owner).first();
 async function rpc(method,{bearer,params,form,max=65536}={}){
  const endpoint=new URL(API+method);if(params)endpoint.search=new URLSearchParams(params);
  const headers={accept:"application/json",...(bearer?{authorization:"Bearer "+bearer}:{}),...(form?{"content-type":"application/x-www-form-urlencoded"}:{})};
  try{
   const res=await network(endpoint.href,{method:form?"POST":"GET",headers,...(form?{body:new URLSearchParams(form)}:{}),signal:AbortSignal.timeout(7000),redirect:"manual"});
   if(res.status===429){await res.body?.cancel();throw Error("Slack rate-limited the request. Try again later.");}
   if(res.status!==200||!res.body){await res.body?.cancel();throw bad();}
   const rd=res.body.getReader();let bytes=0,text="",complete=false;const d=new TextDecoder();
   try{for(;;){const x=await rd.read();if(x.done){complete=true;break;}bytes+=x.value.byteLength;if(bytes>max)throw bad();text+=d.decode(x.value,{stream:true});}text+=d.decode();}
   finally{if(!complete)await rd.cancel().catch(()=>{});rd.releaseLock();}
   const data=JSON.parse(text);
   if(data?.ok!==true){if(["invalid_auth","token_revoked","token_expired","account_inactive"].includes(data?.error))throw again();throw bad();}
   return data;
  }catch(e){if(e.message==="Slack rate-limited the request. Try again later."||e.message===again().message)throw e;throw bad();}
 }
 async function swap(extra,prior){
  const d=await rpc("oauth.v2.access",{max:16384,form:{client_id:env.SLACK_PILOT_CLIENT_ID,client_secret:env.SLACK_PILOT_CLIENT_SECRET,...extra}});
  if(d.is_enterprise_install===true||d.token_type!=="bot"||!token(d.access_token)||!token(d.refresh_token)||d.access_token===d.refresh_token||
   !Number.isSafeInteger(d.expires_in)||d.expires_in<61||d.expires_in>43200||
   ((!prior||d.scope!==undefined)&&!exact(d.scope))||
   ((!prior||d.team!==undefined)&&d.team?.id!==team)||
   ((!prior||d.app_id!==undefined)&&d.app_id!==app)||
   d.authed_user?.access_token||d.authed_user?.refresh_token||
   (prior&&d.refresh_token===prior.refresh))throw bad();
  const a=await rpc("auth.test",{max:16384,form:{},bearer:d.access_token});
  if(a.team_id!==team||!id(a.bot_id,"B")||!id(a.user_id,"U")||
   (d.bot_user_id&&d.bot_user_id!==a.user_id)||(prior&&(a.bot_id!==prior.bot||a.user_id!==prior.user)))throw bad();
  return {access:d.access_token,refresh:d.refresh_token,expires:clock()+d.expires_in*1000,bot:a.bot_id,user:a.user_id};
 }
 async function save(claim,bundle){
  const r=await q("UPDATE slack_pilot_v1 SET phase=?,sealed=?,expires=?,claim=NULL,claim_exp=NULL,last_read=NULL WHERE owner=? AND phase='busy' AND claim=? AND claim_exp>?",bundle?"active":"reconnect",bundle?await seal(bundle):null,bundle?.expires??null,owner,claim,clock()).run();
  if(r.meta?.changes!==1)throw again();
 }
 async function once(claim,fn){
  try{const d=await fn();await save(claim,d);return d;}
  catch{await save(claim,null).catch(()=>{});throw again();}
 }
 async function current(){
  const c=await row();
  if(c?.phase==="busy")throw busy();
  if(c?.phase!=="active"||!c.sealed)throw again();
  const d=await open(c.sealed).catch(()=>{throw again();});
  if(Number.isSafeInteger(d.expires)&&d.expires>clock()+60000)return d;
  const claim=rand(),t=clock();
  const r=await q("UPDATE slack_pilot_v1 SET phase='busy',claim=?,claim_exp=? WHERE owner=? AND phase='active' AND sealed=? AND expires<=?",claim,t+90000,owner,c.sealed,t+60000).run();
  if(r.meta?.changes!==1)throw busy();
  return once(claim,()=>swap({grant_type:"refresh_token",refresh_token:d.refresh},d));
 }
 return Object.freeze({
  async begin(user){
   gate(user);await key();await prepare();const state=rand();
   const r=await q("INSERT INTO slack_pilot_v1(owner,phase,state_hash,state_exp) VALUES(?,'off',?,?) ON CONFLICT(owner) DO UPDATE SET state_hash=excluded.state_hash,state_exp=excluded.state_exp WHERE phase<>'busy'",owner,await hash(state),clock()+600000).run();
   if(r.meta?.changes!==1)throw busy();
   const url=new URL("https://slack.com/oauth/v2/authorize");
   url.search=new URLSearchParams({client_id:env.SLACK_PILOT_CLIENT_ID,scope:SCOPE,redirect_uri:RETURN,state,team});
   return {authorizeUrl:url.href};
  },
  async finish(user,input){
   gate(user);if(typeof input?.state!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(input.state)||typeof input.code!=="string"||!/^[A-Za-z0-9._~-]{10,1024}$/.test(input.code))throw bad();
   await key();await prepare();const claim=rand(),t=clock();
   const r=await q("UPDATE slack_pilot_v1 SET phase='busy',claim=?,claim_exp=?,state_hash=NULL,state_exp=NULL WHERE owner=? AND phase<>'busy' AND state_hash=? AND state_exp>?",claim,t+90000,owner,await hash(input.state),t).run();
   if(r.meta?.changes!==1)throw Error("Slack connection request expired or already used.");
   await once(claim,()=>swap({code:input.code,redirect_uri:RETURN}));
   return {authorizationStored:true,channelReadVerified:false};
  },
  async status(user){
   gate(user);await prepare();const c=await row();
   return {authorizationStored:c?.phase==="active",pending:c?.phase==="busy",reconnect:c?.phase==="reconnect"};
  },
  async read(user){
   gate(user);await prepare();const d=await current();
   const c=(await rpc("conversations.info",{bearer:d.access,params:{channel},max:32768})).channel;
   if(c?.id!==channel||c?.name!==name||c.is_channel!==true||c.is_member!==true||c.is_private!==false||c.is_shared!==false||c.is_ext_shared===true||c.is_org_shared===true||c.is_archived===true||c.is_im===true||c.is_mpim===true)
    throw Error("Slack did not verify the configured public test channel and bot membership.");
   // Reserve one history read per minute and fail closed if the grant changed.
   const t=clock();
   const guard=await row();
   if(guard?.phase!=="active"||!guard.sealed||(await open(guard.sealed).catch(()=>null))?.access!==d.access)throw again();
   const reserve=await q("UPDATE slack_pilot_v1 SET last_read=? WHERE owner=? AND phase='active' AND sealed=? AND (last_read IS NULL OR last_read<=?)",t,owner,guard.sealed,t-60000).run();
   if(reserve.meta?.changes!==1)throw Error("The Slack pilot allows one history read per minute.");
   const h=await rpc("conversations.history",{bearer:d.access,params:{channel,limit:"8"}});
   if((await row())?.sealed!==guard.sealed)throw again();
   if(!Array.isArray(h.messages))throw bad();
   const messages=h.messages.slice(0,8).filter(m=>m?.type==="message"&&!m.subtype&&typeof m.text==="string")
    .map(m=>m.text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g,"").slice(0,400));
   return {channel:name,channelReadVerified:true,messages,untrusted:true};
  },
  async forgetLocally(user){
   gate(user);await prepare();
   const r=await q("DELETE FROM slack_pilot_v1 WHERE owner=? AND phase<>'busy'",owner).run();
   if(r.meta?.changes!==1&&(await row())?.phase==="busy")throw busy();
   return {authorizationStored:false,slackAppStillInstalled:true};
  }
 });
}
