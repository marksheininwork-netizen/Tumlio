
import {mountHomeChat} from './home-chat.mjs?v=workspace-01';
import {mountPlanner} from './business-planner.mjs?v=business-01';
import {mountGithubAccount} from './github-account-ui.mjs';
export const POLICY='2026-12-21';
export const PROFILE_ROLLOUT='2026-12-21T19:25:00Z';
export const needsSetup=(user,p=profileOf(user))=>Boolean(user&&(!p.accepted||!p.completed)&&(p.accepted||Date.parse(user.created_at)>=Date.parse(PROFILE_ROLLOUT)));
export const services={
 github:['GitHub','Browse public repos and use the read-only private sandbox pilot.'],
 google:['Google Workspace','One connection for Drive, Docs, Slides, Gmail and Calendar. Broader access is pending Google review.'],
 stripe:['Stripe','Test-mode read only is planned. No live charges, refunds or payouts.'],
 slack:['Slack','Selected channels only. No sending.'],
 browser:['Browser tools','Public-page checks and bring-your-own browser options.'],
};
export const pages={home:'Home',planner:'Business planner',connections:'Connectors',mcp:'Custom MCP',ai:'AI models',profile:'Profile',cookies:'Cookies',...Object.fromEntries(Object.entries(services).map(([k,v])=>[k,v[0]]))};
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
export function mountWorkspace(root,{getSession,saveProfile,signOut,renderPasskeys,onReady}){
 const shell=E('div','','tw-shell'), rail=E('div','','tw-rail'),nav=E('nav','','tw-nav'),view=E('div','','tw-view');
 nav.setAttribute('aria-label','Workspace');const brand=internal('home','Tumlio','tw-brand');
 const icons={home:'▦',planner:'▤',connections:'◉',mcp:'◇',ai:'✧',profile:'◎',cookies:'◌'};
 const navLinks={};for(const k of ['home','planner','connections','mcp','ai','profile']){
  const a=internal(k,'','tw-navlink');const icon=E('b',icons[k]);icon.setAttribute('aria-hidden','true');a.append(icon,E('span',pages[k]));nav.append(a);navLinks[k]=a;
 }
 rail.append(brand,nav,internal('cookies','Cookies & storage','tw-railnote'));
 const content=E('div','','tw-route'),host=E('div','','tw-content');view.append(content,host);shell.append(rail,view);root.replaceChildren(shell);
 let routeCount=0,started=false,owner=undefined;
 let reveal, more=false, planner, plannerOwner, selectedRepo='', onboardingStage=2;
 const finishSetup=async uid=>{await saveProfile(uid,{choices:[],completed:true});onboardingStage=2;location.hash='home';};

 function publicRepoCard(){
  const card=E('div','','tw-choice'), label=E('label','Public repository','tw-field'),input=E('input'),button=E('button','Connect GitHub','tw-button'),status=serverNote();
  input.placeholder='owner/repository';input.maxLength=152;input.value=selectedRepo;label.append(input);button.type='button';
  card.append(E('h2','GitHub'),E('p','Connect a public repository for this session. This checks public GitHub data, not your account. Private access remains limited to the sandbox pilot.','tw-note'),label,button,status);
  if(selectedRepo)status.textContent='Verified public repository: '+selectedRepo;
  button.onclick=async()=>{
   const raw=input.value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'');
   if(!/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][a-z0-9._-]{0,99}$/i.test(raw)){status.textContent='Enter a valid public repository as owner/repository.';return;}
   button.disabled=true;status.textContent='Checking the public repository…';
   try{
    const r=await fetch('https://api.github.com/repos/'+raw,{headers:{accept:'application/vnd.github+json'},credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(7000)});
    if(!r.ok)throw Error(r.status===403||r.status===429?'GitHub’s public rate limit may have been reached. Try again later.':'GitHub could not verify this public repository.');
    const repo=await r.json();if(!repo||repo.private!==false||typeof repo.full_name!=='string'||repo.full_name.toLowerCase()!==raw.toLowerCase())throw Error('GitHub did not confirm a public repository.');
    selectedRepo=repo.full_name;status.textContent='Connected for this session: '+selectedRepo+'. No private access granted.';
    card.querySelector('[data-repo]')?.remove();
    const open=policyLink('https://github.com/'+selectedRepo,'Open public repository');open.dataset.repo='yes';card.append(open);
   }catch(e){status.textContent=e instanceof TypeError?'Couldn’t reach GitHub. Try again.':e.message;}finally{button.disabled=false;}
  };
  return card;
 }
 const setup=(p,u,step,failed)=>{
  rail.hidden=true;host.hidden=true;content.replaceChildren();
  const box=section(!u?(failed?'Couldn’t check your sign-in':'Sign in to finish setup'):step===3?'Build your business plan':step===2?'Connect your tools':'Make Tumlio yours',
   !u?(failed?'Try again to resume your setup.':'Use the account you just created to continue.'):step===3?'Tell us what you have and what you want to build.':step===2?'Connect what’s available now. You can continue without linking accounts.':'Review your name and email, then read the policies before continuing.');
  box.prepend(E('p',u?'ACCOUNT SETUP / '+step+' OF 3':'TUMLIO','tw-kicker'));
  if(!u){box.append(internal('signin','Sign in','tw-button tw-primary'),internal('home','Continue as guest'));content.append(box);return;}
  if(step===1){
   box.append(profileForm(p,true,async next=>{await saveProfile(u.id,next);await show('setup');}));
  }else if(step===2){
   const next=E('button','Continue to business planner','tw-button tw-primary');next.type='button';next.onclick=()=>{onboardingStage=3;void show('setup');};box.append(next);
   renderPasskeys?.(box,u);
   mountGithubAccount(box,{getAccessToken:async()=>{const s=await getSession();return s?.user?.id===u.id?s.access_token:null;}});
   for(const k of ['google','stripe']){
    const item=E('article','','tw-choice'),b=E('button','Connect '+services[k][0],'tw-button');
    b.disabled=true;b.type='button';
    item.append(E('h2',services[k][0]),E('p',k==='google'?'Waiting for Google’s broader Workspace approval. Signing into Tumlio does not connect your files or Gmail.':'Stripe account authorization isn’t available yet. No live payment actions.'),b);
    box.append(item);
   }

  }else{
   planner=section('Business planner','Continue your launch checklist or rank a different idea.');
   const build=E('div','','tw-plan-stage');
   mountPlanner(build,{onComplete:async()=>{await finishSetup(u.id);build.querySelectorAll('[data-setup-only]').forEach(n=>n.remove());planner.append(build);}});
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
  if(plannerOwner!==uid){planner=null;selectedRepo='';onboardingStage=2;plannerOwner=uid;}
  if(page==='setup'||needsSetup(user,p)){
   if(page!=='setup'){location.hash='setup';return;}
   if(user&&p.accepted&&p.completed){location.hash='home';return;}
   document.title='Account setup · Tumlio';setup(p,user,p.accepted?onboardingStage:1,failed);return;
  }
  if(owner!==undefined&&owner!==uid){host.replaceChildren();started=false;reveal=null;}
  owner=uid;rail.hidden=false;
  const navKey=['github','google','stripe','slack','browser'].includes(page)?'connections':page;
  for(const [k,a] of Object.entries(navLinks)){if(k===navKey)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  document.title=(pages[page]||pages.home)+' · Tumlio';content.replaceChildren();
  host.hidden=!['home','mcp','ai','github','google','slack','browser'].includes(page);
  if(page==='planner'){
   if(!planner){planner=section('Business planner','Rank ideas, choose a playbook or enter your own, then follow a launch checklist one step at a time.');mountPlanner(planner);}
   content.append(planner);
  }else if(page==='home'){
   const s=section('Build your business','Pick an idea that fits your goals and budget. Then get an exact next step.');s.append(internal('planner','Open business planner','tw-button tw-primary'));content.append(s);
  }else if(page==='connections'){
   const s=section('Connectors','Manage each app separately. Nothing gets access until you authorize it.');
   s.append(cards(['github','google','stripe'],p));const ex=E('details','','tw-extra');ex.append(E('summary','More connectors'),cards(['slack','browser'],p),internal('mcp','Open Custom MCP'));ex.open=more;ex.ontoggle=()=>{more=ex.open;};s.append(ex);content.append(s);
  }else if(page==='profile'){
   const s=section('Profile',user?'Manage your account details.':'You’re browsing as a guest.');content.append(s);
   if(user){s.append(profileForm(p,false,next=>saveProfile(uid,next)),internal('cookies','Cookies & storage'));renderPasskeys?.(s,user);
    const b=E('button','Sign out','tw-button'),status=serverNote();b.onclick=async()=>{b.disabled=true;try{await signOut();location.hash='signin';}catch{b.disabled=false;status.textContent='Couldn’t sign out. Try again.';}};s.append(b,status);}
   else s.append(internal('signin','Sign in','tw-button tw-primary'),internal('signup','Create an account'));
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
   const s=section(services[page][0],services[page][1]);s.append(internal('connections','All connectors'));if(page==='github'){mountGithubAccount(s,{getAccessToken:async()=>{const v=await getSession();return uid&&v?.user?.id===uid?v.access_token:null;}});s.append(internal('mcp','Browse a public repo under Custom MCP'));}content.append(s);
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
