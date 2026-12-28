import {mountGithubAccount} from './github-account-selfserve-01.mjs';

import {mountHomeChat} from './home-chat-unified-01.mjs';
import {mountPlanner} from './business-saved-01.mjs';
import {mountAIOps} from './aiops-ui.mjs';
export const POLICY='2026-12-21';
export const PROFILE_ROLLOUT='2026-12-21T19:25:00Z';
export const needsSetup=(user,p=profileOf(user))=>Boolean(user&&(!p.accepted||!p.completed)&&(p.accepted||Date.parse(user.created_at)>=Date.parse(PROFILE_ROLLOUT)));
export const services={
 github:['GitHub','Connect your GitHub account for read-only access to repositories you select.'],
 google:['Google Workspace','One connection for Drive, Docs, Slides, Gmail and Calendar. Broader access is pending Google review.'],
 stripe:['Stripe','Test-mode read only is planned. No live charges, refunds or payouts.'],
 slack:['Slack','Selected channels only. No sending.'],
 browser:['Browser tools','Public-page checks and bring-your-own browser options.'],
};
export const pages={home:'Home',planner:'My business',aiops:'AI workflows',connections:'Connectors',mcp:'Custom MCP',ai:'AI models',profile:'Profile',help:'Help',cookies:'Cookies',...Object.fromEntries(Object.entries(services).map(([k,v])=>[k,v[0]]))};
export const workspaceRoute=p=>Object.hasOwn(pages,p)||p==='setup';
export function profileOf(user){
 const m=user?.user_metadata||{},p=m.tumlio_profile||{};
 const safe=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
 return {name:safe(p.name,80)||safe(m.full_name,80)||safe(m.name,80)||safe(m.username,80),contactEmail:safe(p.contactEmail,254)||safe(user?.email,254),accountEmail:safe(user?.email,254),accepted:p.policy===POLICY&&typeof p.acceptedAt==='string',completed:p.completed===true,choices:Array.isArray(p.choices)?p.choices.filter(x=>['github','google','stripe'].includes(x)):[]};
}
const E=(tag,t,c)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n;};
function link(url,t,kind='tw-button'){const n=E('a',t,kind);n.href=url;return n;}
function internal(route,t,kind){return link('#'+route,t,kind);}
function section(title,note){
 const s=E('section','','tw-panel');const h=E('h1',title);h.tabIndex=-1;s.append(h);
 if(note)s.append(E('p',note,'tw-note'));
 return s;
}
function check(t,name,required=false){
 const x=E('label','','tw-check'),cb=E('input');cb.type='checkbox';cb.name=name;cb.required=required;x.append(cb,t);return [x,cb];
}
function field(t,name,value,type='text'){const l=E('label',t,'tw-field'),x=E('input');x.name=name;x.type=type;x.value=value;x.autocomplete=name==='name'?'name':'email';x.maxLength=name==='name'?80:254;x.required=true;l.append(x);return l;}
function policyLink(url,t){const a=link(url,t,'tw-textlink');a.target='_blank';a.rel='noopener noreferrer';return a;}
function submit(t){const b=E('button',t,'tw-button tw-primary');b.type='submit';return b;}
function serverNote(){const n=E('p','','tw-status');n.setAttribute('role','status');return n;}
function profileForm(p,requiredPolicies,save){
 const f=E('form','','tw-form');f.append(field('Display name','name',p.name),field('Contact email','contactEmail',p.contactEmail,'email'));
 if(p.accountEmail)f.append(E('small','Sign-in email: '+p.accountEmail+'. Editing your contact email does not change your verified sign-in address.'));
 let terms,privacy;
 if(requiredPolicies){
  let t,pr;[t,terms]=check('I accept the ','terms',true);t.append(policyLink('/terms/','Terms of Use'));
  [pr,privacy]=check('I’ve read the ','privacy',true);pr.append(policyLink('/privacy/','Privacy Policy'));
  f.append(t,pr,E('small','Essential browser storage keeps you signed in. Optional tracking is off.'),policyLink('/privacy/#browser-storage','About cookies and browser storage'));
 }
 const b=submit(requiredPolicies?'Continue':'Save changes'),status=serverNote();f.append(b,status);
 f.onsubmit=async e=>{
  e.preventDefault();if(b.disabled||!f.reportValidity())return;
  const d=new FormData(f),name=String(d.get('name')||'').trim(),contactEmail=String(d.get('contactEmail')||'').trim();
  if(!name||!contactEmail||requiredPolicies&&(!terms.checked||!privacy.checked)){status.textContent='Complete all required fields.';return;}
  b.disabled=true;status.textContent='Saving…';
  try{await save({name,contactEmail,...(requiredPolicies?{policy:POLICY,acceptedAt:new Date().toISOString()}: {})});status.textContent='Saved.';}
  catch{status.textContent='Couldn’t save. Your changes are still here; please try again.';}
  finally{b.disabled=false;}
 };
 return f;
}

const iconPaths={
 brand:'<rect x="3" y="14" width="5" height="7" rx="1.4"/><rect x="9.5" y="9.5" width="5" height="11.5" rx="1.4"/><rect x="16" y="4" width="5" height="17" rx="1.4"/>',
 home:'<path d="M3 10.5 12 3l9 7.5M5.5 9v11.5h13V9M9 20.5V15a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5.5"/>',
 aiops:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m7.5 12 2.5 2.5 5.8-6M13 16h3"/>',
 planner:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m8.3 12 1.4 1.5 2.5-2.9m1.3 2.3h2.7m-7.5 4h7.5"/>',
 connections:'<path d="m10 14 4-4m-5 5-1 1a3.5 3.5 0 0 1-5-5l3.5-3.5a3.5 3.5 0 0 1 5 0m3.5 1.5 1-1a3.5 3.5 0 0 1 5 5l-3.5 3.5a3.5 3.5 0 0 1-5 0"/>',
 browser:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9h18M6 7h.01m2.5 0h.01m2.5 0h.01m.5 9v-3l4 1.8-2 .6-.7 1.6z"/>',
 mcp:'<path d="M9 6V3m6 3V3M7 6h10v3a5 5 0 0 1-5 5h0a5 5 0 0 1-5-5V6Zm5 8v4a3 3 0 0 0 3 3h2"/>',
 ai:'<path d="m12 2.8 1.9 5.3 5.3 1.9-5.3 1.9-1.9 5.3-1.9-5.3L4.8 10l5.3-1.9zm6.2 12.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
 profile:'<circle cx="12" cy="8" r="3.3"/><path d="M5.5 20v-1.6a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5V20"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.1a2.6 2.6 0 1 1 4.9 1.2c-.6.8-2.4 1.3-2.4 3m0 2.7h.01"/>'
};
function railIcon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'24',height:'24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'tw-rail-icon'}))svg.setAttribute(k,v);
 svg.innerHTML=iconPaths[key];
 return svg;
}
export function mountWorkspace(root,{getSession,saveProfile,businessStore,aiopsRPC,signOut,renderPasskeys,onReady}){
 const shell=E('div','','tw-shell'),rail=E('div','','tw-rail tw-icon-rail'),nav=E('nav','','tw-nav'),view=E('div','','tw-view');
 nav.setAttribute('aria-label','Workspace');
 const brand=internal('home','','tw-rail-brand');brand.setAttribute('aria-label','Tumlio home');brand.append(railIcon('brand'));
 const brandTip=E('span','Tumlio','tw-rail-tip');brandTip.setAttribute('aria-hidden','true');brand.append(brandTip);
 const navLinks={};
 for(const [label,keys] of [['Build',['home','planner','aiops']],['Tools',['connections','browser','mcp','ai']],['Account',['profile','help']]]){
  const group=E('div','','tw-nav-group');group.setAttribute('role','group');group.setAttribute('aria-label',label);
  for(const k of keys){
   const a=internal(k,'','tw-navlink'),tip=E('span',pages[k],'tw-rail-tip');
   a.setAttribute('aria-label',pages[k]);tip.setAttribute('aria-hidden','true');a.append(railIcon(k),tip);group.append(a);navLinks[k]=a;
  }
  nav.append(group);
 }
 rail.append(brand,nav);
 const content=E('div','','tw-route'),host=E('div','','tw-content');view.append(content,host);shell.append(rail,view);root.replaceChildren(shell);
 let routeCount=0,started=false,owner=undefined;
 let reveal, more=false, planner, plannerOwner, selectedRepo='', onboardingStage=null, draft={};
 const finishSetup=async uid=>{await saveProfile(uid,{choices:[],completed:true});onboardingStage=null;draft={};location.hash='home';};

 const getGitHubToken=async uid=>{try{const current=await getSession();return uid&&current?.user?.id===uid?current.access_token??null:null;}catch{return null;}};
 const mountGitHubFor=(target,uid,returnToSetup=false)=>mountGithubAccount(target,{getAccessToken:()=>getGitHubToken(uid),returnToSetup});
 function publicRepoCard(){
  const card=E('div','','tw-choice'), label=E('label','Public repository','tw-field'),input=E('input'),button=E('button','Check public repository','tw-button'),status=serverNote();
  input.placeholder='owner/repository';input.maxLength=152;input.value=selectedRepo;label.append(input);button.type='button';
  card.append(E('h2','Public repository lookup'),E('p','Look up a public repository without giving Tumlio access to your account.','tw-note'),label,button,status);
  if(selectedRepo)status.textContent='Verified public repository: '+selectedRepo;
  button.onclick=async()=>{
   const raw=input.value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'');
   if(!/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][a-z0-9._-]{0,99}$/i.test(raw)){status.textContent='Enter a valid public repository as owner/repository.';return;}
   button.disabled=true;status.textContent='Checking the public repository…';
   try{
    const r=await fetch('https://api.github.com/repos/'+raw,{headers:{accept:'application/vnd.github+json'},credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(7000)});
    if(!r.ok)throw Error(r.status===403||r.status===429?'GitHub’s public rate limit may have been reached. Try again later.':'GitHub could not verify this public repository.');
    const repo=await r.json();if(!repo||repo.private!==false||typeof repo.full_name!=='string'||repo.full_name.toLowerCase()!==raw.toLowerCase())throw Error('GitHub did not confirm a public repository.');
    selectedRepo=repo.full_name;status.textContent='Verified public repository: '+selectedRepo+'. No private access granted.';
    card.querySelector('[data-repo]')?.remove();
    const open=policyLink('https://github.com/'+selectedRepo,'Open public repository');open.dataset.repo='yes';card.append(open);
   }catch(e){status.textContent=e instanceof TypeError?'Couldn’t reach GitHub. Try again.':e.message;}finally{button.disabled=false;}
  };
  return card;
 }

 const setup=(p,u,stage,failed)=>{
  rail.hidden=true;host.hidden=true;content.replaceChildren();
  const copy={
   name:['Your account','What should we call you?','This is the name Tumlio will use in your workspace.'],
   email:['Your account','What email should we use?','This is your contact email. It doesn’t change how you sign in.'],
   policies:['Your account','Review the policies','Read the Terms of Use and Privacy Policy before continuing.'],
   security:['Security','Make sign-in easier','You can add a passkey now or do it later in Profile.'],
   connections:['Connections','Connect your tools','Connections are optional. You can continue without linking anything.'],
   planner:['Business plan','Build your business plan','Start with your goal. You can change your answers before choosing a plan.']
  };
  const [label,title,note]=u?(copy[stage]||copy.name):['Tumlio',failed?'Couldn’t check your sign-in':'Sign in to finish setup',failed?'Try again to resume setup.':'Use the account you just created.'];
  const box=section(title,note);box.classList.add('tw-setup-page');box.dataset.setupView=stage;
  box.prepend(E('p',label,'tw-setup-label'));
  const go=n=>{onboardingStage=n;void show('setup');};
  function setupButton(text,fn,cls='tw-button'){const b=E('button',text,cls);b.type='button';b.onclick=fn;return b;}
  const nav=(...buttons)=>{const row=E('div','','tw-setup-actions');row.append(...buttons);return row;};
  function singleField(text,key,value,type,next,back){
   const form=E('form','','tw-form tw-setup-form'),inputLabel=field(text,key,value,type),status=serverNote(),n=submit('Continue');
   const row=back?nav(n,setupButton('Back',()=>go(back))):nav(n);
   form.append(inputLabel,row,status);
   form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;
    const val=String(new FormData(form).get(key)||'').trim();if(!val){status.textContent='Enter a value to continue.';return;}draft[key]=val;go(next);};
   box.append(form);
  }
  if(!u){box.append(internal('signin','Sign in','tw-button tw-primary'),internal('home','Continue as guest'));}
  else if(stage==='name'){singleField('Name','name',draft.name??p.name,'text','email');}
  else if(stage==='email'){
   singleField('Contact email','contactEmail',draft.contactEmail??p.contactEmail,'email','policies','name');
   if(p.accountEmail)box.append(E('small','Sign-in email: '+p.accountEmail,'tw-setup-help'));
  }else if(stage==='policies'){
   const agreement=E('p','','tw-setup-agreement');agreement.append('By choosing Agree and continue, you accept the ',policyLink('/terms/','Terms of Use'),' and acknowledge the ',policyLink('/privacy/','Privacy Policy'),'.');
   const status=serverNote(),agree=setupButton('Agree and continue',async()=>{
    agree.disabled=true;status.textContent='Saving…';try{
     await saveProfile(u.id,{name:draft.name??p.name,contactEmail:draft.contactEmail??p.contactEmail,policy:POLICY,acceptedAt:new Date().toISOString()});
     go('security');
    }catch{agree.disabled=false;status.textContent='Couldn’t save. Try again.';}
   },'tw-button tw-primary');
   box.append(agreement,E('small','Essential browser storage keeps you signed in. Optional tracking is off.','tw-setup-help'),nav(agree,setupButton('Back',()=>go('email'))),status);
  }else if(stage==='security'){
   const tools=E('div','','tw-setup-tools');renderPasskeys?.(tools,u);
   if(tools.childElementCount)box.append(tools);else box.append(E('p','This browser can’t register a passkey here. Google and email will still work.','tw-note'));
   box.append(nav(setupButton('Continue',()=>go('connections'),'tw-button tw-primary')));
  }else if(stage==='connections'){
   box.append(nav(setupButton('Continue to My business',()=>go('planner'),'tw-button tw-primary')));
   const tools=E('div','','tw-setup-tools');mountGitHubFor(tools,u.id,true);
   for(const k of ['google','stripe']){
    const item=E('article','','tw-choice');
    item.append(E('h2',services[k][0]),E('p',k==='google'?'Not available yet. Google sign-in does not connect your Workspace files or Gmail.':'Not available yet. Tumlio won’t ask for payment credentials.','tw-note'));tools.append(item);
   }
   box.append(tools,nav(setupButton('Back',()=>go('security'))));
  }else if(stage==='planner'){
   planner=section('My business','Continue your launch plan or compare other ideas.');
   const build=E('div','','tw-plan-stage');
   mountPlanner(build,{loadBusiness:()=>businessStore(u.id),saveBusiness:snapshot=>businessStore(u.id,snapshot),onComplete:async()=>{await finishSetup(u.id);build.querySelectorAll('[data-setup-only]').forEach(n=>n.remove());planner.append(build);}});
   box.append(build);
  }
  content.append(box);box.querySelector('h1')?.focus();
 };
 const cards=(keys,p)=>{
  const g=E('div','','tw-grid');
  for(const k of keys){const [name,note]=services[k];const card=E('article','','tw-choice');card.append(E('h2',name),E('p',note,'tw-note'));card.append(internal(k,'View '+name));g.append(card);}return g;
 };
 const show=async page=>{
  const turn=++routeCount;let session=null,failed=false;
  try{session=await getSession();}catch{failed=true;}
  if(turn!==routeCount||!shell.isConnected)return;
  const user=session?.user??null,uid=user?.id??null,p=profileOf(user);
  if(plannerOwner!==uid){planner=null;selectedRepo='';onboardingStage=null;draft={};plannerOwner=uid;}
  if(page==='setup'||needsSetup(user,p)){
   if(page==='setup'&&p.accepted){try{if(sessionStorage.getItem('tumlio.githubSetupReturn')==='yes'){sessionStorage.removeItem('tumlio.githubSetupReturn');onboardingStage='connections';}}catch{}}
   if(page!=='setup'){location.hash='setup';return;}
   if(user&&p.accepted&&p.completed){location.hash='home';return;}
   document.title='Account setup · Tumlio';setup(p,user,p.accepted?onboardingStage||'security':(['name','email','policies'].includes(onboardingStage)?onboardingStage:'name'),failed);return;
  }
  if(owner!==undefined&&owner!==uid){host.replaceChildren();started=false;reveal=null;}
  owner=uid;rail.hidden=false;
  const navKey=['github','google','stripe','slack'].includes(page)?'connections':page==='cookies'?'help':page;
  for(const [k,a] of Object.entries(navLinks)){if(k===navKey)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  document.title=(pages[page]||pages.home)+' · Tumlio';content.replaceChildren();
  host.hidden=!['home','mcp','ai','google','slack','browser'].includes(page);
  if(page==='planner'){
   if(!planner){planner=section('My business','Your launch plan, goals, and essential links in one place.');mountPlanner(planner,uid?{loadBusiness:()=>businessStore(uid),saveBusiness:snapshot=>businessStore(uid,snapshot)}:{});}
   content.append(planner);
  }else if(page==='aiops'){
   const s=section('AI workflows','Plan and verify a business run, with evidence before completion.');content.append(s);mountAIOps(s,{rpc:uid&&!user?.is_anonymous&&aiopsRPC?(name,args)=>aiopsRPC(uid,name,args):null,sessionFailed:failed});
  }else if(page==='home'){
   // The dedicated chat panel provides the Home heading and My business shortcut.
  }else if(page==='connections'){
   const s=section('Connectors','Manage each app separately. Nothing gets access until you authorize it.');
   s.append(cards(['github','google','stripe'],p));const ex=E('details','','tw-extra');ex.append(E('summary','More connectors'),cards(['slack','browser'],p),internal('mcp','Open Custom MCP'));ex.open=more;ex.ontoggle=()=>{more=ex.open;};s.append(ex);content.append(s);
  }else if(page==='profile'){
   const s=section('Profile',user?'Manage your account details.':'You’re browsing as a guest.');content.append(s);
   if(user){s.append(profileForm(p,false,next=>saveProfile(uid,next)),internal('cookies','Cookies & storage'));renderPasskeys?.(s,user);
    const b=E('button','Sign out','tw-button'),status=serverNote();b.onclick=async()=>{b.disabled=true;try{await signOut();location.hash='signin';}catch{b.disabled=false;status.textContent='Couldn’t sign out. Try again.';}};s.append(b,status);}
   else s.append(internal('signin','Sign in','tw-button tw-primary'),internal('signup','Create an account'));
  }else if(page==='help'){
   const s=section('Help','Find your way around Tumlio or get help with your account.');
   const grid=E('div','','tw-grid');
   for(const [title,note,dest,label] of [
    ['Getting started','Pick a goal and build a plan one action at a time.','#planner','Open My business'],
    ['Connections','See which apps are available and what access they need.','#connections','Open Connectors'],
    ['Privacy & storage','See how Tumlio handles your information and browser storage.','#cookies','Cookie settings'],
    ['Support','Need help with an account or found a problem?','mailto:tumlio-support@wholewren.com','Email support']
   ]){const c=E('article','','tw-choice');c.append(E('h2',title),E('p',note,'tw-note'),link(dest,label));grid.append(c);}
   s.append(grid);content.append(s);
  }else if(page==='cookies'){
   const s=section('Cookies & storage','Essential browser storage is used for sign-in and app settings.');
   s.append(E('p','Optional tracking is off. There are no analytics or marketing cookie settings to enable in this release.'),policyLink('/privacy/#browser-storage','Read the privacy policy'));content.append(s);
  }else if(page==='stripe'){
   const s=section('Stripe',services.stripe[1]);s.append(E('p','Not connected. Tumlio does not request Stripe credentials here.'),internal('connections','All connectors'));content.append(s);
  }else if(page==='mcp'){
   const s=section('Custom MCP','Discover public tools or check a supported connector’s sign-in method. Saving a URL does not grant access.');content.append(s);
  }else if(page==='ai'){
   const s=section('AI models','Choose a provider below. Home uses the same selection; paid providers are never selected automatically.');s.append(internal('home','Back to Home'));content.append(s);
  }else if(services[page]){
   const s=section(services[page][0],services[page][1]);s.append(internal('connections','All connectors'));if(page==='github'){if(uid)mountGitHubFor(s,uid);else s.append(internal('signin','Sign in to connect GitHub','tw-button tw-primary'));s.append(publicRepoCard(),internal('mcp','Browse public GitHub data under Custom MCP'));}content.append(s);
  }
  if(!host.hidden&&!started){
   started=true;
   void mountHomeChat(host,{getAccessToken:async()=>{try{const latest=await getSession();return (latest?.user?.id??null)===uid?latest?.access_token??null:null;}catch{return null;}},onWorkspaceView:f=>{reveal=f;f(location.hash.slice(1));}})
    .catch(()=>{started=false;host.textContent='Couldn’t load these tools. Reopen this page to try again.';});
  }
  if(reveal&&!host.hidden)reveal(page);
  (content.querySelector('h1')||host.querySelector('h1:not([hidden])'))?.focus();
 };
 onReady(show);
}
