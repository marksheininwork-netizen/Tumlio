// Server-only. This staged adapter verifies installation boundaries; it reads no repository files.
const API="https://api.github.com";
const SANDBOX="marksheininwork-netizen/Tumlio-Pilot-Sandbox";
const INSTALLATION="195426636";
const encoder=new TextEncoder();
const b64url=(b)=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const jsonPart=(x)=>b64url(encoder.encode(JSON.stringify(x)));
async function signAppJWT(env,now){
 const issuer=env.GITHUB_PILOT_CLIENT_ID,secret=env.GITHUB_PILOT_PKCS8;
 if(!/^[A-Za-z0-9_]{6,80}$/.test(issuer||"")||typeof secret!=="string"||secret.length>12000)throw Error("GitHub App credential not configured.");
 const key=await crypto.subtle.importKey("pkcs8",Uint8Array.from(atob(secret),c=>c.charCodeAt(0)),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const t=Math.floor(now/1000);
 const unsigned=jsonPart({alg:"RS256",typ:"JWT"})+"."+jsonPart({iat:t-60,exp:t+300,iss:issuer});
 const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,encoder.encode(unsigned));
 return unsigned+"."+b64url(sig);
}
async function request(network,path,method,token,body){
 return network(API+path,{method,headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","User-Agent":"Tumlio GitHub Sandbox Pilot",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:"manual",signal:AbortSignal.timeout(6500)});
}
export async function verifyGitHubInstallation({env,approvedOperatorId,sessionUserId,network=fetch,now=Date.now()}){
 if(env.GITHUB_SANDBOX_VERIFIED_SETUP!=="yes"||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(approvedOperatorId||"")||sessionUserId!==approvedOperatorId)throw Error("Private GitHub pilot is not enabled for this account.");
 let token=null, result=null, revoked=false;
 try{
  const jwt=await signAppJWT(env,now);
  const mint=await request(network,"/app/installations/"+INSTALLATION+"/access_tokens","POST",jwt,{repositories:["Tumlio-Pilot-Sandbox"],permissions:{contents:"read",metadata:"read"}});
  if(mint.status!==201)throw Error();
  const a=await mint.json();
  // GitHub installation tokens are opaque; reject only unsafe HTTP header values.
  if(typeof a.token!=="string"||!(/^[!-~]{20,8192}$/).test(a.token))throw Error();
  token=a.token;
  const scopes=a.permissions||{},exp=Date.parse(a.expires_at);
  if(scopes.contents!=="read"||scopes.metadata!=="read"||Object.keys(scopes).some(k=>!["contents","metadata"].includes(k))||!Number.isFinite(exp)||exp<=now||exp>now+3700000)throw Error();
  const repos=await request(network,"/installation/repositories?per_page=2","GET",token);
  if(repos.status!==200)throw Error();
  const b=await repos.json();
  if(b.total_count!==1||b.repositories?.length!==1||b.repositories[0].full_name?.toLowerCase()!==SANDBOX.toLowerCase()||b.repositories[0].private!==true)throw Error();
  result={repo:SANDBOX,permissions:{contents:"read",metadata:"read"},verified:true};
 }catch{}finally{
  if(token){try{revoked=(await request(network,"/installation/token","DELETE",token)).status===204;}catch{}}
 }
 if(!result||!revoked)throw Error("GitHub sandbox isolation or token cleanup was not confirmed.");
 return result;
}
