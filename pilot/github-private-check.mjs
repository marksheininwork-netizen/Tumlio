// Server-only. This staged adapter verifies installation boundaries; it reads no repository files.
const API="https://api.github.com";
const SANDBOX="marksheininwork-netizen/Tumlio-Pilot-Sandbox";
const INSTALLATION="195426636";
const PREVIEW_FILES=Object.freeze({readme:"README.md",demo:"demo-site.txt"});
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
// This probe deals only with the synthetic README in the installed private sandbox.
const MCP="https://api.githubcopilot.com/mcp/";
const toolName="get_file_contents";
const versions=new Set(["2025-03-26","2025-06-18","2025-11-25","2026-07-28"]);
async function testRemoteGitHubMcp(token,expected,network){
 const [owner,repo]=SANDBOX.split("/");
 const signal=AbortSignal.timeout(17000);let version="2025-11-25",session=null,n=0;
 async function rpc(method,params,isNotice=false){
  const id=isNotice?undefined:++n;let res;
  try{res=await network(MCP,{method:"POST",redirect:"manual",signal,headers:{Authorization:"Bearer "+token,Accept:"application/json, text/event-stream","Content-Type":"application/json","User-Agent":"Tumlio GitHub MCP sandbox test","X-MCP-Readonly":"true","X-MCP-Tools":toolName,...(id===1?{}:{"MCP-Protocol-Version":version}),...(session?{"Mcp-Session-Id":session}:{})},body:JSON.stringify({jsonrpc:"2.0",id,method,params})});}catch{throw Error("mcp-transport");}
  if(res.status===401||res.status===403){void res.body?.cancel().catch(()=>{});throw Error("mcp-auth-"+res.status);}
  if(!res.ok||res.redirected)throw Error("mcp-http-"+res.status);
  if(isNotice){void res.body?.cancel().catch(()=>{});if(![202,204].includes(res.status))throw Error("mcp-notice");return null;}
  if(id===1){const sess=res.headers.get("Mcp-Session-Id");if(sess&&!/^[!-~]{1,160}$/.test(sess))throw Error("mcp-session");session=sess;}
  const mime=res.headers.get("content-type")||"", sse=/^text\/event-stream\b/i.test(mime);
  const reader=res.body?.getReader();if(!reader||(!sse&&!/^application\/json\b/i.test(mime)))throw Error("mcp-response-type");
  const td=new TextDecoder();let buf="",result=null,t=0;
  function event(x){const raw=x.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");if(raw){const o=JSON.parse(raw);if(o?.id===id)result=o;}}
  try{for(;;){const {done,value}=await reader.read();if(done)break;t+=value.byteLength;if(t>96000)throw Error("mcp-response-size");buf+=td.decode(value,{stream:true});if(sse){let sep;while((sep=/\r?\n\r?\n/.exec(buf))){event(buf.slice(0,sep.index));buf=buf.slice(sep.index+sep[0].length);if(result)break;}if(result)break;}}
   if(!result){buf+=td.decode();if(sse){if(buf)event(buf);}else result=JSON.parse(buf);}
  }finally{void reader.cancel().catch(()=>{});}
  if(result?.jsonrpc!=="2.0"||result.id!==id||result.error||!result.result)throw Error("mcp-rpc");return result.result;
 }
 const init=await rpc("initialize",{protocolVersion:version,capabilities:{},clientInfo:{name:"Tumlio GitHub Sandbox",version:"0.1.0"}});
 if(!versions.has(init.protocolVersion)||!init.capabilities?.tools)throw Error("mcp-protocol");version=init.protocolVersion;
 await rpc("notifications/initialized",undefined,true);
 const list=await rpc("tools/list",{}), matched=Array.isArray(list.tools)?list.tools.filter(x=>x?.name===toolName):[];
 const tool=matched[0],arg=tool?.inputSchema;
 if(matched.length!==1||tool.annotations?.readOnlyHint!==true||tool.annotations?.destructiveHint===true||!["owner","repo","path"].every(k=>arg?.properties?.[k]?.type==="string")||!Array.isArray(arg.required)||!arg.required.every(k=>["owner","repo","path"].includes(k)))throw Error("mcp-tool-policy");
 const response=await rpc("tools/call",{name:toolName,arguments:{owner,repo,path:"README.md"}});
 if(response.isError||!Array.isArray(response.content)||response.content.length>8)throw Error("mcp-file");
 // The authenticated call is already pinned to owner, repository and README.md.
 // GitHub exposes file bytes as a text resource or a success message with the Git blob SHA.
 const sameText=v=>typeof v==="string"&&v.length<=2000&&v.replace(/\r\n/g,"\n").trimEnd()===expected.preview.replace(/\r\n/g,"\n").trimEnd();
 const sameSha=v=>typeof v==="string"&&/^[a-fA-F0-9]{40}$/.test(v)&&v.toLowerCase()===expected.sha.toLowerCase();
 const sameResource=response.content.some(x=>x?.type==="resource"&&sameText(x.resource?.text));
 let sameReply=false;
 for(const x of response.content){if(x?.type!=="text"||typeof x.text!=="string"||x.text.length>8192)continue;
  if(sameText(x.text)||sameSha(/^successfully downloaded text file \(SHA: ([a-f0-9]{40})\)\.?$/i.exec(x.text.trim())?.[1])){sameReply=true;break;}
  try{const j=JSON.parse(x.text),q=j?.content&&typeof j.content==="object"?j.content:j;
   if(q?.path==="README.md"&&(sameSha(q.sha)||sameText(q.text)||(q.encoding==="base64"&&typeof q.content==="string"&&q.content.length<=2600&&sameText(new TextDecoder().decode(Uint8Array.from(atob(q.content.replace(/\s/g,"")),c=>c.charCodeAt(0))))))){sameReply=true;break;}
  }catch{}
 }
 if(!sameResource&&!sameReply)throw Error("mcp-file-not-matched");
 return {verified:true,tool:toolName,path:"README.md",match:true};
}
export async function verifyGitHubInstallation({env,approvedOperatorId,sessionUserId,network=fetch,now=Date.now(),fileId,mcp=false}){
 if(env.GITHUB_SANDBOX_VERIFIED_SETUP!=="yes"||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(approvedOperatorId||"")||sessionUserId!==approvedOperatorId)throw Error("Private GitHub pilot is not enabled for this account.");
 const path=mcp?PREVIEW_FILES.readme:fileId===undefined?null:Object.hasOwn(PREVIEW_FILES,fileId)?PREVIEW_FILES[fileId]:false;
 if(path===false)throw Error("Choose a listed sandbox file.");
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
  let file=null;
  if(path){
   const f=await request(network,"/repos/"+SANDBOX+"/contents/"+encodeURIComponent(path),"GET",token);
   if(f.status!==200||Number(f.headers.get("content-length"))>8192)throw Error();
   const raw=await f.text();if(raw.length>8192)throw Error();
   const j=JSON.parse(raw);
   if(j.type!=="file"||j.path!==path||j.encoding!=="base64"||!Number.isInteger(j.size)||j.size<1||j.size>1800||typeof j.content!=="string"||j.content.length>2600||!/^[a-f0-9]{40}$/i.test(j.sha||""))throw Error();
   const bytes=Uint8Array.from(atob(j.content.replace(/\s/g,"")),ch=>ch.charCodeAt(0));
   if(bytes.length!==j.size)throw Error();
   const preview=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
   if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(preview))throw Error();
   file={path,preview,...(mcp?{sha:j.sha}:{})};
  }
  let mcpResult;if(mcp){try{mcpResult=await testRemoteGitHubMcp(token,file,network);}catch(e){const err=typeof e?.message==="string"&&/^mcp-[a-z0-9-]{1,32}$/.test(e.message)?e.message:"mcp-response";mcpResult={verified:false,diagnostic:err};}}
  result={repo:SANDBOX,permissions:{contents:"read",metadata:"read"},verified:true,...(mcp?{mcp:mcpResult}:file?{file}:{})};
 }catch{}finally{
  if(token){try{revoked=(await request(network,"/installation/token","DELETE",token)).status===204;}catch{}}
 }
 if(!result||!revoked)throw Error("GitHub sandbox isolation or token cleanup was not confirmed.");
 return result;
}
