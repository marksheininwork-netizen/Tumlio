const params=new URL(location.href).searchParams;
const payload={state:params.get('state'),code:params.get('code'),error:Boolean(params.get('error'))};
history.replaceState(null,'',location.pathname);
const out=document.getElementById('slack-result');
if(typeof payload.state!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(payload.state)||(!payload.error&&(!payload.code||payload.code.length>1024))){
 out.textContent='This connection request is missing or invalid. Return to the Tumlio tab and try again.';
}else{
 try{
  const c=new BroadcastChannel('tumlio.slack.callback.v1');
  c.postMessage(payload);c.close();
  out.textContent='Return to your original Tumlio tab to see whether Slack connected.';
 }catch{out.textContent='Return to the Tumlio tab and try the Slack connection again.';}
}
