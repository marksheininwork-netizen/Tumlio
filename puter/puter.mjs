export async function puterTurn(sdk,message,confirmed){
 if(!sdk?.auth?.isSignedIn())throw Error('Sign in with Puter first.');
 if(confirmed!==true)throw Error('Choose to use your Puter allowance first.');
 if(typeof message!=='string'||!message.trim()||message.length>1600)throw Error('Enter up to 1,600 characters.');
 const result=await sdk.ai.chat(message.trim(),{model:'gemini-3.5-flash-lite',max_tokens:250});
 const body=result?.message?.content;
 const answer=typeof body==='string'?body:Array.isArray(body)?body.filter(x=>x.type==='text').map(x=>x.text).join('\n'):'';
 if(!answer.trim())throw Error('No reply.');
 return answer.slice(0,8000);
}
if(typeof document!=='undefined'){
 const get=id=>document.getElementById(id);
 const connect=get('connect'),disconnect=get('disconnect'),send=get('send'),allow=get('allow'),message=get('message'),status=get('status'),log=get('log');
 let busy=false;
 const refresh=()=>{
  const ready=Boolean(globalThis.puter?.auth?.isSignedIn());
  connect.disabled=busy||!globalThis.puter;connect.hidden=ready;disconnect.hidden=!ready;disconnect.disabled=busy;
  send.disabled=busy||!ready||!allow.checked;
 };
 const record=(name,value)=>{const p=document.createElement('p');p.textContent=name+': '+value;log.append(p);};
 const initialize=()=>{status.textContent=globalThis.puter?(puter.auth.isSignedIn()?'Connected to your Puter account.':'Not connected. Sign in to use your Puter allowance.'):'Puter did not load. Reload this page to try again.';refresh();};
 if(document.readyState==='complete')initialize();else window.addEventListener('load',initialize,{once:true});
 allow.onchange=refresh;
 connect.onclick=async()=>{if(busy)return;busy=true;refresh();try{await puter.auth.signIn({attempt_temp_user_creation:false});status.textContent='Connected to your Puter account.';}catch{status.textContent='Sign-in was not completed.';}finally{busy=false;refresh();}};
 disconnect.onclick=async()=>{if(busy)return;busy=true;refresh();try{await puter.auth.signOut();allow.checked=false;log.replaceChildren();status.textContent='Signed out of Puter here.';}catch{status.textContent='Could not sign out. Close this tab and review your Puter session.';}finally{busy=false;refresh();}};
 get('form').onsubmit=async e=>{e.preventDefault();if(busy||send.disabled)return;const q=message.value.trim();if(!q)return;busy=true;refresh();status.textContent='Waiting for Puter…';try{const reply=await puterTurn(puter,q,allow.checked);record('You',q);record('Puter AI',reply);message.value='';status.textContent='Reply received.';}catch{status.textContent='Puter could not answer. Check your Puter allowance and account status. Tumlio did not switch providers.';}finally{busy=false;allow.checked=false;refresh();}};
}
