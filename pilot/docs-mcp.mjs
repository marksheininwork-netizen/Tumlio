const ENDPOINT="https://docs.mcp.cloudflare.com/mcp";
const NAME="search_cloudflare_documentation";
const VERSION="2025-11-25";
const fail=(code="invalid")=>Object.assign(new Error("Cloudflare docs connection did not return a valid result."),{diagnostic:code});
export async function searchApprovedMcpDocs({authorized=false,input,network=fetch}={}) {
 if(authorized!==true)throw new Error("Docs MCP is not enabled for this account.");
 if(!input||typeof input!=="object"||Object.keys(input).length!==1||typeof input.query!=="string")throw new Error("Enter a public docs search.");
 const query=input.query.trim();
 if(!query||query.length>160||!/^[\p{L}\p{N} .?'-]+$/u.test(query)||/\b(?:ghp_|github_pat_|sk-|api key|private key|password|token value|bearer)\b/i.test(query))throw new Error("Enter a short public docs search without secrets.");
 const signal=AbortSignal.timeout(12000);
 let session, n=0, phase="initialize";
 const rpc=async(method,params,notify=false)=>{
  phase=({initialize:"initialize","notifications/initialized":"notification","tools/list":"discovery","tools/call":"search"})[method];
  const id=notify?undefined:++n;
  const r=await network(ENDPOINT,{method:"POST",redirect:"manual",signal,
   headers:{"content-type":"application/json","accept":"application/json, text/event-stream","user-agent":"Tumlio Public Docs MCP",...(n>1||notify?{"mcp-protocol-version":VERSION}:{}),...(session?{"mcp-session-id":session}:{})},
   body:JSON.stringify({jsonrpc:"2.0",id,method,params})});
  if(!r.ok||r.redirected)throw fail(phase+"-http-"+r.status);
  if(notify){if(r.status!==202&&r.status!==204)throw fail("notification-status-"+r.status);return;}
  if(method==="initialize"){
   const received=r.headers.get("mcp-session-id");
   if(received&&!/^[!-~]{1,256}$/.test(received))throw fail();session=received;
  }
  const rd=r.body?.getReader();if(!rd)throw fail();
  let total=0,txt="";const d=new TextDecoder();
  try{for(;;){const {done,value}=await rd.read();if(done)break;total+=value.byteLength;if(total>128000)throw fail();txt+=d.decode(value,{stream:true});}txt+=d.decode();}finally{void rd.cancel().catch(()=>{});}
  let j; const type=r.headers.get("content-type")||"";
  if(/^application\/json\b/i.test(type))j=JSON.parse(txt);
  else if(/^text\/event-stream\b/i.test(type)){const events=txt.split(/\r?\n\r?\n/).filter(Boolean);if(events.length>10)throw fail();for(const e of events){const data=e.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");if(!data)continue;const candidate=JSON.parse(data);if(candidate?.id===id&&!j)j=candidate;}}
  if(j?.jsonrpc!=="2.0"||j.id!==id||j.error||!j.result)throw fail(); return j.result;
 };
 try{
  const init=await rpc("initialize",{protocolVersion:VERSION,capabilities:{},clientInfo:{name:"Tumlio Docs Beta",version:"0.1.0"}});
  if(init.protocolVersion!==VERSION||!init.capabilities?.tools||init.serverInfo?.name!=="docs-ai-search")throw fail();
  await rpc("notifications/initialized",undefined,true);
  const list=await rpc("tools/list",{});
  if(!Array.isArray(list.tools)||list.tools.length>32)throw fail();
  const matches=list.tools.filter(t=>t?.name===NAME);
  const schema=matches[0]?.inputSchema;
  if(matches.length!==1||matches[0]?.annotations?.readOnlyHint!==true||schema?.type!=="object"||schema?.properties?.query?.type!=="string"||Object.keys(schema.properties).join()!=="query"||schema.required?.join()!=="query")throw fail();
  const answer=await rpc("tools/call",{name:NAME,arguments:{query}});
  if(answer.isError||!Array.isArray(answer.structuredContent?.results))throw fail();
  const plain=(s,k)=>s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,k);
  const hits=[];
  for(const item of answer.structuredContent.results.slice(0,20)){
   if(typeof item?.url!=="string"||typeof item.title!=="string"||typeof item.text!=="string")continue;
   let u;try{u=new URL(item.url)}catch{continue}
   if(u.origin!=="https://developers.cloudflare.com"||u.username||u.password||u.href.length>500)continue;
   u.search="";hits.push({url:u.href,title:plain(item.title,120),excerpt:plain(item.text,600)});if(hits.length===3)break;
  }
  return {provider:"Cloudflare public docs",sourceType:"untrusted-public-text",hits};
 }catch(e){throw fail(e?.diagnostic&&e.diagnostic!=="invalid"?e.diagnostic:phase+"-"+(e?.name==="TimeoutError"?"timeout":e?.name==="TypeError"?"transport":"invalid"));}
}
