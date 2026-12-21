const add=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
export async function mountSlackPilot(root,invoke){
 let initial;try{initial=await invoke({operation:'status'});}catch{return;}
 if(!root.isConnected)return;
 const card=add('section','');card.className='tc-plugin';
 const title=add('strong','Slack · read-only beta'),note=add('small','Only the configured Wholewren test channel. No posting, DMs, or other channels.');
 const connect=add('button','Connect Slack'),read=add('button','Verify test channel'),forget=add('button','Forget connection here');for(const b of [connect,read,forget]){b.type='button';b.className='tc-send';}
 const status=add('p',initial.authorizationStored?'Slack authorization saved. Test the configured channel.':'Slack is not connected.');status.setAttribute('role','status');
 const list=add('ul','');let ready=Boolean(initial.authorizationStored),busy=false,listener=null,closeTimer=null;
 const paint=()=>{connect.disabled=busy;read.disabled=busy||!ready;forget.disabled=busy||!ready;};
 const reset=()=>{if(closeTimer!==null){clearTimeout(closeTimer);closeTimer=null;}listener?.close();listener=null;};
 connect.onclick=async()=>{
  const popup=window.open('about:blank','_blank','popup');
  if(!popup){status.textContent='Allow the Slack sign-in popup and try again.';return;}
  busy=true;paint();list.replaceChildren();reset();
  try{
   const a=await invoke({operation:'connect'}),u=new URL(a.authorizeUrl),expected=u.searchParams.get('state');
   if(u.origin!=='https://slack.com'||u.pathname!=='/oauth/v2/authorize'||!/^[A-Za-z0-9_-]{43}$/.test(expected||''))throw Error('Slack did not return an expected consent page.');
   listener=new BroadcastChannel('tumlio.slack.callback.v1');
   listener.onmessage=async ({data})=>{
    if(data?.state!==expected)return;
    reset();
    try{if(data.error){status.textContent='Slack authorization was declined.';return;}
     const f=await invoke({operation:'finish',state:expected,code:data.code});ready=f.authorizationStored===true;
     status.textContent=ready?'Authorization saved. Verify the test channel next.':'Slack did not confirm the connection.';
    }catch(e){status.textContent=e.message;}finally{busy=false;paint();}
   };
   closeTimer=setTimeout(()=>{reset();busy=false;paint();status.textContent='Slack approval expired. Start a fresh connection.';},600000);
   if(popup.closed)throw Error('The Slack sign-in window was closed.');
   popup.location.replace(u.href);status.textContent='Approve the read-only Slack connection in the popup.';
  }catch(e){reset();popup.close();busy=false;paint();status.textContent=e.message;}
 };
 read.onclick=async()=>{busy=true;paint();list.replaceChildren();try{
   const d=await invoke({operation:'test'});if(!d.channelReadVerified)throw Error('Slack did not verify the test channel.');
   status.textContent='Verified read access to #'+d.channel+'. No posts were sent.';
   list.replaceChildren(...(Array.isArray(d.messages)?d.messages.slice(0,8).map(x=>add('li',x)):[]));
  }catch(e){status.textContent=e.message;}finally{busy=false;paint();}};
 forget.onclick=async()=>{busy=true;paint();try{await invoke({operation:'forget'});ready=false;list.replaceChildren();status.textContent='Forgot authorization in Tumlio. Uninstall in Slack to revoke the app itself.';}catch(e){status.textContent=e.message;}finally{busy=false;paint();}};
 window.addEventListener('pagehide',reset,{once:true});card.append(title,note,connect,read,forget,status,list);root.append(card);paint();
}
