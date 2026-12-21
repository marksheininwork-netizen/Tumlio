const CLIENT='35782599148-j41dii7mun0ohoggll208uj6ef82i0be.apps.googleusercontent.com';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node;};
const button=text=>{const n=el('button',text);n.className='tc-send';n.type='button';return n;};
export function mountWorkspaceAI(root,call){
 const box=el('section');box.className='tc-plugin';box.append(el('strong','Google files for AI · private pilot'),el('small','Connect the Workspace AI pilot with Google. Read a Doc or Slide deck that Google lets this app access, then review the excerpt before separately sending it to Tumlio’s hosted model. Gmail is not connected.'));
 const connect=button('Connect Google for AI'),disconnect=button('Forget Google AI access'),load=button('Preview this Google file'),summarize=button('Send excerpt to hosted AI');
 const picker=el('select');picker.setAttribute('aria-label','Google Workspace source');for(const [v,n] of [['docs','Google Doc'],['slides','Google Slides deck']]){const o=el('option',n);o.value=v;picker.append(o);}
 const address=el('input');address.placeholder='Paste the Google Docs or Slides link';address.setAttribute('aria-label','Google file link');address.autocomplete='off';
 const notice=el('p');notice.className='tc-status';notice.setAttribute('role','status');
 const card=el('section');const excerpt=el('textarea');excerpt.setAttribute('aria-label','Review the exact excerpt to send');excerpt.maxLength=4000;
 const modelOut=el('pre');modelOut.style.whiteSpace='pre-wrap';modelOut.style.overflowWrap='anywhere';
 const approval=el('div');const choice=el('p');const view=el('pre');view.style.whiteSpace='pre-wrap';view.style.overflowWrap='anywhere';
 const yes=button('Allow once'),no=button('Don’t allow');approval.append(choice,view,yes,no);
 const clear=button('Clear excerpt');card.append(el('small','Review and remove anything private before clicking Send. The excerpt goes to Cloudflare Workers AI, not to the provider selected above, and is not saved by Tumlio.'),excerpt,summarize,clear,modelOut);
 box.append(connect,disconnect,picker,address,load,notice,approval,card);root.append(box);
 let token='',expires=0,waiting=null,round=0,busy=false,kindRead='',selection=null;
 function refresh(){disconnect.hidden=!token;load.disabled=busy||!token;connect.disabled=busy;disconnect.disabled=busy;picker.disabled=busy||Boolean(waiting);address.disabled=busy||Boolean(waiting);approval.hidden=!waiting;card.hidden=!kindRead;summarize.disabled=busy||!kindRead||Boolean(waiting);yes.disabled=busy;no.disabled=busy;}
 function resetView(){waiting=null;selection=null;round=0;kindRead='';excerpt.value='';modelOut.textContent='';choice.textContent='';view.textContent='';}
 connect.onclick=()=>{
  const sdk=globalThis.google?.accounts?.oauth2;if(!sdk){notice.textContent='Google sign-in is still loading. Try again shortly.';return;}
  if(busy)return;
  notice.textContent='Waiting for your Google permission…';
  sdk.initTokenClient({client_id:CLIENT,scope:SCOPE,include_granted_scopes:false,callback:r=>{
   resetView();token='';expires=0;
   if(!r.error&&r.access_token&&sdk.hasGrantedAllScopes(r,SCOPE)){token=r.access_token;expires=Date.now()+Math.min(Number(r.expires_in)||3600,3600)*1000;notice.textContent='Connected for this tab. Choose a file to preview.';}
   else notice.textContent='Google did not grant the file permission.';refresh();
  },error_callback:()=>{notice.textContent='Google sign-in did not finish.';}}).requestAccessToken({prompt:'select_account'});
 };
 disconnect.onclick=()=>{token='';expires=0;resetView();address.value='';notice.textContent='Google AI access cleared in this tab.';refresh();};
 window.addEventListener('pagehide',()=>{token='';expires=0;resetView();address.value='';refresh();},{once:true});
 clear.onclick=()=>{resetView();notice.textContent='Excerpt cleared.';refresh();};
 async function read(decision){
  if(busy||!token||Date.now()>=expires){notice.textContent='Connect to Google again first.';return;}
  if(!decision){resetView();selection={kind:picker.value,id:address.value.trim()};if(!selection.id){notice.textContent='Paste a Google file link first.';return;}}
  if(!selection||(decision&&!waiting))return;
  const prior=waiting;waiting=null;busy=true;refresh();notice.textContent='Waiting for Google Workspace…';
  try{
   const r=await call({operation:'read',...selection,googleToken:token,...(decision?{approval:{state:prior.state,choice:decision}}:{})});
   if(!box.isConnected||decision==='DENY_ONCE')return;
   if(r.approval){if(++round>1){resetView();notice.textContent='Google requested an additional approval not supported by this pilot.';return;}
    waiting=r.approval;choice.textContent=waiting.question;view.textContent=waiting.preview;notice.textContent='Google asks you to review this one action.';return;}
   if(typeof r.excerpt!=='string')throw Error('Google did not return an excerpt.');
   kindRead=selection.kind;excerpt.value=r.excerpt.slice(0,4000);notice.textContent='Excerpt ready for review. Nothing has been sent to AI.';
  }catch(e){notice.textContent=e.message;}finally{busy=false;refresh();}
 }
 load.onclick=()=>read();yes.onclick=()=>read('ALLOW_ONCE');no.onclick=()=>read('DENY_ONCE');
 summarize.onclick=async()=>{if(busy||!kindRead||!excerpt.value.trim())return;busy=true;refresh();notice.textContent='Preparing the approved summary…';
  try{const r=await call({operation:'summarize',kind:kindRead,excerpt:excerpt.value,confirmed:true});modelOut.textContent=r.summary;notice.textContent='Summary ready. The excerpt was not saved by Tumlio.';}catch(e){notice.textContent=e.message;}finally{busy=false;refresh();}
 };
 refresh();
}
