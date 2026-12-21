
const origins={puter:'https://tumlio-ai-bridge.pages.dev',local:'https://tumlio-device-bridge.pages.dev'};
const types=new Set(['local','puter']);
export function providerBridge(root,onChange){
 const frames=new Map();let active='';
 const update=()=>{for(const [p,s] of frames)s.frame.hidden=p!==active;root.hidden=!frames.has(active);};
 const mount=(p)=>{
  if(!types.has(p)||frames.has(p))return;
  const origin=origins[p];
  const iframe=document.createElement('iframe');iframe.title=p==='local'?'On-device model setup':'Puter account setup';
  iframe.className='tc-provider-frame';iframe.referrerPolicy='no-referrer';
  iframe.setAttribute('sandbox',p==='puter'?'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox':'allow-scripts allow-same-origin');
  const item={frame:iframe,channel:crypto.randomUUID(),provider:p,ready:false,message:'Opening provider setup…',pending:null,received:false};
  frames.set(p,item);
  iframe.addEventListener('load',()=>{iframe.contentWindow?.postMessage({type:'tumlio-ai:init',channel:item.channel,provider:p},origin);});
  iframe.src=origin+'/'+p+'/';
  root.append(iframe);update();onChange();
 };
 function receive(e){
  if(!root.isConnected)return;
  const d=e.data;
  if(!d||typeof d!=='object'||!types.has(d.provider))return;
  const item=frames.get(d.provider);
  if(!item||e.origin!==origins[d.provider]||e.source!==item.frame.contentWindow||d.channel!==item.channel)return;
  if(d.type==='tumlio-ai:ready'){item.received=true;return;}
  if(d.type==='tumlio-ai:state'){
   item.received=true;item.ready=d.ready===true;
   item.message=typeof d.message==='string'?d.message.slice(0,250):item.ready?'Ready to chat.':'Finish provider setup.';
   if(d.provider===active)onChange();return;
  }
  if(d.type!=='tumlio-ai:reply'||!item.pending||d.id!==item.pending.id)return;
  const p=item.pending;item.pending=null;clearTimeout(p.timer);
  if(typeof d.answer==='string'&&d.answer.trim())p.resolve(d.answer.slice(0,18000));
  else p.reject(Error(typeof d.error==='string'?d.error.slice(0,180):'The selected model did not return a reply.'));
 }
 const dispose=()=>{
  for(const item of frames.values()){if(item.pending){clearTimeout(item.pending.timer);item.pending.reject(Error('The provider was closed.'));}item.frame.remove();}
  frames.clear();update();window.removeEventListener('message',receive);obs.disconnect();
 };
 const obs=new MutationObserver(()=>{if(!root.isConnected)dispose();});
 obs.observe(document.documentElement,{childList:true,subtree:true});
 window.addEventListener('message',receive);
 window.addEventListener('pagehide',dispose,{once:true});
 return {mount,select:p=>{active=p;update();},status:p=>frames.get(p),
  ask(p,prompt){
   const s=frames.get(p);if(!s?.ready||s.pending||!s.frame.contentWindow||typeof prompt!=='string'||!prompt.trim()||prompt.length>2400)return Promise.reject(Error('Select a ready provider and a valid message.'));
   return new Promise((resolve,reject)=>{
    const id=crypto.randomUUID(),timer=setTimeout(()=>{if(s.pending?.id===id){s.pending=null;reject(Error('The model took too long. Your draft is still here.'));}},120000);
    s.pending={id,timer,resolve,reject};
    s.frame.contentWindow.postMessage({type:'tumlio-ai:prompt',channel:s.channel,provider:p,id,prompt},origins[p]);
   });
  }
 };
}
