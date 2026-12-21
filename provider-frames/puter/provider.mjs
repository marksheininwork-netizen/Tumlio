import {mountProvider} from "../bridge.mjs";
let accepted=false;
const set=mountProvider("puter",async prompt=>{
 if(!accepted||!window.puter?.auth.isSignedIn())throw Error();
 const x=await window.puter.ai.chat(prompt,{model:"gemini-3.5-flash-lite",max_tokens:250,stream:false});
 const c=x?.message?.content;
 return typeof x==="string"?x:typeof c==="string"?c:Array.isArray(c)?c.filter(v=>v.type==="text").map(v=>v.text).join("\n"):"";
});
const setup=document.querySelector("#setup");
set(false,"Use your own Puter account and allowance. Puter receives only the message you send.");
setup.onclick=async()=>{
 if(!window.puter?.auth){set(false,"Puter did not load. Reload this panel to try again.");return;}
 setup.disabled=true;
 try{if(!window.puter.auth.isSignedIn())await window.puter.auth.signIn({attempt_temp_user_creation:false});if(!window.puter.auth.isSignedIn())throw Error();accepted=true;set(true,"Puter is ready. Only typed messages you send are passed to Puter.");}
 catch{accepted=false;set(false,"Sign-in did not finish. Check the pop-up or try again.");}
 finally{setup.disabled=accepted;}
};
