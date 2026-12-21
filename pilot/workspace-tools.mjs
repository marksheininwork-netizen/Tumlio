// Explicit tool selection only. No raw tools/name/URL fields accepted from the model.
const P="2026-07-28";
const SPECS=Object.freeze({
 docs:{url:"https://docsmcp.googleapis.com/mcp/v1",name:"read_doc",label:"Google Docs"},
 slides:{url:"https://slidesmcp.googleapis.com/mcp/v1",name:"read_presentation",label:"Google Slides"},
 gmailRead:{url:"https://gmailmcp.googleapis.com/mcp/v1",name:"get_message",label:"Gmail"},
 calendarRead:{url:"https://calendarmcp.googleapis.com/mcp/v1",name:"list_events",label:"Google Calendar"},
 gmailDraft:{url:"https://gmailmcp.googleapis.com/mcp/v1",name:"create_draft",label:"Gmail drafts"}
});
export const SCOPES=Object.freeze({docs:"https://www.googleapis.com/auth/drive.file",slides:"https://www.googleapis.com/auth/drive.file",gmailRead:"https://www.googleapis.com/auth/gmail.readonly",gmailDraft:"https://www.googleapis.com/auth/gmail.drafts.create"});
const meta={"io.modelcontextprotocol/protocolVersion":P,"io.modelcontextprotocol/clientInfo":{name:"Tumlio",version:"0.1.0"},"io.modelcontextprotocol/clientCapabilities":{elicitation:{form:{}}}};
const txt=(x,max)=>typeof x==="string"?x.trim().slice(0,max):"";
export function targetId(kind,value){
 if(typeof value!=="string")return null;
 const v=value.trim();
 if(/^[A-Za-z0-9_-]{10,180}$/.test(v))return v;
 if(!["docs","slides"].includes(kind))return null;
 try{const u=new URL(v);if(u.origin!=="https://docs.google.com"||u.username||u.password)return null;
 const m=u.pathname.match(kind==="docs"?/^\/document\/d\/([\w-]{10,180})(?:\/|$)/:/^\/presentation\/d\/([\w-]{10,180})(?:\/|$)/);return m?.[1]??null;
 }catch{return null;}
}
export function workspaceRequest(input){
 if(!input||!Object.hasOwn(SPECS,input.kind))throw Error("Choose an approved Google action.");
 const spec=SPECS[input.kind];
 let args;
 if(input.kind==="calendarRead"){
  const start=Date.parse(input.start),end=Date.parse(input.end);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>32*86400000)throw Error("Choose a calendar window up to 32 days.");
  args={calendarId:"primary",startTime:new Date(start).toISOString(),endTime:new Date(end).toISOString(),pageSize:20};
 }else if(input.kind==="gmailDraft"){
  const to=txt(input.to,254),subject=txt(input.subject,180),body=txt(input.body,3200);
  if(!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(to)||!subject||/[\r\n]/.test(subject)||!body)throw Error("Review one recipient, a subject, and a draft before saving.");
  args={to:[to],subject,body,includeSignature:false};
 }else{
  const id=targetId(input.kind,input.id);if(!id)throw Error("Provide the approved file or message ID.");
  if(input.kind==="docs")args={documentId:id,commentsIncluded:false};
  else if(input.kind==="slides")args={presentationId:id,fields:["title","slides.pageElements.shape.text"],commentsIncluded:false};
  else args={messageId:id,messageFormat:"PLAIN_TEXT"};
 }
 return {url:spec.url,name:spec.name,label:spec.label,args};
}
export function workspacePayload(input,approval){
 const action=workspaceRequest(input);
 const p={name:action.name,arguments:action.args,_meta:meta};
 if(approval){
  if(typeof approval.state!=="string"||approval.state.length>6000||!["ALLOW_ONCE","DENY_ONCE"].includes(approval.choice))throw Error("Choose allow once or don't allow.");
  p.requestState=approval.state;
  p.inputResponses={approval_choice:{action:"accept",content:{approval_choice:approval.choice}}};
 }
 return {url:action.url,body:{jsonrpc:"2.0",id:approval?2:1,method:"tools/call",params:p}};
}
export function describeApproval(r){
 if(r?.resultType!=="input_required")return null;
 const requests=r.inputRequests;
 const p=requests?.approval_choice?.params;
 const field=p?.requestedSchema?.properties?.approval_choice;
 if(Object.keys(requests??{}).length!==1||requests.approval_choice.method!=="elicitation/create"||p?.mode!=="form"||typeof r.requestState!=="string"||r.requestState.length>6000||!Array.isArray(field?.enum)||!field.enum.includes("ALLOW_ONCE")||!field.enum.includes("DENY_ONCE"))throw Error("Google asked for a review format this pilot does not support. Nothing was approved.");
 return {state:r.requestState,question:txt(field.title,400)||"Allow this one Google action?",preview:txt(p.message,4800),choices:["ALLOW_ONCE","DENY_ONCE"]};
}
function stripPII(x){return (typeof x==="string"?x:"").replace(/\u0000/g,"").trim();}
export function extractWorkspaceText(kind,raw){
 if(!raw||typeof raw!=="object")return "";
 if(raw.isError||raw.resultType==="input_required")return "";
 let v=raw.structuredContent??raw.result??raw;
 if(v===raw&&Array.isArray(raw.content)){for(const p of raw.content){if(p.type==="text"&&typeof p.text==="string"){try{v=JSON.parse(p.text);break;}catch{}}}}
 if(kind==="gmailRead"){const m=v.message??v;return [txt(m.subject,240),txt(m.plaintextBody??m.plainTextBody,4500)].filter(Boolean).join("\n\n");}
 if(kind==="gmailDraft")return "";
 const chunks=[];let n=0;
 const push=x=>{if(typeof x==="string"&&n<4500){const s=stripPII(x).slice(0,4500-n);if(s){chunks.push(s);n+=s.length;}}};
 const walk=(o,l=0)=>{if(!o||l>20||n>=4500)return;if(Array.isArray(o)){for(const x of o)walk(x,l+1);return;}if(typeof o!=="object")return;if(typeof o.textRun?.content==="string"){push(o.textRun.content);return;}for(const k of ["tabs","childTabs","documentTab","body","content","paragraph","elements","table","tableRows","tableCells","slides","pageElements","shape","text","textElements"])walk(o[k],l+1);};
 const inner=v.content&&!Array.isArray(v.content)?v.content:v;
 const root=inner.document??inner.presentation??inner;push(root.title);if(typeof root==="string")push(root);else if(typeof root.text==="string")push(root.text);walk(root);
 return chunks.join("\n").slice(0,4800);
}
