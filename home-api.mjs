import { PROVIDERS } from './provider-catalog.mjs';
const AUTH_ORIGIN='https://trilsfdntuzufruodxjv.supabase.co';
const PILOT_ORIGIN='https://tumlio-planner-pilot.marksheininwork.workers.dev';
const HEAD={'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff'};
const ok=(obj,s=200)=>new Response(JSON.stringify(obj),{status:s,headers:HEAD});
const validId=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(x);
async function authorized(request,env,network){
 const bearer=request.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{30,8192}$/.test(bearer))return false;
 if(!validId(env.HOME_OPERATOR_ID)||!env.SUPABASE_PUBLISHABLE_KEY||!env.PILOT_TOKEN)return false;
 try{
  const verified=await network(AUTH_ORIGIN+'/auth/v1/user',{headers:{authorization:bearer,apikey:env.SUPABASE_PUBLISHABLE_KEY},redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!verified.ok)return false;
  const user=await verified.json();return user.id===env.HOME_OPERATOR_ID&&Boolean(user.email_confirmed_at);
 }catch{return false;}
}
async function body(request){
 if(!/^application\/json(?:$|;)/i.test(request.headers.get('content-type')||''))return null;
 const rd=request.body?.getReader();if(!rd)return null;
 const dec=new TextDecoder();let n=0,s='';
 while(true){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>10000){await rd.cancel();return null;}s+=dec.decode(value,{stream:true});}
 try{return JSON.parse(s+dec.decode());}catch{return null;}
}
export async function homeApi(request,env={},network=fetch){
 const url=new URL(request.url);const path=url.pathname;
 const demo=env.HOME_MODE==='demo';
 const live=env.HOME_MODE==='pilot'&&url.origin===env.HOME_ALLOWED_ORIGIN&&await authorized(request,env,network);
 const config={mode:demo?'demo':live?'pilot':'off', providers:PROVIDERS.map(({id,state})=>({id,state:id==='cloudflare'&&live?'connected':state}))};
 if(path==='/api/home-chat/config'&&request.method==='GET')return ok(config);
 if(!['/api/home-chat/message','/api/home-chat/turns','/api/home-chat/retry'].includes(path))return ok({error:'Not found'},404);
 if(!demo&&!live)return ok({error:'Live chat needs the private pilot connection.'},403);
 if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return ok({error:'Unexpected request origin.'},403);
 if(path==='/api/home-chat/turns'&&request.method==='GET'){
  const thread=url.searchParams.get('thread');if(!validId(thread))return ok({error:'Invalid chat reference.'},400);
  if(demo)return ok({turns:[]});
  return relay('/turns?thread='+encodeURIComponent(thread),env,network);
 }
 if(request.method!=='POST'||path==='/api/home-chat/turns')return ok({error:'Use the correct request method.'},405);
 const v=await body(request);
 if(!v||!validId(v.id)||!validId(v.thread))return ok({error:'Invalid message reference.'},400);
 if(v.provider!=='cloudflare')return ok({error:'This provider is not connected. No message was sent.'},409);
 if(path==='/api/home-chat/retry'){if(demo)return ok({error:'Sample replies don’t need retry.'},409);return relay('/retry',env,network,{id:v.id,thread:v.thread});}
 if(typeof v.message!=='string'||!v.message.trim()||v.message.length>4000)return ok({error:'Enter up to 4,000 characters.'},400);
 if(demo)return ok({sample:{title:'Sample website plan',goal:'Turn a short brief into a draft people can review.',steps:['Confirm the audience and the main action.','Draft a Home page and one supporting page.','Check the mobile preview before asking to publish.'],question:'What is the one thing visitors should be able to do?' }});
 return relay('/turns',env,network,{id:v.id,thread:v.thread,message:v.message.trim()});
}
async function relay(path,env,network,payload){
 try{
 const r=await network(PILOT_ORIGIN+path,{method:payload?'POST':'GET',headers:{authorization:'Bearer '+env.PILOT_TOKEN,...(payload?{'content-type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),redirect:'error',signal:AbortSignal.timeout(12000)});
 const v=await r.json();if(!r.ok)return ok({error:r.status===409?'One message is still waiting for a plan.':'The private pilot is unavailable.'},r.status===409?409:503);
 return ok(v,r.status);
 }catch{return ok({error:'The private pilot is unavailable.'},503);}
}