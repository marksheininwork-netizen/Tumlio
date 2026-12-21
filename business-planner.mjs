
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
  if((p.goal==='income'&&['service','digital','research'].includes(x.key))||(p.goal==='learn'&&['app','education','digital'].includes(x.key))||(p.goal==='audience'&&['social','newsletter','membership'].includes(x.key))){score+=15;reasons.push('fits your main goal');}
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
 ['Write your starting brief','Audience: '+x.aud+'. Offer: '+x.offer+'. Set aside '+p.hours+' hours per week and keep initial spend within $'+p.budget+'. Write one sentence describing the result you want.'],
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
 'Goal: '+p.goal+'. Time: '+p.hours+' hours/week. Maximum budget: $'+p.budget+'.',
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
export function mountPlanner(root,{onComplete,onPlanReady}={}){
 const form=el('form','','tw-form tw-plan-form'),out=el('div','','tw-plan-results'),status=el('p','','tw-status');
 status.setAttribute('role','status');out.setAttribute('aria-label','Your plan and ideas');
 form.append(field('What’s your main goal?','goal','text',[['income','First revenue'],['learn','Learn by building'],['audience','Build an audience'],['portfolio','Build my portfolio']]),field('Hours available each week','hours','number'),field('Maximum starting budget (USD)','budget','number'),field('Preferred audience','audience','text',[['','No preference'],...options(audiences)]),field('Business type you’re interested in','interest','text',[['','Recommend one'],...models.map(m=>[m[0],m[1]])]),field('What are you already good at?','skill','text',[['','I’m starting out'],...options(['build','sell','design','create','write','teach'])]),field('Current work or industry (optional)','work'),field('Interests or passions (optional)','passions'),field('A problem you’d like to solve (optional)','problem'),field('Subscriptions you already have (optional; no keys)','subscriptions'),field('How do you want to build?','mode','text',[['manual','Do it myself, step by step'],['existing','Use an AI subscription I already have'],['tumlio','Use Tumlio with a model I choose']]),field('Which AI do you want to use? (optional)','ai'));
 Object.assign(form.elements.hours,{min:1,max:168,value:5,required:true});Object.assign(form.elements.budget,{min:0,max:1000000,value:0,required:true});
 const go=el('button','Rank my ideas','tw-button tw-primary');go.type='submit';
 form.append(el('small','Use broad details, not your employer’s name, account credentials, or sensitive information. Answers stay on this page; they are not sent to an AI.'),go,status);
 if(onComplete){const skip=btn('Skip to Home');skip.dataset.setupOnly='true';skip.onclick=async()=>{skip.disabled=true;try{await onComplete();}catch{status.textContent='Couldn’t finish setup. Try again.';skip.disabled=false;}};form.append(skip);}
 root.append(form,out);
 form.onsubmit=e=>{
  e.preventDefault();if(!form.reportValidity())return;
  const d=new FormData(form);
  const p=Object.fromEntries([...d].map(([k,v])=>[k,clean(v)]));
  p.hours=Number(p.hours);p.budget=Number(p.budget);
  const ideas=rank(p);out.replaceChildren();
  const summary=el('h2','Your ranked options');summary.tabIndex=-1;out.append(summary,el('p','Your plan won’t spend money, connect accounts, or publish anything automatically. Cost and time estimates are planning guides, not quotes.','tw-note'));
  const picks=el('div','','tw-grid'),sheet=el('section','','tw-choice tw-plan-sheet'),find=el('input'),select=el('select'),choose=btn('Open selected playbook'),userIdea=el('input'),use=btn('Plan my own idea');
  find.type='search';find.maxLength=100;find.placeholder='Search the catalog';find.setAttribute('aria-label','Search 1,000 playbooks');select.setAttribute('aria-label','Pick a playbook');userIdea.placeholder='Name your idea';userIdea.maxLength=120;userIdea.setAttribute('aria-label','Your own business idea');
  const show=x=>{
   sheet.replaceChildren();
   const h=el('h2',x.title);h.tabIndex=-1;sheet.append(h);
   if(!feasible(x,p))sheet.append(el('p','This path needs more than your current time or budget. Use the steps to validate it for free before spending.','tw-note'));
   if(p.ai&&p.mode!=='manual')sheet.append(el('p','Preferred AI: '+p.ai+'. Confirm it’s available before choosing it.','tw-note'));
   if(p.subscriptions&&p.mode==='existing')sheet.append(el('p','Subscriptions to check first: '+p.subscriptions,'tw-note'));
   const details=[p.work&&'Your background: '+p.work,p.passions&&'What interests you: '+p.passions,p.problem&&'Problem to validate first: '+p.problem].filter(Boolean);
   if(details.length)sheet.append(el('p',details.join(' · '),'tw-note'));
   const list=el('ol','','tw-steps');
   for(const [title,body,url] of plan(x,p)){
    const li=el('li'),l=el('label','','tw-check'),c=el('input');c.type='checkbox';l.append(c,el('strong',title));li.append(l,el('p',body));
    if(url){const a=el('a',url.startsWith('/')?'Open AI Models':'Open '+new URL(url).hostname,'tw-textlink');a.href=url;if(!url.startsWith('/')){a.target='_blank';a.rel='noopener noreferrer';}li.append(a);}
    list.append(li);
   }
   sheet.append(list);
   if(p.mode!=='manual'){
    const pre=el('pre',promptFor(x,p),'tw-prompt'),copy=btn('Copy starter prompt'),copyStatus=el('p','','tw-status');copyStatus.setAttribute('role','status');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(pre.textContent);copyStatus.textContent='Copied.';}catch{copyStatus.textContent='Select and copy the prompt above.';}};
    sheet.append(el('h3','A starter prompt you can review'),pre,copy,copyStatus);
   }
   if(onComplete){const home=btn('Finish setup and go to Home','tw-button tw-primary');home.dataset.setupOnly='true';home.onclick=async()=>{home.disabled=true;try{await onComplete();}catch{home.disabled=false;status.textContent='Couldn’t finish setup. Try again.';}};sheet.append(home);}
   if(onPlanReady)onPlanReady(x);
   h.focus();
  };
  const distinct=new Set();
  for(const x of ideas){if(distinct.has(x.key))continue;distinct.add(x.key);
   const card=el('article','','tw-choice'),pick=btn('Choose this path');
   card.append(el('h3',x.title),el('p',x.reasons.join(' · ')||'An alternative path to explore','tw-note'),el('p','Estimated starting budget $'+x.budget+' · '+x.hours+' hrs/week','tw-note'),pick);
   pick.onclick=()=>show(x);picks.append(card);if(distinct.size===3)break;}
  const refresh=()=>{const term=find.value.trim().toLowerCase();
   const xs=ideas.filter(x=>x.title.toLowerCase().includes(term));select.replaceChildren();
   for(const x of xs){const o=el('option',x.title);o.value=x.id;select.append(o);}
   choose.disabled=!xs.length;};
  find.oninput=refresh;choose.onclick=()=>{const x=ideas.find(x=>x.id===select.value);if(x)show(x);};refresh();
  use.onclick=()=>{const v=clean(userIdea.value);if(v)show(custom(v,p.audience||'the people you want to help'));else userIdea.focus();};
  const library=el('details','','tw-extra tw-plan-library');library.append(el('summary','Browse 1,000 playbooks or use your own idea'),el('p','10 business models × 10 audiences × 10 first channels. Each combination includes a matching launch checklist.','tw-note'),find,select,choose,userIdea,use);
  out.append(picks,library,sheet);summary.focus();
 };
}
