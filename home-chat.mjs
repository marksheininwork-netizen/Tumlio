import { PROVIDERS } from './provider-catalog.mjs';
const labels={setup:'Setup needed',evaluation:'Evaluation only',business:'Business connection',billing:'Billing required',pilot:'Private pilot'};
function make(tag,text,cls){const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;}
function link(url,label){const a=make('a',label);a.href=url;if(url.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer';}return a;}
function planText(p){if(!p)return '';return [p.title,p.goal,...(p.steps||[]).map((s,i)=>(i+1)+'. '+s),p.question].filter(Boolean).join('\n');}
const connectionRows=[
 ['Google sign-in','Connected on the live Tumlio site.','https://tumlio.wholewren.com/#signin'],
 ['Email codes','Connected on the live site.','https://tumlio.wholewren.com/#signin-email'],
 ['GitHub','App installed on the private sandbox; chat does not open pull requests yet.','https://github.com/settings/apps/tumlio-website-pilot'],
 ['Gmail','API enabled; no mailbox permission granted.','https://developers.google.com/workspace/gmail/api/auth/scopes'],
 ['Browser checks','Cloud browser verified separately; not yet a chat action.','https://developers.cloudflare.com/browser-run/']
];
export async function mountHomeChat(root,{getAccessToken}={}){
 const area=make('div','','tchat');
 const title=make('h1','What are we building?'); title.tabIndex=-1;
 area.append(make('p','TUMLIO  /  WORKSPACE','tc-kicker'),title,make('p','Tell Tumlio what you want to make. Pick the AI below the box.','tc-lede'));
 const box=make('section','','tc-card'); box.setAttribute('aria-label','Tumlio chat');
 const log=make('div','','tc-messages');log.setAttribute('role','log');log.setAttribute('aria-live','polite');
 const add=(name,body,role='assistant')=>{const b=make('div','','tc-message');b.dataset.role=role;b.append(make('strong',name),make('div',body));log.append(b);log.scrollTop=log.scrollHeight;};
 add('Tumlio','Start with an idea, like “Plan a website for a fictional bakery.”');
 const form=make('form'); const messageLabel=make('label','Message','tc-textarea-label');messageLabel.htmlFor='tc-message';
 const input=make('textarea');input.id='tc-message';input.name='message';input.required=true;input.maxLength=4000;input.placeholder='Describe what you want to build…';
 const row=make('div','','tc-row');const picker=make('label','AI provider');picker.htmlFor='tc-provider';
 const select=make('select');select.id='tc-provider';select.setAttribute('aria-describedby','tc-provider-detail');
 for(const p of PROVIDERS){const o=make('option',p.name);o.value=p.id;select.append(o);}
 picker.append(select);
 const send=make('button','Send','tc-send');send.type='submit';send.disabled=true;
 row.append(picker,send);form.append(messageLabel,input,row);
 const detail=make('p','','tc-provider');detail.id='tc-provider-detail';
 const status=make('p','Checking available providers…','tc-status');status.setAttribute('role','status');
 const connection=make('details','','tc-section');const connectionList=make('div','','tc-links');connection.append(make('summary','Connections'),connectionList);
 for(const [name,note,url] of connectionRows){const el=make('div','','tc-link-row');const text=make('div');text.append(make('strong',name),make('small',note));el.append(text,link(url,'Open'));connectionList.append(el);}
 const retry=make('button','Retry saved message','tc-send');retry.type='button';retry.hidden=true;
 box.append(log,form,detail,status,retry,connection);area.append(box,make('p','Tumlio never switches providers or enables paid usage automatically.','tc-note'));root.replaceChildren(area);
 const readToken=async()=>typeof getAccessToken==='function'?await getAccessToken():null;
 async function call(path,opts={}){
  const token=await readToken(); if(path==='config') hasSession=Boolean(token);
  const r=await fetch(apiOrigin+'/api/home-chat/'+path,{method:opts.method||'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(opts.body?{'content-type':'application/json'}:{})},...(opts.body?{body:JSON.stringify(opts.body)}:{}),signal:AbortSignal.timeout(16000)});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Chat is not available here yet.');return d;
 }
 let mode='off',busy=false,hasSession=false,thread=crypto.randomUUID(),pending=null;
 const apiOrigin=location.origin==='https://tumlio.wholewren.com'?'https://tumlio-planner-pilot.marksheininwork.workers.dev':'';
 const describe=()=>{
  const p=PROVIDERS.find(x=>x.id===select.value)||PROVIDERS[0];
  const ready=p.id==='cloudflare'&&(mode==='demo'||mode==='pilot');
  const flag=ready?(mode==='demo'?'Sample replies only':'Connected to the private pilot'):(labels[p.state]||'Not connected');
  detail.replaceChildren(make('strong',flag+'. '),document.createTextNode(p.detail+' '),link(p.url,'Setup details'));
  send.disabled=busy||!ready||Boolean(pending); retry.hidden=!(pending&&mode==='pilot');retry.disabled=busy||select.value!=='cloudflare';
 };
 select.onchange=()=>{status.textContent='';describe();};
 try{mode=(await call('config')).mode;}catch{}
 if(!area.isConnected)return;
 if(mode==='pilot'){
  const localKey='tumlio.private-pilot.thread';
  try{const prior=localStorage.getItem(localKey); if(/^[0-9a-f-]{36}$/i.test(prior||''))thread=prior; else localStorage.setItem(localKey,thread);}catch{}
  try{const prior=await call('turns?thread='+encodeURIComponent(thread));for(const t of prior.turns||[]){add('You',t.input,'user');if(t.output)add('Tumlio',planText(t.output));else if(t.status==='queued'||t.status==='running')pending=t.id;}}catch{}
 }
 status.textContent=mode==='demo'?'Preview: no messages are saved or sent to an AI.':mode==='pilot'?(pending?'A message from this chat is still saved and waiting for a plan.':'Private test only. Use fictional examples.'):(hasSession?'This signed-in account does not have private pilot access.':'Sign in with the authorized Tumlio account to use private chat.');
 if(mode==='demo')connectionList.prepend(make('small','These are setup links in this preview; no accounts will be linked here.'));
 for(const o of select.options){const p=PROVIDERS.find(x=>x.id===o.value);o.textContent=p.name+' · '+(p.id==='cloudflare'&&mode==='demo'?'demo':p.id==='cloudflare'&&mode==='pilot'?'connected':labels[p.state]);}
 describe();
 async function checkPlan(id){
  for(let i=0;i<8;i++){
   await new Promise(r=>setTimeout(r,1100));
   if(!area.isConnected)return;
   const d=await call('turns?thread='+encodeURIComponent(thread));const t=d.turns?.find(x=>x.id===id);
   if(t?.status==='ready'){pending=null;add('Tumlio',planText(t.output));status.textContent='Plan saved.';return;}
   if(t?.status==='needs_review'){pending=null;status.textContent='Your message is saved, but this request needs review.';return;}
   if(t?.failure){status.textContent='Your message is saved. The AI could not finish this attempt.';return;}
  }
  status.textContent='Your message is saved. The plan is still queued.';
 }
 retry.onclick=async()=>{
  if(!pending||busy||mode!=='pilot'||select.value!=='cloudflare')return;
  busy=true;describe();status.textContent='Checking the saved message…';
  try{const id=pending;await call('retry',{method:'POST',body:{provider:'cloudflare',id,thread}});await checkPlan(id);}
  catch{status.textContent='The message is still saved. Try again shortly.';}
  finally{busy=false;describe();}
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||send.disabled)return;
  const message=input.value.trim();if(!message)return;
  const provider=select.value;
  busy=true;select.disabled=true;input.disabled=true;describe();status.textContent=mode==='demo'?'Loading sample…':'Saving your message…';
  let accepted=false;
  try{
   const id=crypto.randomUUID();
   const data=await call('message',{method:'POST',body:{provider,id,thread,message}});
   accepted=true;add('You',message,'user');input.value='';
   if(data.sample){add('Tumlio · sample',planText(data.sample));status.textContent='Sample reply, not AI-generated.';return;}
   status.textContent='Saved. Waiting for the plan…';
   pending=id; await checkPlan(id);
  }catch(e){if(area.isConnected)status.textContent=accepted?'Your message is saved, but I couldn’t load the result.':e.message;}
  finally{busy=false;select.disabled=false;input.disabled=false;describe();if(area.isConnected)input.focus();}
 };
}