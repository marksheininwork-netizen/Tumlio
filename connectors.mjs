const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
const GOOGLE_CLIENT='35782599148-134pltipdct7lg0poc4h6fd5ecibii0i.apps.googleusercontent.com';
const TARGETS=Object.freeze({
 docs:{name:'Google Doc',mime:'application/vnd.google-apps.document',base:'https://docs.google.com/document/d/'},
 slides:{name:'Google Slides deck',mime:'application/vnd.google-apps.presentation',base:'https://docs.google.com/presentation/d/'},
 sheets:{name:'Google Sheet',mime:'application/vnd.google-apps.spreadsheet',base:'https://docs.google.com/spreadsheets/d/'}
});
export async function makeGoogleFile(kind,title,token,network=fetch){
 if(!Object.hasOwn(TARGETS,kind)||typeof title!=='string'||!title.trim()||title.length>120||!token)throw Error('Choose a file type and a name after connecting Google.');
 const format=TARGETS[kind];
 const r=await network('https://www.googleapis.com/drive/v3/files?fields=id,name',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({name:title.trim(),mimeType:format.mime}),redirect:'error',signal:AbortSignal.timeout(12000)});
 const v=await r.json().catch(()=>({}));
 if(r.status===401)throw Error('Google access expired. Reconnect and try again.');
 if(r.status===403&&v.error?.details?.some(x=>x.reason==='SERVICE_DISABLED'))throw Error('The Google Drive API still needs to be enabled for Tumlio.');
 if(r.status===403)throw Error('Google did not authorize file creation. Check the account and its Drive access.');
 if(!r.ok||!(/^[a-zA-Z0-9_-]{10,250}$/.test(v.id||'')))throw Error('Google did not confirm a file. Check Drive before retrying.');
 return {url:format.base+v.id+'/edit',name:format.name};
}
const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
const button=text=>{const b=el('button',text);b.type='button';b.className='tc-send';return b;};
const status=()=>{const p=el('p');p.className='tc-status';p.setAttribute('role','status');return p;};
const anchor=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function mountConnectors(root,{pilot=false,hasSession=false,runBrowserCheck,runBrowserless}={}){
 const docs=el('section');docs.className='tc-plugin';docs.append(el('strong','Google Docs, Slides & Sheets'));
 if(!pilot){
  docs.append(el('small','Google Drive file creation is in private testing. Opening Google below does not share access with Tumlio.'));
 }else{
  docs.append(el('small','Connect Google only to create new files you name. This uses per-file Drive access, not your whole Drive. No file or token is sent to AI.'));
  if(!globalThis.google?.accounts?.oauth2&&!document.querySelector('script[src="https://accounts.google.com/gsi/client"]')){
   const sdk=el('script');sdk.src='https://accounts.google.com/gsi/client';sdk.async=true;document.head.append(sdk);
  }
  const connect=button('Connect Google Drive'),clear=button('Forget Drive access for this tab');
  const label=el('label','New file name'),title=el('input');title.maxLength=120;title.placeholder='e.g. Wholewren project outline';label.append(title);const out=status();const actions=el('div');let token='',until=0,busy=false;
  const refresh=()=>{actions.hidden=!token;clear.hidden=!token;connect.disabled=busy;title.disabled=busy;};
  connect.onclick=()=>{
   if(!globalThis.google?.accounts?.oauth2){out.textContent='Google sign-in is still loading. Try again in a moment.';return;}
   out.textContent='Waiting for your Google permission…';
   const api=google.accounts.oauth2;
   const client=api.initTokenClient({client_id:GOOGLE_CLIENT,scope:DRIVE_SCOPE,include_granted_scopes:false,callback:r=>{
    token='';until=0;
    if(r.error||!r.access_token||!api.hasGrantedAllScopes(r,DRIVE_SCOPE)){out.textContent='Drive access was not granted.';refresh();return;}
    token=r.access_token;until=Date.now()+Math.min(Number(r.expires_in)||3600,3600)*1000;out.textContent='Drive connected for this tab. Choose a file to create.';refresh();
   },error_callback:()=>{out.textContent='The Google permission window did not finish.';}});
   client.requestAccessToken({prompt:'select_account'});
  };
  clear.onclick=()=>{token='';until=0;out.textContent='Drive access cleared in this tab.';refresh();};
  window.addEventListener('pagehide',()=>{token='';until=0;refresh();},{once:true});
  actions.append(label);
  for(const [kind,f] of Object.entries(TARGETS)){
   const b=button('Create '+f.name);actions.append(b);
   b.onclick=async()=>{if(busy)return;if(!token||Date.now()>=until){clear.click();out.textContent='Connect Drive again first.';return;}
    if(!title.value.trim()){out.textContent='Enter a file name first.';title.focus();return;}
    busy=true;refresh();out.textContent='Waiting for Google to confirm the new file…';
    try{const item=await makeGoogleFile(kind,title.value,token);out.replaceChildren(document.createTextNode(item.name+' created. '),anchor('Open new file',item.url));title.value='';}
    catch(e){out.textContent=e.message;}finally{busy=false;refresh();}
   };
  }
  docs.append(connect,clear,actions,out);refresh();
 }
 const shortcuts=el('div');shortcuts.className='tc-plugin-links';shortcuts.append(anchor('Open Docs','https://docs.google.com/'),anchor('Open Slides','https://slides.google.com/'),anchor('Open Sheets','https://sheets.google.com/'));docs.append(shortcuts);
 const alerts=el('section');alerts.className='tc-plugin';const test=button('Send test notification'),result=status();alerts.append(el('strong','Notifications'),el('small','Sends a test alert when you press the button. Scheduled alerts while Tumlio is closed are not connected.'),test,result);
 test.onclick=async()=>{if(!('Notification' in window)||!('serviceWorker' in navigator)){result.textContent='Notifications are not available here. On iPhone, try opening Tumlio from your Home Screen.';return;}test.disabled=true;try{
 const consent=await Notification.requestPermission();
 if(consent!=='granted'){result.textContent='Notifications weren’t allowed. You can change that in browser settings.';return;}
 await navigator.serviceWorker.register('/tumlio-alerts-sw.js',{scope:'/'});
 const registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),8000))]);
 await registration.showNotification('Tumlio test notification',{body:'Notifications work on this device.',tag:'tumlio-test'});
 result.textContent='Test notification sent to this device.';
 }catch{result.textContent='This browser did not deliver the test notification.';}finally{test.disabled=false;}};
 const location=el('section');location.className='tc-plugin';const detect=button('Show approximate location'),reset=button('Clear location'),where=status();reset.hidden=true;
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'unavailable';
 location.append(el('strong','Location & time zone'),el('small','Device time zone: '+zone+'. If you opt in, approximate location is shown only in this tab. Tumlio does not save it or send it to AI.'),detect,reset,where);
 detect.onclick=()=>{if(!navigator.geolocation){where.textContent='This browser cannot provide location.';return;}detect.disabled=true;where.textContent='Waiting for location permission…';
 navigator.geolocation.getCurrentPosition(({coords})=>{where.textContent='Approximate coordinates: '+coords.latitude.toFixed(1)+', '+coords.longitude.toFixed(1)+'.';reset.hidden=false;detect.disabled=false;},()=>{where.textContent='Location is unavailable or permission wasn’t granted.';detect.disabled=false;},{enableHighAccuracy:false,maximumAge:0,timeout:10000});
 };
 reset.onclick=()=>{where.textContent='Location cleared.';reset.hidden=true;};
 let engine="kitesurf";
 const browser=el('section');browser.className='tc-plugin';const description=el('small');browser.append(el('strong','Public site check'),description);
 if(pilot&&typeof runBrowserCheck==='function'){
  const pick=el('select');pick.setAttribute('aria-label','Site to check');for(const [id,labelText] of [['wholewren','Wholewren home'],['tumlio','Tumlio welcome']]){const o=el('option',labelText);o.value=id;pick.append(o);}
  const check=button('Run browser check'),feedback=status(), image=el('img');image.hidden=true;image.style.cssText='display:none;max-width:100%;height:auto;margin-top:.6rem;border-radius:.6rem';browser.append(pick,check,feedback,image);
  check.onclick=async()=>{check.disabled=true;pick.disabled=true;provider.disabled=true;image.removeAttribute('src');image.style.display='none';feedback.textContent='Checking the public page…';
    try{const r=await runBrowserCheck(pick.value,engine);feedback.textContent=(r.title||'Public page')+' · '+(engine==='visual'?'Preview ready':engine==='firecrawl'?'Public text extracted':'HTTP '+r.status) +' · '+r.engine+'.'+(engine==='firecrawl'&&typeof r.excerpt==='string'?' '+r.excerpt.slice(0,1200):'');if(r.image&&engine==='visual'&&typeof r.image==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(r.image)&&r.image.length<700000){image.src='data:image/jpeg;base64,'+r.image;image.alt=r.title+' public-page screenshot';image.style.display='block';image.hidden=false;}}
    catch(e){feedback.textContent=e.message;}finally{check.disabled=false;pick.disabled=false;provider.disabled=false;}
  };
 }
 const own=el('section');own.className='tc-plugin';own.append(el('strong','My Browserless · personal allowance'),el('small','Use your own Browserless Free account. Tumlio checks the plan before starting a browser. Browserless Free resets monthly: 1,000 units, up to about 8 hours of browser runtime if spent only on browser time. Short sessions are rounded up. This pilot opens only listed public pages. It does not share cookies, sign in, submit forms, store a key, or switch to another provider.' ));
 const help=el('div');help.className='tc-plugin-links';help.append(anchor('Create a free account','https://www.browserless.io/signup/email?plan=free'),anchor('Get your API key','https://www.browserless.io/account/'),anchor('Provider terms','https://www.browserless.io/terms-of-service'));own.append(help);
 if(hasSession&&typeof runBrowserless==='function'){
  const keyLabel=el('label','Browserless API key'),field=el('input');field.type='password';field.autocomplete='off';field.spellcheck=false;field.maxLength=512;keyLabel.append(field);
  const witness=el('label'),approved=el('input');approved.type='checkbox';approved.className='tc-check';witness.append(approved,document.createTextNode(' I am of legal age to own this Browserless Free account and agree to use its allowance.'));
  const verify=button('Verify Free account'),forget=button('Disconnect Browserless'),run=button('Run with my Browserless');
  const picker=el('select');picker.setAttribute('aria-label','Site for personal Browserless');for(const [v,labelText] of [['wholewren','Wholewren home'],['tumlio','Tumlio welcome']]){const o=el('option',labelText);o.value=v;picker.append(o);}
  const out=status();let key='',busy=false;
  const refresh=()=>{forget.hidden=!key;run.disabled=busy||!key||!approved.checked;verify.disabled=busy||!approved.checked;picker.disabled=busy;field.disabled=busy;approved.disabled=busy;};
  approved.onchange=()=>{if(!approved.checked)key='';refresh();};
  verify.onclick=async()=>{if(busy||!approved.checked)return;const value=field.value.trim();if(!value){out.textContent='Enter the API key from your Browserless dashboard.';return;}
   key='';busy=true;field.value='';refresh();out.textContent='Checking your account plan. This does not start a browser…';
   try{const r=await runBrowserless({key:value,action:'verify',adultFree:true});if(r.plan!=='Free')throw Error('Free plan wasn’t confirmed.');key=value;out.textContent='Browserless Free verified for this tab.';}
   catch(e){out.textContent=e.message;}finally{busy=false;refresh();}
  };
  forget.onclick=()=>{key='';field.value='';approved.checked=false;out.textContent='Browserless disconnected.';refresh();};
  run.onclick=async()=>{if(busy||!key||!approved.checked)return;busy=true;refresh();out.textContent='Checking Free plan and loading the page in Browserless…';
   try{const r=await runBrowserless({key,action:'run',site:picker.value,adultFree:true});out.textContent=r.title+' · HTTP '+r.status+' · check used your Browserless allowance.';}
   catch(e){out.textContent=e.message;}finally{busy=false;refresh();}
  };
  window.addEventListener('pagehide',()=>{key='';field.value='';approved.checked=false;refresh();},{once:true});
  own.append(keyLabel,witness,verify,forget,picker,run,out);refresh();
 }else own.append(el('small','Sign in to Tumlio first to connect your account.'));
 const chooser=el('section');chooser.className='tc-plugin';chooser.append(el('strong','Browser picker'));
 const label=el('label','Browser provider'), provider=el('select');label.append(provider);
 for(const [value,title] of [['kitesurf','Tumlio Cloud · Kitesurf'],['chromium','Tumlio Cloud · Chromium'],['http','Fast HTTPS · no browser minutes'],['visual','Chromium screenshot · beta'],['browserless','My Browserless Free'],['local','Open in my browser · manual'],['browserbase','Browserbase · setup only'],['firecrawl','Firecrawl · free public text beta'],['browseruse','Browser Use · self-host setup only']]){
  const o=el('option',title);o.value=value;provider.append(o);
 }
 const manual=el('div');manual.append(el('small','Open a page yourself. This uses no cloud browser minutes; Tumlio’s AI cannot control the tab.'),anchor('Open Wholewren','https://wholewren.com/'),anchor('Open Tumlio','https://tumlio.wholewren.com/'));
 const alternative=el('div');alternative.append(el('small','Browserbase offers a free plan with one browser hour listed. It is not connected to Tumlio, and selecting it does not run anything.'),anchor('Browserbase Free plan','https://www.browserbase.com/pricing'));
 const fire=el('div');fire.append(el('small','Firecrawl can extract content from public pages. It is not an interactive browser and is not connected here.'),anchor('Firecrawl plans','https://www.firecrawl.dev/pricing'));const bu=el('div');bu.append(el('small','The open-source Browser Use runner needs a computer or server you keep on. Hosted Browser Use bills separately. This option is not connected.'),anchor('Browser Use quickstart','https://docs.browser-use.com/open-source/quickstart'));
 const panels=[browser,own,manual,alternative,fire,bu];
 const update=()=>{const choice=provider.value;const cloud=['kitesurf','chromium','http','visual'].includes(choice)||(choice==='firecrawl'&&pilot);if(cloud){engine=choice;description.textContent=choice==='firecrawl'?'Sends the selected public URL to Firecrawl and returns a text excerpt. No account or API key. Five pilot attempts per UTC day, plus Firecrawl’s own free limits.':choice==='http'?'Fast public title and status check. No JavaScript, no browser minutes. Separate private pilot cap: 60 checks a day.':choice==='visual'?'Captures a public-page preview in Chromium. Shares the 30-a-day browser cap. No login or private content.':'Loads an approved public page in the selected cloud browser. Both engines and screenshots share 30 pilot checks per day. No login, cookies or forms.';}
  for(const el of panels)el.style.display='none';
  const selected=cloud?browser:choice==='browserless'?own:choice==='local'?manual:choice==='firecrawl'?fire:choice==='browseruse'?bu:alternative;selected.style.display='';
 };
 chooser.append(label,...panels);provider.onchange=update;update();
 if(!pilot)browser.append(el('small','Cloud browser runs are limited to the signed-in pilot.'));
 root.append(chooser,docs,alerts,location);
}
