import {mountProvider} from "../bridge.mjs";
let engine=null;
const set=mountProvider("local",async prompt=>{
 if(!engine)throw Error();
 const result=await engine.chat.completions.create({messages:[{role:"user",content:prompt}],max_tokens:256,stream:false});
 return result?.choices?.[0]?.message?.content;
});
const setup=document.querySelector("#setup");
set(false,"Download the small on-device model to begin. Requires WebGPU and free device storage.");
setup.onclick=async()=>{
 setup.disabled=true;
 if(!navigator.gpu){set(false,"This browser does not support WebGPU. No cloud fallback will run.");setup.disabled=false;return;}
 try{
  set(false,"Preparing the on-device model download…");
  const w=await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm");
  engine=await w.CreateMLCEngine("SmolLM2-360M-Instruct-q4f32_1-MLC",{initProgressCallback:x=>{const p=Number(x?.progress);if(Number.isFinite(p))set(false,"Preparing on-device model: "+Math.round(Math.min(1,Math.max(0,p))*100)+"%.");}});
  set(true,"The model is ready. Prompts stay on this device; no cloud fallback.");
 }catch{engine=null;set(false,"The model could not start on this device. Check WebGPU, memory, and available storage.");}
 finally{setup.disabled=Boolean(engine);}
};
