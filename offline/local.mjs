const model='SmolLM2-360M-Instruct-q4f32_1-MLC';
const get=id=>document.getElementById(id);
const load=get('load'),clear=get('clear'),send=get('send'),message=get('message'),status=get('status'),log=get('log');
let lib,engine,busy=false;
const record=(name,value)=>{const p=document.createElement('p');p.textContent=name+': '+value;log.append(p);};
const controls=()=>{load.disabled=busy||Boolean(engine);send.disabled=busy||!engine;clear.disabled=busy;clear.hidden=!lib;};
load.onclick=async()=>{
 if(busy||engine)return;
 if(!navigator.gpu){status.textContent='This browser cannot run WebGPU here. Try a current browser on a compatible device.';return;}
 busy=true;controls();status.textContent='Starting model download…';
 try{
  lib=await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js');
  engine=await lib.CreateMLCEngine(model,{initProgressCallback:p=>{status.textContent=p.text||'Preparing model…';}}, {context_window_size:1024});
  status.textContent='Model ready. Replies run on this device.';
 }catch{status.textContent='Could not load the model. Check available storage, your internet connection, and WebGPU support.';}
 finally{busy=false;controls();}
};
get('form').onsubmit=async e=>{
 e.preventDefault();const q=message.value.trim();if(!q||!engine||busy)return;
 busy=true;controls();status.textContent='Writing on this device…';
 try{
  const result=await engine.chat.completions.create({messages:[{role:'user',content:q}],max_tokens:110});
  const reply=result.choices?.[0]?.message?.content;
  if(!reply)throw Error('empty');
  record('You',q);record('On-device AI',reply);message.value='';status.textContent='Reply generated on this device.';
 }catch{status.textContent='The local model did not finish. Try a shorter prompt.';}
 finally{busy=false;controls();}
};
clear.onclick=async()=>{
 if(busy||!lib)return;
 busy=true;controls();
 try{if(engine)await engine.unload();engine=null;await lib.deleteModelAllInfoInCache(model);log.replaceChildren();status.textContent='Model removed from this browser.';}
 catch{status.textContent='Could not fully remove the model. Clear site data in your browser to remove any remaining files.';}
 finally{busy=false;controls();}
};