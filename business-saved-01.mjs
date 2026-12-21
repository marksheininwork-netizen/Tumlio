
export const models=[
 ['app','Micro-app',0,5,'build','a small tool that solves one recurring job'],
 ['service','Productized service',0,3,'sell','a fixed-scope service with one clear deliverable'],
 ['digital','Digital product',0,3,'design','a reusable template, guide or checklist'],
 ['pod','Print on demand',25,4,'design','a small set of original designs on one product type'],
 ['dropship','Dropshipping',75,7,'sell','a narrow product offer with a vetted supplier'],
 ['social','Social media brand',0,4,'create','a repeatable original short-form series'],
 ['newsletter','Newsletter',0,3,'write','a short recurring digest that readers opt into'],
 ['education','Learning product',0,4,'teach','a mini lesson and one practice exercise'],
 ['membership','Paid community',0,5,'teach','a founding group with one recurring benefit'],
 ['research','Research and insights',0,4,'write','a useful niche benchmark or briefing']
];
const audiences=['Students','Independent shops','Creators','Freelancers','Local service businesses','Busy parents','Hobbyists','Educators','Remote workers','Community groups'];
const channels=[
 ['Demo page','Record a 30-second walkthrough, add it to a simple page, and ask three willing testers for feedback.'],
 ['Referral','Ask three trusted contacts for one relevant introduction each; explain who would benefit and why.'],
 ['Search guide','Write one article answering a specific customer question and link to the offer from it.'],
 ['Workshop','Offer a 15-minute live demo to a relevant group that has agreed to host it.'],
 ['Community post','Find one group that permits project posts, share something useful, and ask for feedback.'],
 ['Short video','Publish an original short with a clear example. Track comments asking for more.'],
 ['Email digest','Invite people to opt in, then send one useful example and ask a single question.'],
 ['Direct interviews','Ask three consenting people to describe their current workaround before showing the offer.'],
 ['Partner demo','Draft a one-page demo for one complementary partner. Get permission before sharing it.'],
 ['Portfolio case study','Make a fictional before-and-after example and label it clearly as a demo.']
];
export const catalog=models.flatMap(([key,model,budget,hours,skill,offer],i)=>audiences.flatMap((aud,j)=>channels.map(([channel,tactic],k)=>({id:[i,j,k].join('-'),key,model,budget,hours,skill,offer,aud,channel,tactic,title:model+' for '+aud.toLowerCase()+' · '+channel}))));
const custom=(title,aud)=>({key:'custom',model:'Custom idea',title,aud,offer:title,channel:'Direct interviews',tactic:channels[7][1],budget:null,hours:null});
export const feasible=(x,p)=>(x.budget===null||x.budget<=p.budget)&&(x.hours===null||x.hours<=p.hours);
export function rank(p){
 const scored=catalog.map(x=>{
  let score=0;const reasons=[];
  if(p.audience===x.aud){score+=30;reasons.push('matches your audience');}
  if(p.skill===x.skill){score+=26;reasons.push('plays to your experience');}
  if(p.interest===x.key){score+=30;reasons.push('matches your chosen business type');}
  if((['one-time','income'].includes(p.goal)&&['service','digital','research'].includes(x.key))||(p.goal==='recurring'&&['app','newsletter','membership'].includes(x.key))||(p.goal==='learn'&&['app','education','digital'].includes(x.key))||(p.goal==='audience'&&['social','newsletter','membership'].includes(x.key))){score+=15;reasons.push('fits your main goal');}
  const goalInput=(p.goal==='portfolio'?p.topic:p.work||'')||'';
  const hint=String(goalInput).toLowerCase();
  const keywordFit={app:/software|developer|engineer|website|web dev|app|code|coding|program/,design:/design|art|visual|graphic/,social:/content|creat|video|editor|media|film/,service:/consult|client|freelanc|agency|business|sales/,education:/teach|school|student|learn|tutor/,research:/science|research|data|analys|investigat/,digital:/template|spreadsheet|writing|product/};
  if(keywordFit[x.key]?.test(hint)){score+=13;reasons.push('matches your background or topic');}
  if(p.goal==='portfolio'&&['app','digital','service','social','education','research'].includes(x.key)){score+=15;reasons.push('gives you a portfolio piece');}
  if(p.hours>=x.hours){score+=8;reasons.push('fits your weekly time');}
  if(p.budget>=x.budget){score+=12;reasons.push('fits your budget');}
  if(p.hours<x.hours)score-=25;
  if(p.budget<x.budget)score-=60;
  if(p.problem&&x.channel==='Direct interviews')score+=8;
  if(x.channel==='Portfolio case study'&&p.goal==='portfolio')score+=17;
  return {...x,score,reasons};
 }).sort((a,b)=>Number(feasible(b,p))-Number(feasible(a,p))||b.score-a.score);
 return scored;
}
const modelSteps={
 app:[
 ['Open GitHub','Sign in or choose Sign up for a free GitHub account if you need one. Do not add payment details.','https://github.com/'],
 ['Create a private repository','Choose New repository, give it a short name, choose Private, add a README, then Create repository.','https://github.com/new'],
 ['Write the first acceptance test','In the README, write one input, what the user does, and the exact output they should see. Leave everything else out.'],
 ['Build one working screen','Use the prompt below with the AI you chose, or implement the README yourself. Start with fake data and one screen. Do not put keys or personal data in the repo.'],
 ['Run the app before changing it again','Try the normal path, an empty input and a bad input. Ask for one correction at a time, then rerun the same checks.'],
 ['Prepare a shareable demo','Deploy a version with fake data to an approved free host. Open its link in a fresh private browser window before sharing.']
 ],
 service:[['Define what is included','Write the buyer, deliverable, turnaround and one thing you won’t do.'],['Make a before-and-after sample','Use fictional data to show exactly what a customer gets.'],['Write the intake form','Ask three short questions; don’t ask for passwords or payment details.'],['Rehearse delivery','Run through the form and time yourself completing the sample.']],
 digital:[['Outline one useful result','Give the template or guide one job and write three items it must include.'],['Make page one','Build an editable file and fill in one fictional example.'],['Test the download','Export it, open it on your phone, and try making your own copy.'],['Draft the product page','Show the example, what is included and how the buyer can use it.']],
 pod:[['Choose one product','Compare production, shipping, return terms and true cost for one product. Don’t order yet.'],['Create original artwork','Make three sketches without borrowing logos, licensed characters or another creator’s design.'],['Use a mockup','Put one design on one item and inspect it at phone size.'],['Check margin','Subtract production, shipping, payment fees and a return allowance from the proposed price. No purchase yet.']],
 dropship:[['Define product criteria','Choose a low-risk category; exclude regulated goods, lookalikes and misleading claims.'],['Vet two suppliers','Check public delivery estimates, return terms and independent reviews. Don’t connect payment yet.'],['Check unit economics','Subtract shipping, return allowance, platform fees and payment fees from the proposed price.'],['Make an unpublished offer page','Write clear delivery and return language. Don’t accept money before validating fulfillment.']],
 social:[['Choose one series','Write a repeatable format and three original episode ideas.'],['Draft the first script','Write a hook, one example and a closing question. Keep it under 45 seconds.'],['Make a vertical draft','Use original footage or authorized assets. Check captions, audio and mobile crop.'],['Prepare a posting calendar','Write three post ideas with one success measure. Don’t connect or publish without review.']],
 newsletter:[['Write your promise','Tell readers what they’ll learn, how often, and who it’s for.'],['Write issue one','Add an intro, three useful items and a clear next step.'],['Set up a test opt-in','Make a form that explains what subscribers get and how they can unsubscribe.'],['Send only a preview','Open the preview on your phone; check every link before any audience send.']],
 education:[['Define one learning result','Finish the sentence: after this lesson, a learner can ___.'],['Create a five-minute lesson','Add a short example, worked solution and one practice problem.'],['Add feedback','Explain why each common mistake is wrong using plain language.'],['Do a learner test','Ask one willing learner to try it and note where they get stuck.']],
 membership:[['Define the recurring benefit','Write exactly what members get each week and what they don’t get.'],['Prepare a sample week','Draft a welcome message, one useful resource and one discussion prompt.'],['Make a pilot invitation','Clearly explain whether this is a free trial group without asking for a payment method.'],['Set moderation rules','Write participation expectations and how members can leave or report problems.']],
 research:[['Choose one question','Pick a practical decision the reader needs to make.'],['Collect public sources','Save five source links with dates. Do not collect personal information.'],['Create a sample brief','Summarize the results, link the evidence and label unknowns.'],['Ask for a decision test','Have one reader explain what they’d do differently after reading it.']],
 custom:[['Define your smallest test','Write one buyer, one problem and the smallest useful result.'],['Pick a deliverable','Choose a mockup, sample, interactive demo or manual service you can create without payment.'],['Make a first version','Create one complete example with fictional data; list what is out of scope.'],['Run your acceptance test','Try it from a tester’s point of view and write down the first confusing step.']]
};
export function plan(x,p){
 const arr=[
 ['Write your starting brief','Goal: '+describeGoal(p)+'. Audience: '+x.aud+'. Offer: '+x.offer+'. Set aside '+p.hours+' hours per week and keep initial spend within $'+p.budget+'. Write one sentence describing the result you want.'],
 ['Find three examples','Open three public alternatives. For each, note who it serves, what it promises and one thing customers might still need.'],
 ['Check the problem first','Ask three people who agree to talk when they last had the problem. Write down their language; don’t ask them to buy.'],
 ['Choose an exact first version','Pick one deliverable and write one observable test for success. List three things to leave out.'],
 ];
 if(p.mode==='existing'){
  arr.push(['Open the assistant you already use','Check that your existing subscription covers what you need. Open its app or site, and if it supports a GitHub connection, connect only the repo you choose. Otherwise paste only a non-sensitive excerpt. No paid upgrade is required for this plan.']);
 }else if(p.mode==='tumlio'){
  arr.push(['Choose your model in Tumlio','Open AI Models. Select an available model you have permission to use. Use Home to send the copyable prompt only after reviewing what you’re sharing.','/#ai']);
 }else arr.push(['Set up a manual checklist','Open a document or notes app. Copy the finish line and the steps below; no AI account or subscription is needed.']);
 arr.push(...modelSteps[x.key],['Test with a real person who agrees','Share a preview with one willing tester. Ask them what they expected to happen before you explain anything.'],['Fix one issue and retest','Take the highest-impact issue first. Change only that piece, then repeat the same acceptance test.'],['Try your first channel: '+x.channel,x.tactic],['Check launch prerequisites','Review naming, rights, privacy, refund or support obligations, account eligibility and any proposed spend before offering it publicly.'],['Decide whether to launch','Record feedback, clicks or genuine intent. If there’s no signal, change the offer or audience before increasing spending. If it passes, review the public launch yourself.'],['Review after seven days','Compare time and spend to your limits. Write one metric, one lesson and the next smallest improvement.']);
 return arr;
}
export function promptFor(x,p){
 return ['Help me build a '+x.model.toLowerCase()+' for '+x.aud+'. My offer: '+x.offer+'.',
 'Goal: '+describeGoal(p)+'. Time: '+p.hours+' hours/week. Maximum monthly budget: '+money(p.budget)+'.',
 'Propose the smallest first build. Give me ONE step at a time: exact page, button label, text to paste, expected result, and quick check. Do not assume I have authorized an account, granted access, purchased anything, or published.',
 'Use fictional data. Ask before anything is sent, purchased, published or deleted. After I report the result, suggest the next smallest change.'].join('\n');
}
const el=(tag,t,c)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
const btn=(t,c='tw-button')=>{const b=el('button',t,c);b.type='button';return b};
const field=(title,name,type='text',values=null,max=120)=>{
 const l=el('label',title,'tw-field'),i=el(values?'select':'input');i.name=name;
 if(values)for(const [v,t] of values){const o=el('option',t);o.value=v;i.append(o);}
 else{i.type=type;if(type==='text')i.maxLength=max;}
 l.append(i);return l;
};
const clean=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):'';
const options=xs=>xs.map(x=>[x,x]);
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const goalChoices=[
 ['recurring','Recurring revenue (MRR / ARR)'],['one-time','One-time revenue'],
 ['portfolio','Build a portfolio'],['audience','Build an audience']
];
export const plannerDefaults=()=>({goal:'recurring',period:'monthly',mrr:1000,arr:12000,revenue:500,followers:1000,topic:'',skill:'',budget:0,work:'',hours:5,mode:'manual',subscriptions:'',ai:'',audience:'',interest:'',problem:''});
export function describeGoal(p){
 if(p.goal==='recurring')return (p.period==='annual'?money(p.arr)+' ARR':money(p.mrr)+' MRR');
 if(p.goal==='one-time')return money(p.revenue)+' in one-time revenue';
 if(p.goal==='audience')return Number(p.followers).toLocaleString('en-US')+' followers';
 return p.topic?'A portfolio in '+p.topic:'A portfolio in a topic you choose';
}

const detailFields=[
 ['name','Business name',120],['website','Website URL',512],['repository','Repository or project URL',512],
 ['customer','Who it’s for',160],['offer','What you sell or make',240],
 ['milestone','Next milestone',180],['notes','Notes',1600]
];
const safeLink=value=>{
 const raw=clean(value,512);if(!raw)return '';
 try{const url=new URL(raw);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&url.hostname?url.href:'';}catch{return '';}
};
const blankDetails=()=>Object.fromEntries(detailFields.map(([key])=>[key,'']));
export function restoreBusiness(record){
 if(!record||record.version!==1)return null;
 const p=plannerDefaults();
 for(const key of Object.keys(p)){
  const v=record.answers?.[key];
  if(typeof p[key]==='number'){const min=key==='budget'?0:1,max=key==='hours'?168:key==='budget'?1000000:1000000000;if(Number.isInteger(v)&&v>=min&&v<=max)p[key]=v;}
  else if(typeof v==='string')p[key]=clean(v);
 }
 if(!goalChoices.some(([key])=>key===p.goal))p.goal='recurring';
 if(!['monthly','annual'].includes(p.period))p.period='monthly';
 if(!['manual','existing','tumlio'].includes(p.mode))p.mode='manual';
 const id=record.choice?.id;
 const selected=id==='custom'&&clean(record.choice?.title)?custom(clean(record.choice.title),clean(record.choice.audience)||'the people you want to help'):catalog.find(x=>x.id===id);
 if(!selected)return null;
 const details=blankDetails();
 for(const [key,,max] of detailFields)details[key]=['website','repository'].includes(key)?safeLink(record.details?.[key]):clean(record.details?.[key],max);
 const count=plan(selected,p).length;
 return {p,selected,details,actionIndex:Number.isInteger(record.cursor)?Math.max(0,Math.min(count,record.cursor)):0,done:new Set(Array.isArray(record.done)?record.done.filter(i=>Number.isInteger(i)&&i>=0&&i<count):[])};
}

export function mountPlanner(root,{onComplete,onPlanReady,loadBusiness,saveBusiness}={}){
 const screen=el('div','','tw-plan-journal');root.append(screen);
 let p=plannerDefaults(),index=0,selected,actionIndex=0,done=new Set(),copied=false,activeSave=false;
 let details=blankDetails(),saved=null,changed=false,writing=false,leavingAnswers=null,answerRollback=null;
 const snapshot=()=>({version:1,answers:{...p},choice:selected.key==='custom'?{id:'custom',title:selected.title,audience:selected.aud}:{id:selected.id},details:{...details},cursor:actionIndex,done:[...done]});
 function apply(record){
  const x=restoreBusiness(record);if(!x)return false;
  ({p,selected,details,actionIndex,done}=x);return true;
 }
 function saveStatus(){const node=el('p','','tw-status');node.setAttribute('role','status');return node;}
 async function persist(status,after,buttons=[]){
  if(writing||!selected||!saveBusiness)return false;
  writing=true;buttons.forEach(b=>b.disabled=true);status.textContent='Saving…';
  try{const value=snapshot();await saveBusiness(value);saved=value;changed=false;if(after)after();else status.textContent='Saved to your Tumlio account.';return true;}
  catch{status.textContent='Couldn’t save. Your changes are still on screen. Try again.';return false;}
  finally{writing=false;buttons.forEach(b=>b.disabled=false);}
 }
 function overview(message='',moveFocus=true){
  const title=details.name||selected.title;
  const h=heading(title,'Your business details and launch plan.');
  const bar=actions(),resume=btn(done.size===plan(selected,p).length?'Review launch plan':'Open launch plan','tw-button tw-primary'),edit=btn('Edit');
  resume.onclick=()=>action();edit.onclick=()=>editDetails();bar.append(resume,edit);
  const status=saveStatus();status.textContent=message||(!saveBusiness?'Guest preview. Sign in to save your business.':changed?'You have unsaved changes.':saved?'Saved to your Tumlio account.':'Save this business to keep it across devices.');
  if(saveBusiness&&(!saved||changed)){
   const save=btn('Save');save.onclick=()=>persist(status,()=>overview('Saved to your Tumlio account.'),[save,resume,edit]);bar.append(save);
  }else if(!saveBusiness){const link=el('a','Sign in to save','tw-textlink');link.href='#signin';bar.append(link);}
  screen.append(bar,status);
  const card=el('dl','','tw-business-details');
  const row=(label,value,url=false)=>{const wrapper=el('div');const dd=el('dd');const href=url?safeLink(value):'';
   if(href){const a=el('a',value,'tw-textlink');a.href=href;a.target='_blank';a.rel='noopener noreferrer';dd.append(a);}
   else dd.textContent=value||'Not added';
   wrapper.append(el('dt',label),dd);card.append(wrapper);
  };
  for(const [key,label] of detailFields)if(key!=='name')row(label,details[key],['website','repository'].includes(key));
  row('Goal',describeGoal(p));row('Monthly budget',money(p.budget));row('Time available',p.hours+' hours/week');
  row('Primary skill',({build:'Building apps or websites',sell:'Sales or client work',design:'Design',create:'Making content',write:'Writing or research',teach:'Teaching'})[p.skill]||'Starting from scratch');
  if(p.work)row('Current work',p.work);
  row('Build mode',p.mode==='existing'?(p.subscriptions||'Existing AI subscription'):p.mode==='tumlio'?(p.ai||'Tumlio'):'Manual');
  row('Selected idea',selected.title);row('Launch progress',done.size+' of '+plan(selected,p).length+' actions complete');
  screen.append(card);if(onComplete){const end=actions();addHome(end);screen.append(end);}
  if(moveFocus)focus(h);
 }
 function editDetails(){
  const h=heading('Edit my business','Update the details you want to keep together. Don’t include API keys or passwords.');
  const form=el('form','','tw-form tw-business-form'),controls={};
  for(const [key,title,length] of detailFields){
   const l=el('label',title,'tw-field');const input=el(key==='notes'?'textarea':'input');
   input.name=key;input.maxLength=length;input.value=details[key]||'';
   if(['website','repository'].includes(key)){input.type='url';input.placeholder='https://';input.autocapitalize='none';input.spellcheck=false;}
   if(key==='notes')input.rows=4;l.append(input);form.append(l);controls[key]=input;
  }
  const bar=actions(),save=btn(saveBusiness?'Save':'Use in preview','tw-button tw-primary'),cancel=btn('Cancel'),answers=btn('Edit planning answers'),status=saveStatus();
  const read=()=>{const next=blankDetails();
   for(const [key,,length] of detailFields){const input=controls[key];input.setCustomValidity('');const v=clean(input.value,length);
    if(['website','repository'].includes(key)&&v&&!safeLink(v)){input.setCustomValidity('Use a complete http:// or https:// link without a username or password.');input.reportValidity();return null;}
    next[key]=v;
   }
   return next;
  };
  for(const input of Object.values(controls))input.oninput=()=>input.setCustomValidity('');
  save.type='submit';cancel.onclick=()=>{if(answerRollback){apply(answerRollback.before);changed=answerRollback.changed;answerRollback=null;}overview();};answers.onclick=()=>{const next=read();if(!next)return;leavingAnswers={before:snapshot(),changed,details:next};index=0;show();};
  form.onsubmit=async e=>{e.preventDefault();if(writing)return;const next=read();if(!next)return;const previous=details;details=next;
   if(!saveBusiness){answerRollback=null;changed=true;overview();return;}
   const ok=await persist(status,()=>{answerRollback=null;overview('Saved to your Tumlio account.');},[save,cancel,answers,...Object.values(controls)]);
   if(!ok)details=previous;
  };
  bar.append(save,cancel,answers);form.append(bar,status);screen.append(form);focus(h);
 }

 const questionHeading=t=>{const h=el('h2',t);h.tabIndex=-1;return h;};
 const difficulty=x=>x.budget===null?'Estimate your time and costs before committing.':money(x.budget)+' estimated starting cost · '+x.hours+' hrs/week';
 const focus=h=>h.focus();
 const heading=(t,n)=>{screen.replaceChildren();const h=questionHeading(t);screen.append(h);if(n)screen.append(el('p',n,'tw-note'));return h;};
 const actions=()=>el('div','','tw-plan-actions');
 function addHome(bar,label='Finish setup and go to Home'){
  if(!onComplete)return;
  const b=btn(label),st=el('p','','tw-status');st.setAttribute('role','status');b.dataset.setupOnly=st.dataset.setupOnly='true';
  b.onclick=async()=>{if(activeSave)return;activeSave=true;b.disabled=true;try{if(selected&&saveBusiness&&(!saved||changed)){if(!await persist(st,null,[b]))return;}await onComplete();}catch{st.textContent='Couldn’t finish setup. Try again.';b.disabled=false;}finally{activeSave=false;if(b.isConnected)b.disabled=false;}};
  bar.append(b,st);
 }
 const label=(form,title,key,type='text',options=null)=>{
  const l=field(title,key,type,options);const control=l.querySelector('input,select');control.value=p[key]??'';form.append(l);return control;
 };
 function numeric(form,key,title,value,min=0,max=1000000000){
  const n=label(form,title,key,'number');Object.assign(n,{min,max,step:1,value,required:true});n.inputMode='numeric';
  return ()=>{p[key]=n.valueAsNumber;};
 }
 const target={
  title:()=>({recurring:'What recurring revenue are you aiming for?','one-time':'What one-time revenue are you aiming for?',audience:'How many followers do you want?',portfolio:'What do you want your portfolio to be about?'})[p.goal],
  draw(form){
   if(p.goal==='recurring'){
    const cadence=label(form,'How to measure it','period','text',[['monthly','Monthly recurring revenue (MRR)'],['annual','Annual recurring revenue (ARR)']]);
    const holder=el('div');form.append(holder);
    const show=()=>{holder.replaceChildren();const annual=p.period==='annual',key=annual?'arr':'mrr';return numeric(holder,key,annual?'Annual target (USD)':'Monthly target (USD)',p[key],1);};
    let read=show();
    cadence.onchange=()=>{const old=holder.querySelector('input');if(old?.checkValidity())read();p.period=cadence.value;read=show();};
    return ()=>{read();p.period=cadence.value;};
   }
   if(p.goal==='one-time')return numeric(form,'revenue','One-time revenue target (USD)',p.revenue,1);
   if(p.goal==='audience')return numeric(form,'followers','Target followers',p.followers,1);
   const x=label(form,'Portfolio topic','topic');x.placeholder='For example, web design or AI apps';
   return ()=>{p.topic=clean(x.value);};
  },
  note:'Start with the suggested target or choose your own.'
 };
 const questions=[
  {title:()=> 'What’s your goal?',note:'Choose what you want this plan to help you achieve.',draw(f){const x=label(f,'Goal','goal','text',goalChoices);return ()=>{p.goal=x.value;};}},
  target,
  {title:()=> 'What are you good at?',note:'Pick your strongest skill, or start from scratch.',draw(f){const x=label(f,'Primary skill','skill','text',[['','I’m starting from scratch'],['build','Building apps or websites'],['sell','Sales or client work'],['design','Design'],['create','Making content'],['write','Writing or research'],['teach','Teaching']]);return ()=>{p.skill=x.value;};}},
  {title:()=> 'What’s your monthly budget?',note:'$0 is fine. Ideas outside your budget are marked, not hidden.',draw:f=>numeric(f,'budget','Monthly budget (USD)',p.budget,0,1000000)},
  {title:()=> 'What do you do now?',note:'Optional. A broad role or industry is enough. Don’t include your employer’s name or private details.',draw(f){const x=label(f,'Current work or industry','work');x.placeholder='For example, student, designer, or retail';return ()=>{p.work=clean(x.value);};}},
  {title:()=> 'How much time can you spend?',note:'Give yourself a realistic weekly limit.',draw:f=>numeric(f,'hours','Hours per week',p.hours,1,168)},
  {title:()=> 'How do you want to build?',note:'Choose the level of help you want. No new subscription is required.',draw(f){const x=label(f,'Build mode','mode','text',[['manual','Do it myself'],['existing','Use an AI subscription I already have'],['tumlio','Use Tumlio with an AI model I choose']]);return ()=>{p.mode=x.value;};}},
  {title:()=>p.mode==='existing'?'Which AI do you already use?':'Which AI would you like to use?',note:'Optional. Enter a model or subscription name, not an API key.',show:()=>p.mode!=='manual',draw(f){const k=p.mode==='existing'?'subscriptions':'ai',x=label(f,'AI or subscription',''+k);x.placeholder=p.mode==='existing'?'For example, ChatGPT Plus':'For example, Tumlio Free';return ()=>{p[k]=clean(x.value);};}}
 ];
 const visible=()=>questions.filter(q=>!q.show||q.show());
 function show(){
  const qs=visible(),q=qs[index];
  if(!q){if(leavingAnswers){const previous=leavingAnswers.before;answerRollback??=leavingAnswers;details=leavingAnswers.details;leavingAnswers=null;if(previous.answers.mode!==p.mode){actionIndex=0;done=new Set();}changed=true;editDetails();return;}results();return;}
  const h=heading(q.title(),q.note),form=el('form','','tw-form tw-plan-form'),bar=actions();
  const save=q.draw(form);
  const next=btn(index===qs.length-1?'Show my recommendation':'Continue','tw-button tw-primary');next.type='submit';bar.append(next);
  if(index){const back=btn('Back');back.onclick=()=>{index--;show();};bar.append(back);}
  if(leavingAnswers){const cancel=btn('Cancel changes');cancel.onclick=()=>{const x=leavingAnswers;leavingAnswers=null;apply(x.before);changed=x.changed;overview();};bar.append(cancel);}else if(!index)addHome(bar,'Skip to Home');
  form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;save();index++;show();};
  form.append(bar);screen.append(form);focus(h);
 }
 function results(){
  const h=heading('Your recommendation','Goal: '+describeGoal(p)+' · '+money(p.budget)+'/month · '+p.hours+' hrs/week');
  const ideas=rank(p),best=ideas[0],recommended=el('article','','tw-choice tw-recommended'),use=btn('Choose this idea','tw-button tw-primary');
  recommended.append(el('p','Recommended for you','tw-kicker'),el('h3',best.title),el('p',best.reasons.join(' · ')||'A starting point you can adjust.','tw-note'),el('p',difficulty(best),'tw-note'));
  if(!feasible(best,p))recommended.append(el('p','This may need more time or money than you have. Start with a free validation test.','tw-note'));
  use.onclick=()=>pick(best);recommended.append(use);screen.append(recommended);
  const library=el('details','','tw-extra tw-plan-library'),find=el('input'),select=el('select'),choose=btn('Choose selected idea');
  find.type='search';find.placeholder='Search by idea, audience, or channel';find.setAttribute('aria-label','Search other ideas');find.maxLength=100;select.setAttribute('aria-label','Pick another playbook');
  const refresh=()=>{const term=find.value.trim().toLowerCase();select.replaceChildren();
   for(const x of ideas){if(!x.title.toLowerCase().includes(term))continue;const o=el('option',x.title+(feasible(x,p)?'':' · Above budget or time'));o.value=x.id;select.append(o);}
   choose.disabled=!select.options.length;};
  find.oninput=refresh;choose.onclick=()=>{const x=ideas.find(x=>x.id===select.value);if(x)pick(x);};refresh();
  library.append(el('summary','Browse all 1,000 options'),find,select,choose);screen.append(library);
  const idea=el('details','','tw-extra tw-plan-library'),name=el('input'),mine=btn('Use my idea');
  name.placeholder='Name your idea';name.maxLength=120;name.setAttribute('aria-label','Your own business idea');mine.onclick=()=>{const v=clean(name.value);if(v)pick(custom(v,p.audience||'the people you want to help'));else name.focus();};
  idea.append(el('summary','Use your own idea'),name,mine);screen.append(idea);
  const bar=actions(),edit=btn('Edit my answers');edit.onclick=()=>{index=0;show();};bar.append(edit);addHome(bar);screen.append(bar);focus(h);
 }
 function pick(x){selected=x;actionIndex=0;done=new Set();copied=false;changed=true;onPlanReady?.(x);overview();}
 function action(){
  const steps=plan(selected,p),finished=actionIndex>=steps.length,b=finished?null:steps[actionIndex],h=heading(finished?'Your plan is complete':b[0],selected.title+' · '+describeGoal(p));
  if(b){
   const card=el('article','','tw-choice'),[title,note,url]=b;card.append(el('p',note));
   if(!feasible(selected,p))card.append(el('p','This idea is above your current budget or weekly time. Validate it for free before spending.','tw-note'));
   if(url){const a=el('a',url.startsWith('/')?'Open AI Models':'Open '+new URL(url).hostname,'tw-textlink');a.href=url;if(!url.startsWith('/')){a.target='_blank';a.rel='noopener noreferrer';}card.append(a);}
   screen.append(card);
   if(p.mode!=='manual'&&actionIndex===4){
    const prompt=el('details','','tw-extra tw-plan-library'),pre=el('pre',promptFor(selected,p),'tw-prompt'),copy=btn('Copy starter prompt'),status=el('p',copied?'Copied.':'','tw-status');status.setAttribute('role','status');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(pre.textContent);copied=true;status.textContent='Copied.';}catch{status.textContent='Select and copy the prompt.';}};
    prompt.append(el('summary','Open the copyable AI prompt'),pre,copy,status);screen.append(prompt);
   }
  }
  const bar=actions();
  if(b){const next=btn(done.has(actionIndex)?'Next action':'Mark done and continue','tw-button tw-primary');next.onclick=async()=>{if(writing)return;done.add(actionIndex);actionIndex++;changed=true;action();};bar.append(next);}
  if(actionIndex){const prev=btn('Previous action');prev.onclick=()=>{actionIndex--;action();};bar.append(prev);}
  const back=btn('Back to My business');back.onclick=()=>overview();bar.append(back);const status=saveStatus();if(changed&&saveBusiness){const save=btn('Save progress');save.onclick=()=>persist(status,()=>action(),[save,...bar.querySelectorAll('button')]);bar.append(save);}addHome(bar);screen.append(bar,status);focus(h);
 }
 if(!loadBusiness){show();return;}
 const start=async()=>{
  heading('Loading My business…');
  try{
   const record=await loadBusiness();
   if(record){if(!apply(record))throw Error('Invalid saved record');saved=record;overview('',false);}
   else show();
  }catch{
   const h=heading('Couldn’t load your business','Try again. Your saved business hasn’t been changed.');
   const retry=btn('Try again','tw-button tw-primary');retry.onclick=()=>void start();screen.append(retry);focus(h);
  }
 };
 void start();
}

