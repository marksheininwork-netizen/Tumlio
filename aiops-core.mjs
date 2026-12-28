// Public-safe workflow policy; no customer data, prompts, or credentials.
export const POLICY_VERSION='2026-12-aios-v1';
export const WORKFLOWS=Object.freeze({
 client_acquisition:{label:'Client acquisition',steps:['Define an eligible prospect and exclusions.','Check already contacted prospects and opt-outs before drafting.','Use current public business facts; draft a truthful, individual proposal.','Review channel permissions, evidence and response handling; never auto-send.']},
 app_development:{label:'App development',steps:['Identify the existing repository and current baseline.','Define explicit acceptance, failure and cost boundaries.','Reproduce issues and run deterministic tests before AI-assisted fixes.','Review accessibility, data, security, licenses and actual build evidence; preserve rollback.']},
 content_creation:{label:'Content creation',steps:['Define audience, purpose, format and service facts.','Check rights, brand voice and claims; create original material.','Apply repeatable quality rules and actual playback/layout checks.','Record review and publication evidence only if separately authorized; never auto-publish.']},
 business_operations:{label:'Business operations',steps:['Map the current process, accountable owner and decision boundaries.','Choose deterministic steps first; minimize data and permissions.','Test edge cases, reconcile outputs and record unresolved dependencies.','Verify outcome and handoff before marking the checklist complete.']}
});
export const RISK=Object.freeze({read_only:'Read only',draft:'Draft only',reversible:'Reversible internal change',external:'External / irreversible'});
export const GATES=Object.freeze({scope:'Scope • authorized goal, constraints and owner',data:'Data • only minimal permitted access and redaction',quality:'Quality • independent tests, exceptions and review',receipt:'Receipt • actual observed evidence and time',approval:'Approval • explicit authority for the external action'});
export const STATUSES=['draft','running','blocked','awaiting_review','completed','failed','cancelled'];
const transitions={draft:['running','blocked','cancelled'],running:['blocked','awaiting_review','completed','failed','cancelled'],blocked:['running','failed','cancelled'],awaiting_review:['running','blocked','completed','failed','cancelled'],completed:[],failed:[],cancelled:[]};
export const terminal=s=>['completed','failed','cancelled'].includes(s);
export const gates=risk=>['scope','data','quality','receipt',...(risk==='external'?['approval']:[])];
export const permitted=(run,to)=>Boolean(transitions[run.status]?.includes(to)&& (to!=='completed'||gates(run.risk).every(key=>run.checks.some(c=>c.check_key===key&&c.outcome==='pass'))));
export const nextStatuses=run=>(transitions[run.status]||[]).filter(s=>permitted(run,s));
const forbidden=/(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d\s().-]{7,}\d)|(?:bearer\s+|(?:secret|token|password|api[_ -]?key)\s*[:=])|[\u0000-\u001f\u007f])/i;
export function safeText(value,max,required=false){
 const v=String(value??'').trim();
 if((required&&!v)||v.length>max||forbidden.test(v))throw Error('Use a short redacted summary; no contact details, URLs, personal data, secrets or control characters.');
 return v;
}
export function brief(input){
 if(!Object.hasOwn(WORKFLOWS,input.workflow_key)||!Object.hasOwn(RISK,input.risk))throw Error('Choose a valid workflow and risk.');
 const goal=safeText(input.goal,160,true),context=safeText(input.context,100),success=safeText(input.success,80,true),failure=safeText(input.failure,70,true);
 const context_summary=safeText('Context: '+(context||'None')+'; Success: '+success+'; Stop: '+failure,280,true);
 return {workflow_key:input.workflow_key,goal,context_summary,risk:input.risk};
}
export function createLocal(input,now=new Date().toISOString(),id=globalThis.crypto?.randomUUID?.()||'local-'+Date.now()){
 const b=brief(input);return {...b,id,policy_version:POLICY_VERSION,status:'draft',created_at:now,updated_at:now,completed_at:null,checks:[],events:[{event_type:'created',status:'draft',created_at:now,source:'user_attestation'}]};
}
export function recordLocal(run,key,outcome,evidence,now=new Date().toISOString()){
 if(terminal(run.status)||!gates(run.risk).includes(key)||!['pass','fail','blocked'].includes(outcome))throw Error('This check is not permitted.');
 const text=safeText(evidence,240,true);if(outcome==='pass'&&text.length<12)throw Error('A pass needs at least 12 characters of actual evidence.');
 const c={check_key:key,outcome,evidence:text,updated_at:now,source:'user_attestation'};
 return {...run,updated_at:now,checks:[...run.checks.filter(x=>x.check_key!==key),c],events:[...run.events,{event_type:'check',check_key:key,outcome,status:run.status,created_at:now,source:'user_attestation'}]};
}
export function statusLocal(run,to,note='',now=new Date().toISOString()){
 if(!permitted(run,to))throw Error('Status not permitted; complete all required checks first.');
 return {...run,status:to,updated_at:now,completed_at:to==='completed'?now:null,events:[...run.events,{event_type:'status',status:to,note:safeText(note,160),created_at:now,source:'user_attestation'}]};
}
export function validRun(r){
 if(!r||typeof r.id!=='string'||!Object.hasOwn(WORKFLOWS,r.workflow_key)||!Object.hasOwn(RISK,r.risk)||r.policy_version!==POLICY_VERSION||!STATUSES.includes(r.status)||!Array.isArray(r.checks)||typeof r.goal!=='string'||typeof r.created_at!=='string'||typeof r.updated_at!=='string')throw Error('Unexpected hosted response.');
 if(r.checks.some(c=>!gates(r.risk).includes(c.check_key)||!['pass','fail','blocked'].includes(c.outcome)||typeof c.evidence!=='string')||new Set(r.checks.map(c=>c.check_key)).size!==r.checks.length)throw Error('Unexpected hosted checks.');
 if(r.status==='completed'&&!gates(r.risk).every(k=>r.checks.some(c=>c.check_key===k&&c.outcome==='pass')))throw Error('Invalid completion receipt.');
 return r;
}
export function receipt(run,mode){
 validRun(run);return {policy_version:POLICY_VERSION,storage:mode,verification:'User-attested checklist only; not independent execution or publishing proof.',run_id:run.id,workflow_key:run.workflow_key,risk:run.risk,status:run.status,goal:run.goal,context_summary:run.context_summary,created_at:run.created_at,updated_at:run.updated_at,completed_at:run.completed_at??null,checks:run.checks.map(c=>({check_key:c.check_key,outcome:c.outcome,evidence:c.evidence,updated_at:c.updated_at,source:'user_attestation'}))};
}
export function aiBrief(run){
 return ['Help me plan, not execute, this '+WORKFLOWS[run.workflow_key].label.toLowerCase()+' workflow.','Goal: '+run.goal,run.context_summary,'Risk: '+RISK[run.risk],...WORKFLOWS[run.workflow_key].steps,'Prioritize deterministic rules, use only explicitly authorized minimal data, identify unknowns, check constraints and propose test evidence. No paid tools, publishing, external actions, or claims of completion. Suggest reusable rules from repeated feedback.'].join('\n');
}
