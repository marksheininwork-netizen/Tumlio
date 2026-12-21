
// Staged authorization-code handoff; not mounted on a live route.
// Call only with a reviewed provider policy. Keep all verifier/token values server-side.
// Storage must atomically consume a state belonging to the caller, even during concurrent callbacks.
const bytes=new TextEncoder();
const encode=v=>btoa(String.fromCharCode(...new Uint8Array(v))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const digest=async v=>encode(await crypto.subtle.digest("SHA-256",bytes.encode(v)));
const nonce=()=>encode(crypto.getRandomValues(new Uint8Array(32)));
const validScope=v=>typeof v==="string"&&/^[A-Za-z0-9_:.-]{1,60}$/.test(v);
const validActor=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const exactHttps=value=>{let u;try{u=new URL(value);}catch{throw Error("Invalid reviewed OAuth policy.");}if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.port)throw Error("Invalid reviewed OAuth policy.");return u;};
function validatePolicy(p){
 if(!p||!validActor(p.id)||!Array.isArray(p.scopes)||!p.scopes.length||p.scopes.some(x=>!validScope(x)))throw Error("Invalid reviewed OAuth policy.");
 const issuer=exactHttps(p.issuer), auth=exactHttps(p.authorize), token=exactHttps(p.token);
 const redirect=exactHttps(p.redirect),resource=exactHttps(p.resource);
 const client=(p.confidential||p.dynamic)?{href:p.clientId,origin:exactHttps(p.clientOrigin).origin}:exactHttps(p.clientId);
 if(p.dynamic&&!/^[A-Za-z0-9._-]{8,240}$/.test(p.clientId||""))throw Error("Invalid reviewed OAuth policy.");
 if(p.confidential&&(!/^[A-Za-z0-9._-]{8,240}$/.test(p.clientId||"")||typeof p.clientSecret!=="string"||!(/^[!-~]{12,1000}$/).test(p.clientSecret)))throw Error("Invalid reviewed OAuth policy.");
 if(auth.origin!==(p.authorizeOrigin||issuer.origin)||token.origin!==(p.tokenOrigin||issuer.origin)||redirect.origin!==client.origin)throw Error("Invalid reviewed OAuth policy.");
 return {issuer,auth,token,client,redirect,resource};
}
export function makeMcpOAuthHandoff({policy,store,network=fetch,now=Date.now,disposeUnverified}){
 const urls=validatePolicy(policy);
 if(typeof store?.put!=="function"||typeof store?.claim!=="function")throw Error("Server state store is required.");
 const begin=async({actor,scope})=>{
  if(!validActor(actor)||!validScope(scope)||!policy.scopes.includes(scope))throw Error("Select an approved scope before connecting.");
  const state=nonce(), verifier=nonce(), exp=now()+300000;
  const s=await digest(state);
  await store.put({state:s,verifier,actor,scope,provider:policy.id,exp});
  const u=new URL(urls.auth);
  u.search=new URLSearchParams({response_type:"code",client_id:urls.client.href,redirect_uri:urls.redirect.href,resource:urls.resource.href,scope,state,code_challenge:await digest(verifier),code_challenge_method:"S256"}).toString();
  return {authorizationUrl:u.href,expiresAt:exp};
 };
 const finish=async({actor,state,code,issuer,error})=>{
  if(!validActor(actor)||typeof state!=="string"||!(/^[A-Za-z0-9_-]{43}$/).test(state))throw Error("Invalid or expired OAuth state.");
  if(issuer!==undefined&&issuer!==urls.issuer.href&&issuer!==urls.issuer.origin)throw Error("Unexpected OAuth issuer.");
  const s=await digest(state);
  const grant=await store.claim({state:s,actor,provider:policy.id,now:now()});
  if(!grant||grant.actor!==actor||grant.provider!==policy.id||grant.exp<=now()||!policy.scopes.includes(grant.scope)||!(/^[A-Za-z0-9_-]{43}$/).test(grant.verifier||""))throw Error("Invalid or expired OAuth state.");
  if(error)return {status:"cancelled"};
  if(typeof code!=="string"||!(/^[!-~]{1,2000}$/).test(code))throw Error("Invalid authorization code.");
  const body=new URLSearchParams({grant_type:"authorization_code",code,client_id:urls.client.href,redirect_uri:urls.redirect.href,resource:urls.resource.href,code_verifier:grant.verifier});
  const headers={accept:"application/json","content-type":"application/x-www-form-urlencoded"};
  if(policy.confidential){if(policy.clientMethod==="client_secret_basic"){body.delete("client_id");headers.authorization="Basic "+btoa(encodeURIComponent(policy.clientId)+":"+encodeURIComponent(policy.clientSecret));}else body.set("client_secret",policy.clientSecret);}
  const response=await network(urls.token.href,{method:"POST",headers,body,redirect:"manual",signal:AbortSignal.timeout(7000)});
  if(!response.ok||response.redirected||response.status!==200||!/^application\/json\b/i.test(response.headers.get("content-type")||"")||!response.body)throw Error("OAuth exchange could not be verified.");
  const rd=response.body.getReader(),d=new TextDecoder();let size=0,txt="";
  try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>20000)throw Error("OAuth exchange could not be verified.");txt+=d.decode(value,{stream:true});}txt+=d.decode();}
  finally{await rd.cancel().catch(()=>{});}
  let j;try{j=JSON.parse(txt);}catch{throw Error("OAuth exchange could not be verified.");}
  const shaped=x=>typeof x==="string"&&/^[!-~]{20,8192}$/.test(x);
  if((j.scope??(policy.implicitScope===true?grant.scope:null))!==grant.scope||String(j.token_type).toLowerCase()!=="bearer"||!shaped(j.access_token)||!Number.isInteger(j.expires_in)||j.expires_in<1||j.expires_in>86400||j.refresh_token){
   if(typeof disposeUnverified==="function")for(const t of [j.refresh_token,j.access_token].filter(shaped)){try{await disposeUnverified(t);}catch{}}
   throw Error("OAuth exchange could not be verified.");
  }
  // Intentionally exclude refresh tokens here. The caller must pass the access token only to a sealed
  // server-side vault; expose neither this object nor provider tokens through browser responses.
  return {status:"consented",serverOnly:{accessToken:j.access_token,expiresAt:now()+j.expires_in*1000,scope:grant.scope}};
 };
 return {begin,finish};
}
