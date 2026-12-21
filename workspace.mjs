
import {mountHomeChat} from './home-chat.mjs?v=workspace-01';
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
export const pages={home:'Home',connections:'Connectors',mcp:'Custom MCP',ai:'AI models',profile:'Profile',cookies:'Cookies',...Object.fromEntries(Object.entries(services).map(([k,v])=>[k,v[0]]))};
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
export function mountWorkspace(root,{getSession,saveProfile,signOut,onReady}){
 const shell=E('div','','tw-shell'), rail=E('div','','tw-rail'),nav=E('nav','','tw-nav'),view=E('div','','tw-view');
 nav.setAttribute('aria-label','Workspace');const brand=internal('home','Tumlio','tw-brand');
 const icons={home:'⌂',connections:'◉',mcp:'◇',ai:'✧',profile:'◎',cookies:'◌'};
 const navLinks={};for(const k of ['home','connections','mcp','ai','profile']){
  const a=internal(k,'','tw-navlink');const icon=E('b',icons[k]);icon.setAttribute('aria-hidden','true');a.append(icon,E('span',pages[k]));nav.append(a);navLinks[k]=a;
 }
 rail.append(brand,nav,internal('cookies','Cookies & storage','tw-railnote'));
 const content=E('div','','tw-route'),host=E('div','','tw-content');view.append(content,host);shell.append(rail,view);root.replaceChildren(shell);
 let routeCount=0,started=false,owner=undefined;
 let reveal, more=false;
 const setup=(p,u,step,failed)=>{
  rail.hidden=true;host.hidden=true;content.replaceChildren();
  const box=section(!u?(failed?'Couldn’t check your sign-in':'Sign in to finish setup'):step===2?'Choose your connectors':'Make Tumlio yours',
   !u?(failed?'Try again to resume your setup.':'Use the account you just created to continue.'):step===2?'Pick what you want to set up later. Nothing connects until you authorize it.':'Review your name and email, then read the policies before continuing.');
  box.prepend(E('p',u?'ACCOUNT SETUP / '+step+' OF 2':'TUMLIO','tw-kicker'));
  if(!u){box.append(internal('signin','Sign in','tw-button tw-primary'),internal('home','Continue as guest'));content.append(box);return;}
  if(step===1){
   box.append(profileForm(p,true,async next=>{await saveProfile(u.id,next);await show('setup');}));
  }else{
   const form=E('form','','tw-form');
   for(const k of ['github','google','stripe']){
    const [label,cb]=check(services[k][0],k);cb.checked=p.choices.includes(k);
    const item=E('div','','tw-choice');item.append(label,E('small',services[k][1]));form.append(item);
   }
   const extra=E('details','','tw-extra');extra.append(E('summary','More ways to connect'),E('p','After setup, open Connectors for Slack and browser tools, or Custom MCP for compatible public and remote tools.'));form.append(extra);
   const finish=submit('Go to Home'),skip=E('button','Skip for now','tw-button'),status=serverNote();skip.type='button';form.append(finish,skip,status);
   const complete=async choices=>{if(finish.disabled)return;finish.disabled=skip.disabled=true;status.textContent='Finishing setup…';try{await saveProfile(u.id,{choices,completed:true});location.hash='home';}
    catch{status.textContent='Couldn’t finish setup. Please try again.';}finally{finish.disabled=skip.disabled=false;}};
   form.onsubmit=e=>{e.preventDefault();void complete(['github','google','stripe'].filter(k=>form.elements.namedItem(k).checked));};
   skip.onclick=()=>void complete([]);box.append(form);
  }
  content.append(box);box.querySelector('h1')?.focus();
 };
 const cards=(keys,p)=>{
  const g=E('div','','tw-grid');
  for(const k of keys){const [name,note]=services[k];const card=E('article','','tw-choice');card.append(E('h2',name),E('p',note,'tw-note'));if(p.choices.includes(k))card.append(E('small','Selected in setup'));card.append(internal(k,'View '+name));g.append(card);}return g;
 };
 const show=async page=>{
  const turn=++routeCount;let session=null,failed=false;
  try{session=await getSession();}catch{failed=true;}
  if(turn!==routeCount||!shell.isConnected)return;
  const user=session?.user??null,uid=user?.id??null,p=profileOf(user);
  if(page==='setup'||needsSetup(user,p)){
   if(page!=='setup'){location.hash='setup';return;}
   if(user&&p.accepted&&p.completed){location.hash='home';return;}
   document.title='Account setup · Tumlio';setup(p,user,p.accepted?2:1,failed);return;
  }
  if(owner!==undefined&&owner!==uid){host.replaceChildren();started=false;reveal=null;}
  owner=uid;rail.hidden=false;
  const navKey=['github','google','stripe','slack','browser'].includes(page)?'connections':page;
  for(const [k,a] of Object.entries(navLinks)){if(k===navKey)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  document.title=(pages[page]||pages.home)+' · Tumlio';content.replaceChildren();
  host.hidden=!['home','mcp','ai','github','google','slack','browser'].includes(page);
  if(page==='connections'){
   const s=section('Connectors','Manage each app separately. Nothing gets access until you authorize it.');
   s.append(cards(['github','google','stripe'],p));const ex=E('details','','tw-extra');ex.append(E('summary','More connectors'),cards(['slack','browser'],p),internal('mcp','Open Custom MCP'));ex.open=more;ex.ontoggle=()=>{more=ex.open;};s.append(ex);content.append(s);
  }else if(page==='profile'){
   const s=section('Profile',user?'Manage your account details.':'You’re browsing as a guest.');content.append(s);
   if(user){s.append(profileForm(p,false,next=>saveProfile(uid,next)),internal('cookies','Cookies & storage'));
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
   const s=section(services[page][0],services[page][1]);s.append(internal('connections','All connectors'));if(page==='github')s.append(internal('mcp','Browse a public repo under Custom MCP'));content.append(s);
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
