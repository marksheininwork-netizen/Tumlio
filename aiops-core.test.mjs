import assert from 'node:assert/strict';
import {POLICY_VERSION,WORKFLOWS,RISK,brief,createLocal,recordLocal,statusLocal,gates,nextStatuses,validRun,receipt,aiBrief} from './aiops-core.mjs';
let count=0;
function test(name,fn){fn();console.log('PASS',name);count++;}
const fixture=(w='client_acquisition',risk='draft')=>({workflow_key:w,risk,goal:'Prepare a test plan',context:'Synthetic example only',success:'Observed sample meets requirements',failure:'Stop on failed authorization'});
const at='2026-12-28T12:00:00Z',later='2026-12-28T13:00:00Z',newRun=(risk='draft',w='client_acquisition')=>createLocal(fixture(w,risk),at,'synthetic');
for(const w of Object.keys(WORKFLOWS))test('workflow '+w,()=>{assert.equal(newRun('draft',w).workflow_key,w);assert.ok(aiBrief(newRun('draft',w)).includes('not execute'));});
for(const risk of Object.keys(RISK))test('risk '+risk,()=>{
 let r=newRun(risk);assert.equal(r.status,'draft');assert.equal(r.policy_version,POLICY_VERSION);
 assert.throws(()=>statusLocal(r,'completed'));r=statusLocal(r,'running');
 assert(!nextStatuses(r).includes('completed'));
 for(const key of gates(risk))r=recordLocal(r,key,'pass','Synthetic evidence verified',later);
 assert(nextStatuses(r).includes('completed'));r=statusLocal(r,'completed','',later);
 assert.equal(r.completed_at,later);assert.equal(receipt(r,'local').verification.includes('User-attested'),true);
 assert.throws(()=>statusLocal(r,'running'));assert.throws(()=>recordLocal(r,'scope','pass','Synthetic evidence verified'));
});
test('external approval is necessary',()=>{let r=statusLocal(newRun('external'),'running');for(const k of gates('external').filter(x=>x!=='approval'))r=recordLocal(r,k,'pass','Synthetic evidence verified');assert.throws(()=>statusLocal(r,'completed'));});
test('failed check replaces prior pass and stops completion',()=>{let r=statusLocal(newRun(),'running');for(const k of gates('draft'))r=recordLocal(r,k,'pass','Synthetic evidence verified');r=recordLocal(r,'quality','fail','Synthetic quality check failed');assert.throws(()=>statusLocal(r,'completed'));assert.equal(r.checks.length,4);});
test('blocked status blocks completion',()=>{let r=statusLocal(newRun(),'blocked');for(const k of gates('draft'))r=recordLocal(r,k,'pass','Synthetic evidence verified');assert.throws(()=>statusLocal(r,'completed'));});
test('rejected brief',()=>{for(const v of ['','test@example.test','https://example.test','password: secret','1 202 555 0199'])assert.throws(()=>brief({...fixture(),goal:v}));});
test('brief length bounds',()=>{assert.throws(()=>brief({...fixture(),goal:'x'.repeat(161)}));assert.throws(()=>brief({...fixture(),success:''}));});
test('invalid evidence',()=>{for(const v of ['','ABC','https://example.test'])assert.throws(()=>recordLocal(newRun(),'scope','pass',v));});
test('unknown check or outcome rejected',()=>{assert.throws(()=>recordLocal(newRun(),'approval','pass','Synthetic evidence verified'));assert.throws(()=>recordLocal(newRun(),'scope','maybe','Synthetic evidence verified'));});
test('invalid hosted response fails closed',()=>{assert.throws(()=>validRun({...newRun(),policy_version:'unexpected'}));assert.throws(()=>validRun({...newRun(),status:'completed'}));});
test('receipt excludes raw session and keys',()=>{let r={...newRun(),access_token:'secret',owner_id:'private'};const s=JSON.stringify(receipt(r,'local'));assert(!s.includes('secret'));assert(!s.includes('owner_id'));});
console.log(count+' passed');
