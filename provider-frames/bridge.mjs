const ORIGIN="https://tumlio.wholewren.com";
const safe=(x,n)=>typeof x==="string"?x.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,"").trim().slice(0,n):"";
const idOk=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{12,100}$/.test(s);
export function makeBridge({provider,peer,generate}){
 if(!["puter","local"].includes(provider))throw Error("Unknown provider");
 let channel="",ready=false,busy=false,msg="Setup required.";const seen=new Set();
 const emit=(type,body={})=>{if(channel)peer.postMessage({type:"tumlio-ai:"+type,channel,provider,...body},ORIGIN);};
 const setState=(r,text)=>{ready=r===true;msg=safe(text,220);emit("state",{ready,message:msg});};
 const receive=async({origin,source,data})=>{
  if(origin!==ORIGIN||source!==peer||!data||typeof data!=="object"||data.provider!==provider||!idOk(data.channel))return;
  if(data.type==="tumlio-ai:init"){
   if(channel&&channel!==data.channel)return;
   channel=data.channel;emit("ready");emit("state",{ready,message:msg});return;
  }
  if(!channel||data.channel!==channel||data.type!=="tumlio-ai:prompt"||!idOk(data.id)||seen.has(data.id))return;
  const id=data.id;seen.add(id);if(seen.size>96)seen.delete(seen.values().next().value);
  if(!ready||busy||typeof data.prompt!=="string"||!data.prompt.trim()||data.prompt.length>2400){emit("reply",{id,error:busy?"Another reply is running.":"Setup is required or the prompt is invalid."});return;}
  busy=true;
  try{const answer=safe(await generate(data.prompt.trim()),6000);emit("reply",answer?{id,answer}:{id,error:"The provider returned no text."});}
  catch{emit("reply",{id,error:provider==="puter"?"Puter could not reply. Check your sign-in and personal allowance. No other provider was used.":"The local model could not reply. No cloud provider was used."});}
  finally{busy=false;}
 };
 return {receive,setState};
}
export function mountProvider(provider,generate){
 const status=document.querySelector("#status");
 const bridge=makeBridge({provider,peer:window.parent,generate});
 window.addEventListener("message",e=>{void bridge.receive(e)});
 return (ready,msg)=>{status.textContent=msg;bridge.setState(ready,msg);};
}
