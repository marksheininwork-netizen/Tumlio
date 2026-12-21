
const el=id=>document.getElementById(id);
const verdict=el("verdict"), input=el("endpoint"), open=el("discover"), status=el("status"), panel=el("panel"), picker=el("tool"), argsBox=el("args"), agree=el("agree"), run=el("run"), out=el("result"), note=el("toolNote");
const versions=new Set(["2024-11-05","2025-03-26","2025-06-18","2025-11-25","2026-07-28"]);
const clean=(v,n)=>String(v).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,n);
const endpointOf=(v)=>{
 let u;try{u=new URL(v.trim());}catch{return null;}
 const host=u.hostname.toLowerCase(),parts=host.split(".");
 if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash||u.href.length>400||parts.length<2||!parts.every(l=>/^[a-z0-9][a-z0-9-]{0,62}$/.test(l)&&!l.endsWith("-"))||!/^[a-z]{2,}$/.test(parts.at(-1))||/\.(local|internal|localhost|test|invalid|lan|home|onion|example)$/.test(host))return null;
 const query=[...u.searchParams];if(query.length>1||(query[0]&&(query[0][0]!=="tools"||!/^[a-z0-9_,.-]{1,140}$/i.test(query[0][1]))))return null;
 return u.href;
};
function approved(t){
 const props=t.inputSchema?.properties||{},keys=Object.keys(props),req=t.inputSchema?.required||[];
 return t.annotations?.readOnlyHint===true&&t.annotations.destructiveHint===false&&
 /(?:^|[_-])(?:search|list|get|read|lookup|resolve|query)(?:$|[_-])/i.test(t.name)&&
 !/(?:exploit|shell|execute|command|intrusion|credential|secret|token|payment|transfer|wallet|purchase|deploy|delete|update|edit|write|publish|send|internal|private|offensive|bypass|inject)/i.test(t.name)&&
 (t.inputSchema?.type===undefined||t.inputSchema.type==="object")&&keys.length<=12&&Array.isArray(req)&&req.every(k=>keys.includes(k)&&["string","integer","number","boolean"].includes(props[k]?.type))&&keys.every(k=>/^[a-zA-Z][a-zA-Z0-9_-]{0,40}$/.test(k)&&!/(password|token|secret|auth|api.?key|url|endpoint|webhook|cookie|command)/i.test(k));
}
function result(code,label,message){const e=new Error(message);e.code=code;e.label=label;return e;}
export function classifyHTTP(status){
 if(status===401)return result("sign-in","Sign-in required","The server returned HTTP 401. No credentials were sent. It may need OAuth or an API key; this response alone doesn’t tell us which.");
 if(status===403)return result("denied","Direct access denied","The server returned HTTP 403. It didn’t let the public Lab read its tools. No credentials were sent.");
 if(status===404||status===405)return result("endpoint","MCP endpoint not available","The URL returned HTTP "+status+" for a Streamable HTTP MCP request. Check the provider’s exact MCP URL and transport.");
 if(status===429||status===402)return result("limited","Provider limit","The server returned HTTP "+status+". No paid fallback ran.");
 return result("rejected","Request rejected","The server returned HTTP "+status+" for the MCP request. No tool ran.");
}
function show(label,message,code){verdict.hidden=false;verdict.textContent=label;verdict.dataset.outcome=code;status.textContent=message;}
function rpcClient(url){
 let version="2025-11-25",session=null,n=0;
 const rpc=async(method,params,notify=false)=>{
  const id=notify?undefined:++n;
  let r;try{r=await fetch(url,{method:"POST",mode:"cors",cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal:AbortSignal.timeout(10500),headers:{"content-type":"application/json","accept":"application/json, text/event-stream",...(method==="initialize"?{}:{"mcp-protocol-version":version}),...(session?{"mcp-session-id":session}:{})},body:JSON.stringify({jsonrpc:"2.0",id,method,params})});}
  catch(e){throw result("unreachable","Browser could not reach this MCP",e?.name==="TimeoutError"?"The public browser request timed out. No proxy, account, or paid fallback ran.":"No readable response. The endpoint might block browser requests, redirect, or be offline. This does not prove that sign-in is required.");}
  if(!r.ok||r.redirected){void r.body?.cancel().catch(()=>{});throw classifyHTTP(r.status);}
  if(notify){if(r.status!==202&&r.status!==204)throw Error("The server did not accept the MCP initialization notice.");void r.body?.cancel().catch(()=>{});return;}
  if(method==="initialize"){const header=r.headers.get("mcp-session-id");if(header&&!/^[!-~]{1,256}$/.test(header))throw Error("Invalid MCP session.");session=header;}
  const type=r.headers.get("content-type")||"",live=/^text\/event-stream\b/i.test(type),json=/^application\/json\b/i.test(type);
  if(!r.body||(!live&&!json))throw Error("This URL didn’t send a supported MCP response.");
  const rd=r.body.getReader(), d=new TextDecoder();let total=0,s="",ans;
  const event=block=>{let v=block.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");if(v){const j=JSON.parse(v);if(j?.id===id)ans=j;}};
  try{for(;;){const {done,value}=await rd.read();if(done)break;total+=value.byteLength;if(total>192000)throw Error("MCP response exceeded the size limit.");s+=d.decode(value,{stream:true});
    if(live){for(;;){const m=/\r?\n\r?\n/.exec(s);if(!m)break;event(s.slice(0,m.index));s=s.slice(m.index+m[0].length);if(ans)break;}if(ans)break;}}
   if(!ans){s+=d.decode();if(live&&s)event(s);if(json)ans=JSON.parse(s);}}
  finally{void rd.cancel().catch(()=>{});}
  if(ans?.jsonrpc!=="2.0"||ans.id!==id||ans.error||!ans.result)throw Error("The provider did not return this MCP result.");
  return ans.result;
 };
 return {async list(){const hello=await rpc("initialize",{protocolVersion:version,capabilities:{},clientInfo:{name:"Tumlio Public MCP Lab",version:"0.1.0"}});if(!versions.has(hello.protocolVersion)||!hello.capabilities?.tools)throw Error("Unsupported server protocol or no tools. No tool ran.");version=hello.protocolVersion;await rpc("notifications/initialized",undefined,true);return rpc("tools/list",{});},call:(name,args)=>rpc("tools/call",{name,arguments:args})};
}
let existing=null,tools=[],widgets=[],busy=false,used=false;
function render(){
 argsBox.replaceChildren();out.hidden=true;agree.checked=false;run.disabled=true;
 const t=tools[Number(picker.value)];widgets=[];
 if(!t){note.textContent="No public tools available.";agree.parentNode.hidden=true;return;}
 const allowed=approved(t);note.textContent=allowed?"Server declares this tool read-only. Check its purpose before running; the declaration is not a guarantee.":"Listed only. This lab doesn’t run this tool.";
 agree.parentNode.hidden=!allowed;
 if(!allowed)return;
 for(const [k,v] of Object.entries(t.inputSchema?.properties||{})){
  if(!["string","integer","number","boolean"].includes(v?.type))continue;
  const required=(t.inputSchema?.required||[]).includes(k),label=document.createElement("label"),box=document.createElement("input");
  label.textContent=k+(required?" (required)":" (optional)");
  box.type=v.type==="boolean"?"checkbox":v.type==="string"?"text":"number";box.maxLength=240;box.autocomplete="off";box.spellcheck=false;label.append(box);argsBox.append(label);
  widgets.push({k,type:v.type,required,box});
 }
}
picker.onchange=render;agree.onchange=()=>{run.disabled=busy||used||!agree.checked||!approved(tools[Number(picker.value)]||{});};
input.oninput=()=>{existing=null;tools=[];panel.hidden=true;out.hidden=true;verdict.hidden=true;status.textContent="";};
open.onclick=async()=>{
 if(busy)return;const url=endpointOf(input.value);if(!url){show("Check the URL","Use a public HTTPS MCP endpoint, without credentials or private addresses. Only the public tools query parameter is accepted.","invalid");return;}
 busy=open.disabled=input.disabled=true;existing=null;tools=[];used=false;run.disabled=true;panel.hidden=true;out.hidden=true;show("Checking","Checking public compatibility. No tools will run.","checking");
 try{const x=rpcClient(url),data=await x.list();if(!Array.isArray(data.tools)||data.tools.length>100)throw Error("Unexpected tool list. No tool ran.");
  existing=x;tools=data.tools.filter(t=>t&&typeof t.name==="string"&&/^[a-zA-Z0-9_.-]{1,80}$/.test(t.name)).slice(0,30);
  picker.replaceChildren();tools.forEach((t,i)=>{const o=document.createElement("option");o.value=i;o.textContent=t.name;picker.append(o);});
  show("Public MCP verified",tools.length+" tool"+(tools.length===1?"":"s")+" listed. No tool has run and no account is connected.","public");panel.hidden=false;render();
 }catch(e){show(e.label||"MCP response not verified",e.message,e.code||"unsupported");
  const known = {"https://mcp.linear.app/mcp/readonly":["https://tumlio.wholewren.com/#home","Open Tumlio for the Linear sign-in preview"],"https://mcp.firecrawl.dev/v2/mcp-oauth":["https://docs.firecrawl.dev/authentication","Read Firecrawl’s official sign-in requirements"],"https://mcp.notion.com/mcp":["https://developers.notion.com/docs/mcp","Read Notion’s official connection instructions"],"https://mcp.figma.com/mcp":["https://www.figma.com/mcp-catalog/","See Figma’s approved MCP clients"]};
  const option=known[url]||(e.code==="sign-in"?["https://tumlio.wholewren.com/#home","See supported sign-in options in Tumlio"]:null);
  if(option){const a=document.createElement("a");a.href=option[0];a.target="_blank";a.rel="noopener noreferrer";a.textContent=option[1];status.append(document.createTextNode(" "),a);}
 }finally{busy=open.disabled=input.disabled=false;}
};
run.onclick=async()=>{
 if(busy||used||!existing||!agree.checked)return;const t=tools[Number(picker.value)];if(!approved(t))return;
 const values=Object.create(null);
 for(const {k,type,required,box} of widgets){
  const v=box.value.trim();if(type==="boolean"){if(box.checked||required)values[k]=box.checked;continue;}
  if(!v){if(required){status.textContent="Fill the required field: "+k+".";return;}continue;}
  if(type==="string"){if(v.length>240||/(?:https?:\/\/|password\s*[:=]|token\s*[:=]|api.?key\s*[:=]|bearer\s|github_pat_|sk-[A-Za-z0-9])/i.test(v)){status.textContent="Use short public terms, without credentials or links.";return;}values[k]=v;}
  else{const n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>1000||(type==="integer"&&!Number.isInteger(n))){status.textContent="Choose a valid small number.";return;}values[k]=n;}
 }
 busy=used=run.disabled=open.disabled=true;status.textContent="Running the selected public tool once…";out.hidden=true;
 try{const r=await existing.call(t.name,values);if(r.isError){const detail=(r.content||[]).find(x=>x?.type==="text"&&typeof x.text==="string")?.text;throw Error("The MCP tool reported an error."+(detail?" "+clean(detail,340):""));}
  const raw=(r.content||[]).filter(x=>x?.type==="text"&&typeof x.text==="string").map(x=>x.text).slice(0,4).join("\n\n")||JSON.stringify(r.structuredContent??null,null,2);if(!raw||raw==="null")throw Error("The tool returned no readable result.");
  out.textContent=clean(raw,4600);out.hidden=false;status.textContent="Public tool returned a result. Nothing was sent to AI.";
 }catch(e){status.textContent=e.message;}finally{busy=false;open.disabled=false;}
};
const sample=el("run-svelte-sample");
sample.onclick=async()=>{
 if(busy)return;
 input.value="https://mcp.svelte.dev/mcp";input.oninput();
 busy=sample.disabled=input.disabled=open.disabled=true;existing=null;tools=[];panel.hidden=true;out.hidden=true;
 show("Running Svelte docs sample","Calling the official public list-sections tool with no user inputs.","checking");
 try{
  const connection=rpcClient("https://mcp.svelte.dev/mcp");
  const discovered=await connection.list();
  if(!Array.isArray(discovered.tools)||discovered.tools.length>24)throw Error("Svelte did not return the expected tool list.");
  const matches=discovered.tools.filter(tool=>tool?.name==="list-sections"), tool=matches[0];
  if(matches.length!==1||!approved(tool)||Object.keys(tool.inputSchema?.properties||{}).length!==0||(tool.inputSchema?.required?.length||0)!==0)throw Error("Svelte changed the read-only sample; no tool was run.");
  const answer=await connection.call("list-sections",{});
  if(answer.isError)throw Error("Svelte returned an error for its docs sample.");
  const raw=(answer.content||[]).filter(x=>x?.type==="text"&&typeof x.text==="string").slice(0,4).map(x=>x.text).join("\n\n");
  if(!raw.trim())throw Error("Svelte returned no readable documentation.");
  out.textContent=clean(raw,4600);out.hidden=false;
  show("Svelte MCP returned documentation","Verified a live tool result. No account or AI was involved.","public-result");
 }catch(e){show(e.label||"Svelte MCP did not verify",e.message,e.code||"unsupported");}
 finally{busy=sample.disabled=input.disabled=open.disabled=false;}
};
const fireSample=el("run-firecrawl-sample");
fireSample.onclick=async()=>{
 if(busy)return;
 const endpoint="https://mcp.firecrawl.dev/v2/mcp", target="https://wholewren.com/";
 input.value=endpoint;input.oninput();
 busy=sample.disabled=fireSample.disabled=input.disabled=open.disabled=true;existing=null;tools=[];panel.hidden=true;out.hidden=true;
 show("Checking Firecrawl MCP","Reading only the public Wholewren homepage. No account or API key is used.","checking");
 try{
  const c=rpcClient(endpoint), d=await c.list();
  if(!Array.isArray(d.tools)||d.tools.length>16)throw Error("Firecrawl changed its public tool list.");
  const matches=d.tools.filter(x=>x?.name==="firecrawl_scrape"), t=matches[0], schema=t?.inputSchema, p=schema?.properties||{}, req=schema?.required;
  if(matches.length!==1||t.annotations?.readOnlyHint!==true||t.annotations?.destructiveHint!==false||schema?.type!=="object"||!Array.isArray(req)||req.slice().sort().join()!=="objective,url"||p.url?.type!=="string"||p.objective?.type!=="string"||p.formats?.type!=="array"||!p.formats?.items?.enum?.includes("markdown")||p.onlyMainContent?.type!=="boolean")throw Error("Firecrawl changed the verified read-only tool schema. No tool ran.");
  const a=await c.call("firecrawl_scrape",{url:target,objective:"Read only the public Wholewren homepage and return its main informational text.",formats:["markdown"],onlyMainContent:true});
  if(a.isError)throw Error("Firecrawl could not return a public result. No paid fallback ran.");
  const text=(a.content||[]).filter(x=>x?.type==="text"&&typeof x.text==="string").slice(0,5).map(x=>x.text);
  let objs=[a.structuredContent];for(const x of text)try{objs.push(JSON.parse(x));}catch{}
  objs=objs.flatMap(o=>[o,o?.data,o?.result,o?.data?.data]);
  const m=objs.find(o=>typeof o?.markdown==="string"&&o.markdown.trim());
  const raw=m?.markdown||text.join("\n\n");
  if((m?.metadata?.sourceURL&&m.metadata.sourceURL!==target)||(m?.metadata?.url&&m.metadata.url!==target)||!/(wholewren|local businesses)/i.test(raw)||raw.length<100)throw Error("Firecrawl didn’t return recognizable Wholewren homepage content.");
  out.textContent=clean(raw,3300);out.hidden=false;
  show("Firecrawl MCP returned Wholewren content","Verified a live public scrape through MCP. No account, API key, or AI was involved.","public-result");
 }catch(e){show(e.label||"Firecrawl MCP did not verify",e.message,e.code||"unsupported");}
 finally{busy=sample.disabled=fireSample.disabled=input.disabled=open.disabled=false;}
};
try{const saved=new URLSearchParams(location.hash.slice(1)).get("url");history.replaceState(null,"",location.pathname);if(saved&&endpointOf(saved))input.value=saved;}catch{}
