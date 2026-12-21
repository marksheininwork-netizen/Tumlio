
const clean=(s,k)=>String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,k);
const fail=(stage,code)=>Object.assign(new Error("Public MCP did not return a verified result."),{diagnostic:stage+(code?"-"+code:"")});
const st=Object.freeze({initialize:"initialize","notifications/initialized":"notification","tools/list":"discovery","tools/call":"tool"});
const versions=new Set(["2024-11-05","2025-03-26","2025-06-18","2025-11-25","2026-07-28"]);
export async function callReviewedReadOnlyTool(provider, query, network=fetch){
 if(!provider||typeof query!=="string"||!query.trim()||query.length>160||!(provider.inputCheck?provider.inputCheck(query.trim()):/^[\p{L}\p{N} .?'-]+$/u.test(query))||/\b(?:api key|private key|password|token value|bearer)\b/i.test(query))throw Error("Enter a short public docs search without secrets.");
 let endpoint;try{endpoint=new URL(provider.endpoint);}catch{throw Error("Bad public MCP policy.");}
 if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password||endpoint.hash||endpoint.port)throw Error("Bad public MCP policy.");
 let version="2025-11-25",session=null,n=0;
 const signal=AbortSignal.timeout(16000);
 const rpc=async(method,params,notify=false)=>{
  const phase=st[method]; const id=notify?undefined:++n;
  let r;try{r=await network(endpoint.href,{method:"POST",redirect:"manual",signal,headers:{"content-type":"application/json","accept":"application/json, text/event-stream","user-agent":"Tumlio Public MCP",...(method!=="initialize"?{"mcp-protocol-version":version}:{}),...(session?{"mcp-session-id":session}:{})},body:JSON.stringify({jsonrpc:"2.0",id,method,params})});}catch{throw fail(phase,"transport");}
  if(!r.ok||r.redirected)throw fail(phase,"http-"+r.status);
  if(notify){if(![202,204].includes(r.status))throw fail(phase,"status");await r.body?.cancel().catch(()=>{});return;}
  if(method==="initialize"){
   let got=r.headers.get("mcp-session-id");
   if(got&&!/^[!-~]{1,256}$/.test(got))throw fail(phase,"session");session=got;
  }
  const type=r.headers.get("content-type")||"", stream=/^text\/event-stream\b/i.test(type),json=/^application\/json\b/i.test(type);
  if(!stream&&!json||!r.body)throw fail(phase,"content-type");
  const rd=r.body.getReader(),d=new TextDecoder();let total=0,txt="",j;
  const event=block=>{let payload=block.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");if(!payload)return;const x=JSON.parse(payload);if(x?.id===id)j=x;};
  try{
   for(;;){
    const {done,value}=await rd.read();if(done)break;total+=value.byteLength;if(total>210000)throw fail(phase,"size");txt+=d.decode(value,{stream:true});
    if(stream){for(;;){let m=/\r?\n\r?\n/.exec(txt);if(!m)break;event(txt.slice(0,m.index));txt=txt.slice(m.index+m[0].length);if(j)break;}if(j)break;}
   }
   if(!j){txt+=d.decode();if(stream&&txt)event(txt);if(json)j=JSON.parse(txt);}
  }catch(e){if(e?.diagnostic)throw e;throw fail(phase,"parse");}
  finally{void rd.cancel().catch(()=>{});}
  if(j?.jsonrpc!=="2.0"||j.id!==id||j.error||!j.result)throw fail(phase,"rpc");return j.result;
 };
 const info=await rpc("initialize",{protocolVersion:version,capabilities:{},clientInfo:{name:"Tumlio Public MCP",version:"0.2.0"}});
 if(!versions.has(info.protocolVersion)||!info.capabilities?.tools||(!provider.anyServerName&&!provider.serverNames.includes(info.serverInfo?.name)))throw fail("initialize","identity");
 version=info.protocolVersion;
 await rpc("notifications/initialized",undefined,true);
 const tools=await rpc("tools/list",{});
 if(!Array.isArray(tools.tools)||tools.tools.length>50)throw fail("discovery","size");
 const matches=tools.tools.filter(t=>t?.name===provider.tool),schema=matches[0]?.inputSchema;
 if(matches.length!==1||matches[0].annotations?.readOnlyHint===false||schema?.type!=="object"||!schema.properties)throw fail("discovery","schema");
 const args=provider.args(query.trim());
 if((schema.required||[]).some(k=>!Object.hasOwn(args,k))||Object.keys(args).some(k=>schema.properties[k]?.type!=="string"))throw fail("discovery","arguments");
 const r=await rpc("tools/call",{name:provider.tool,arguments:args});
 if(r.isError)throw fail("tool","failed");
 const data=provider.extract(r);
 if(!Array.isArray(data)||!data.length)throw fail("tool","empty");
 return {provider:provider.name,sourceType:"untrusted-public-text",hits:data.slice(0,3).map(item=>({title:clean(item.title||provider.name,120),excerpt:clean(item.excerpt||"",950),url:provider.source(item.url)})).filter(item=>item.excerpt)};
}
export const textOutput=(r)=>Array.isArray(r.content)?r.content.filter(x=>x?.type==="text"&&typeof x.text==="string").map(x=>x.text):[];
export function allowSource(value,hosts,fallback){try{const u=new URL(value);if(u.protocol==="https:"&&hosts.includes(u.hostname)&&!u.port&&!u.username&&!u.password&&u.href.length<=700){u.search="";return u.href;}}catch{}return fallback;}

function parseChunk(r,key){
 for(const x of textOutput(r)){try{const p=JSON.parse(x);if(Array.isArray(p?.[key]))return p[key];}catch{}}
 return [];
}
const common=(r,k,mapper)=>parseChunk(r,k).slice(0,12).map(mapper).filter(x=>typeof x.excerpt==="string"&&x.excerpt.trim());
const catalog=Object.freeze({
 "https://mcp.deepwiki.com/mcp":{
  name:"DeepWiki",endpoint:"https://mcp.deepwiki.com/mcp",serverNames:["DeepWiki"],tool:"read_wiki_structure",inputCheck:q=>/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/.test(q),args:repoName=>({repoName}),
  extract:r=>{const x=r.structuredContent?.result;const values=typeof x==="string"?[x]:Array.isArray(x)?x.filter(y=>typeof y==="string"):textOutput(r);return values.filter(Boolean).map(excerpt=>({title:"Public repository wiki",excerpt}));},source:()=> "https://deepwiki.com/"
 },
 "https://mcp.context7.com/mcp":{
  name:"Context7",endpoint:"https://mcp.context7.com/mcp",serverNames:["Context7"],tool:"resolve-library-id",args:query=>({libraryName:"React",query}),
  extract:r=>textOutput(r).filter(x=>x.trim()).map(excerpt=>({title:"React documentation library matches",excerpt})),source:()=> "https://context7.com/"
 },
 "https://learn.microsoft.com/api/mcp":{
  name:"Microsoft Learn",endpoint:"https://learn.microsoft.com/api/mcp",serverNames:["Microsoft Learn MCP Server"],tool:"microsoft_docs_search",args:query=>({query}),
  extract:r=>common(r,"results",x=>({title:x.title,excerpt:x.content,url:x.url})),source:u=>allowSource(u,["learn.microsoft.com"],"https://learn.microsoft.com/en-us/training/support/mcp")
 },
 "https://developers.openai.com/mcp":{
  name:"OpenAI Developer Docs",endpoint:"https://developers.openai.com/mcp",serverNames:["openai-docs-mcp"],tool:"search_openai_docs",args:query=>({query}),
  extract:r=>common(r,"hits",x=>({title:x.hierarchy?.lvl1||x.hierarchy?.lvl0||"OpenAI Developer Docs",excerpt:x.content,url:x.url})),source:u=>allowSource(u,["developers.openai.com","platform.openai.com"],"https://developers.openai.com/learn/docs-mcp")
 }
});
export async function searchOtherReviewedMcp(endpoint,query,network=fetch){
 if(typeof endpoint!=="string"||!Object.hasOwn(catalog,endpoint))throw Error("Choose a reviewed public MCP.");
 return callReviewedReadOnlyTool(catalog[endpoint],query,network);
}
