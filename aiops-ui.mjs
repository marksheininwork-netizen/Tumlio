import {POLICY_VERSION,WORKFLOWS,RISK,GATES,gates,terminal,nextStatuses,brief,createLocal,recordLocal,statusLocal,validRun,receipt,aiBrief,safeText} from './aiops-core.mjs';
const el=(tag,text='',cls='')=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const button=(label,fn,primary=false)=>{const b=el('button',label,'tw-button'+(primary?' tw-primary':''));b.type='button';b.addEventListener('click',fn);return b;};
function select(options,selected){const s=el('select');for(const [key,label] of Object.entries(options)){const option=el('option',label);option.value=key;option.selected=key===selected;s.append(option);}return s;}
function field(label,input){const l=el('label',label,'ops-field');l.append(input);return l;}
function input(max,placeholder=''){const x=el('input');x.type='text';x.maxLength=max;x.placeholder=placeholder;x.autocomplete='off';return x;}
function exportJson(run,mode){
 const url=URL.createObjectURL(new Blob([JSON.stringify(receipt(run,mode),null,2)],{type:'application/json'}));
 const a=el('a');a.href=url;a.download='tumlio-workflow-receipt.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountAIOps(root,{rpc=null,sessionFailed=false}={}){
 const panel=el('div','','ops');root.append(panel);
 const status=el('p','','ops-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const controls=el('div','','ops-controls'),content=el('div','','ops-content');
 let mode='local',runs=[],active=null,busy=false,hostedReady=false;
 panel.append(el('p','Rule-first workflow planner. Record your own checks and actual evidence. No AI providers, outreach, deployments, payments or publishing are triggered here.','tw-note'),el('p','Never enter customer or personal information, credentials, full prompts, private URLs or raw output. Local previews stay in memory until you leave this page; only download a receipt if appropriate.','ops-notice'),controls,status,content);
 const disclosure=el('a','Workflow records and privacy','tw-textlink');disclosure.href='/privacy/#ai-workflows';disclosure.target='_blank';disclosure.rel='noopener noreferrer';panel.insertBefore(disclosure,controls);
 const hosted=Boolean(rpc&&!sessionFailed);
 async function call(name,args={}){
  if(mode!=='hosted'||!rpc||name!=='aiops_list_runs'&&!hostedReady)throw Error('Hosted logging unavailable; refresh first.');
  return rpc(name,args);
 }
 const message=t=>{status.textContent=t;};
 async function action(fn){
  if(busy||!panel.isConnected)return;
  busy=true;panel.setAttribute('aria-busy','true');[...panel.querySelectorAll('button')].forEach(b=>{b.disabled=true;});
  message('Working…');
  try{await fn();if(panel.isConnected){draw();message('Confirmed.');}}
  catch(e){if(panel.isConnected){if(mode==='hosted'){hostedReady=false;active=null;draw();}message(mode==='hosted'?'Hosted request was not confirmed. No local fallback or automatic retry. Use Refresh hosted runs to check before trying again.':(e?.message||'Could not finish the action.'));}}
  finally{busy=false;panel.removeAttribute('aria-busy');if(panel.isConnected)[...panel.querySelectorAll('button')].forEach(b=>{b.disabled=b.dataset.opsBlocked==='true';});}
 }
 function update(run){
  validRun(run);active=run;runs=[run,...runs.filter(r=>r.id!==run.id)];
 }
 async function refresh(){
  const list=await call('aiops_list_runs');
  if(!Array.isArray(list))throw Error('Unexpected hosted list.');
  runs=list.map(validRun);active=null;hostedReady=true;
 }
 async function changeMode(next){
  if(mode===next)return;
  // Never silently import or migrate local data to a hosted account.
  mode=next;runs=[];active=null;hostedReady=false;draw();
  if(next==='hosted')await action(refresh);
 }
 function draw(){
  controls.replaceChildren();
  controls.append(el('strong',mode==='hosted'?'Account run log':'Local-only preview','ops-mode'));
  if(mode==='local'&&hosted)controls.append(button('Use account run log',()=>{if(runs.length){message('Download your local receipt first or clear the preview before switching.');return;}void changeMode('hosted');}));
  if(mode==='hosted')controls.append(button('Refresh hosted runs',()=>void action(refresh)),button('Leave account run log',()=>void changeMode('local')));
  if(mode==='local')controls.append(button('Clear local preview',()=>{runs=[];active=null;draw();message('Local preview cleared.');}));
  if(!hosted)controls.append(el('small',sessionFailed?'Could not confirm account. Hosted logging disabled.':'Sign in if you want to use account run logs. No data is uploaded in this preview.'));
  else if(mode==='hosted')controls.append(el('small',hostedReady?'Only short redacted summaries and user-attested evidence are submitted to your account. All checks are assertions, not automated proof.':'Refresh hosted runs to verify availability before creating or editing any run.'));
  content.replaceChildren();
  const list=el('div','','ops-list');
  list.append(el('h2',mode==='hosted'?'Your account runs':'Preview runs'));
  if(!runs.length)list.append(el('p','No runs loaded yet.','tw-note'));
  for(const run of runs){
   const b=button(WORKFLOWS[run.workflow_key].label+' • '+run.status+' • '+run.goal,()=>void action(async()=>{active=mode==='hosted'?validRun(await call('aiops_get_run',{p_run_id:run.id})):run;}));
   if(mode==='hosted'&&!hostedReady){b.dataset.opsBlocked='true';b.disabled=true;}if(active?.id===run.id)b.setAttribute('aria-pressed','true');
   list.append(b);
  }
  const create=el('form','','ops-form');
  const workflow=select(Object.fromEntries(Object.entries(WORKFLOWS).map(([k,v])=>[k,v.label])), 'client_acquisition');
  const risk=select(RISK,'draft'),goal=input(160,'What outcome does this run need?'),context=input(100,'Current situation and accountable role'),success=input(80,'Observable success criterion'),failure=input(70,'Condition that stops the run');
  goal.required=success.required=failure.required=true;
  create.append(el('h2','New workflow brief'),field('Workflow',workflow),field('Risk / requested authority',risk),field('Goal (required)',goal),field('Redacted context',context),field('Success condition (required)',success),field('Stop condition (required)',failure),el('small','Selecting a risk does not grant access or approve any action. External / irreversible requires separately documented authority.'));
  const createBtn=el('button','Create workflow run','tw-button tw-primary');createBtn.type='submit';if(mode==='hosted'&&!hostedReady){createBtn.dataset.opsBlocked='true';createBtn.disabled=true;}create.append(createBtn);
  create.addEventListener('submit',e=>{e.preventDefault();if(mode==='hosted'&&!hostedReady){message('Refresh hosted runs before creating a run.');return;}if(!create.reportValidity())return;const input={workflow_key:workflow.value,risk:risk.value,goal:goal.value,context:context.value,success:success.value,failure:failure.value};
   let data;try{data=brief(input);}catch(e){message(e.message);return;}
   void action(async()=>{
    if(mode==='local')update(createLocal(input));
    else update(await call('aiops_create_run',{p_workflow_key:data.workflow_key,p_goal:data.goal,p_context_summary:data.context_summary,p_risk:data.risk}));
   });
  });
  content.append(create,list);
  if(!active)return;
  const run=active,detail=el('div','','ops-detail');
  detail.append(el('h2',WORKFLOWS[run.workflow_key].label),el('p','Status: '+run.status+' • '+RISK[run.risk]+' • '+POLICY_VERSION,'ops-mode'),el('p',run.goal),el('p',run.context_summary),el('p','Created '+run.created_at+' · Updated '+run.updated_at,'tw-note'));
  const steps=el('ol','','ops-steps');for(const step of WORKFLOWS[run.workflow_key].steps)steps.append(el('li',step));
  detail.append(el('h3','Rule-first action plan'),steps,el('p','Plan only. Least privilege: no connector or model calls from this screen. Stop if scope, permissions, budget or evidence are uncertain.','ops-notice'));
  const assist=el('details');assist.append(el('summary','Optional AI-assisted planning brief (copy manually)'),el('pre',aiBrief(run),'ops-brief'));detail.append(assist);
  const qa=el('div','','ops-gates');qa.append(el('h3','Completion checks'),el('p','Each recorded check is your attestation. A pass must be based on an actual observation. Failed or unresolved required gates block completion.'));
  for(const key of gates(run.risk)){
   const current=run.checks.find(c=>c.check_key===key),box=el('div','','ops-gate');
   box.append(el('h4',GATES[key]),el('p',current?'Recorded: '+current.outcome+' · '+current.updated_at:'Not checked','ops-result'));
   if(current)box.append(el('p',current.evidence,'ops-evidence'));
   if(!terminal(run.status)){
    const outcomes=select({pass:'Pass',fail:'Fail',blocked:'Blocked'},current?.outcome||'blocked'),evidence=input(240,'Observed facts or reason for failure');
    evidence.required=true;
    box.append(field('Outcome',outcomes),field('Redacted evidence (required)',evidence),button('Record '+key+' check',()=>{
     let v;try{v=safeText(evidence.value,240,true);if(outcomes.value==='pass'&&v.length<12)throw Error('A pass needs at least 12 characters of actual evidence.');}catch(e){message(e.message);return;}
     void action(async()=>update(mode==='local'?recordLocal(run,key,outcomes.value,v):await call('aiops_record_check',{p_run_id:run.id,p_check_key:key,p_outcome:outcomes.value,p_evidence:v})));
    }));
   }qa.append(box);
  }
  detail.append(qa);
  const states=nextStatuses(run);
  if(states.length){
   const next=select(Object.fromEntries(states.map(s=>[s,s.replaceAll('_',' ')])),states[0]),note=input(160,'Optional redacted note');
   detail.append(el('h3','Record a status change'),field('New status',next),field('Reason',note),button('Save status',()=>{
    let v;try{v=safeText(note.value,160);}catch(e){message(e.message);return;}
    void action(async()=>update(mode==='local'?statusLocal(run,next.value,v):await call('aiops_set_status',{p_run_id:run.id,p_status:next.value,p_note:v})));
   },true));
  }
  if(!terminal(run.status)&&!states.includes('completed'))detail.append(el('p','Completion remains locked until the run is running or awaiting review and every required check passes.','ops-notice'));
  if(run.status==='completed')detail.append(el('p','Checklist completed at '+run.completed_at+'. This receipt does not demonstrate that any external action occurred.','ops-notice'));
  detail.append(button('Download private JSON receipt',()=>{try{exportJson(run,mode);message('Receipt download started. It contains only this redacted workflow record.');}catch{message('Receipt download failed.');}}));
  content.append(detail);
 }
 draw();
}
