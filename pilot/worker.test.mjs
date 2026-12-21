import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import worker,{cleanPlan,SCHEMA,BUDGET} from "./worker.mjs";
const sql=new DatabaseSync(":memory:");sql.exec(SCHEMA);sql.exec(BUDGET);
const DB={prepare(q){return {bind(...p){return {first:async()=>sql.prepare(q).get(...p),all:async()=>({results:sql.prepare(q).all(...p)}),run:async()=>({meta:sql.prepare(q).run(...p)})};}};}};
const env={PILOT_TOKEN:"test-only-credential-"+("x".repeat(36)),DB,LIVE_AI:"no"};
let calls=0;
env.AI={run:async(_model,prompt)=>{calls++;assert.ok(JSON.parse(prompt.input).latest);return {output:[{type:"message",content:[{type:"output_text",text:JSON.stringify({title:"Sample bakery",goal:"Publish a draft site only after review",steps:["Prepare preview","Check mobile layout"],question:""})}]}]};}};
const thread=crypto.randomUUID(),id=crypto.randomUUID();
async function call(path,method="GET",body,auth=true){
 const h=auth?{authorization:"Bearer "+env.PILOT_TOKEN}:{};
 if(body)h["content-type"]="application/json";
 const jobs=[];const a=await worker.fetch(new Request("https://pilot.example"+path,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(v){jobs.push(v);}});
 await Promise.all(jobs);return [a.status,await a.json()];
}
assert.equal((await call("/health","GET",undefined,false))[0],401);
assert.equal((await call("/health"))[1].externalActions,false);
assert.equal((await call("/health"))[1].dailyRequestLimit,100);
assert.equal((await call("/turns","POST",{thread,id,message:"Build a bakery site."}))[0],202);
assert.equal((await call("/turns?thread="+thread))[1].turns[0].status,"queued");
assert.equal((await call("/turns","POST",{thread,id,message:"Build a bakery site."}))[0],200);
assert.equal((await call("/turns","POST",{thread,id:crypto.randomUUID(),message:"Stop."}))[0],409);
assert.equal((await call("/turns?thread="+crypto.randomUUID()))[1].turns.length,0);
env.LIVE_AI="yes";assert.equal((await call("/retry","POST",{thread,id}))[0],202);
assert.equal((await call("/turns?thread="+thread))[1].turns[0].output.title,"Sample bakery");
assert.equal((await call("/retry","POST",{thread,id}))[0],200);
assert.equal(calls,1);
assert.equal(cleanPlan("not a plan"),null);
for(let i=0;i<100;i++){const tid=crypto.randomUUID(),iid=crypto.randomUUID();await call("/turns","POST",{thread:tid,id:iid,message:"Another test."}); const row=(await call("/turns?thread="+tid))[1].turns[0];assert.equal(row.status,i===99?"queued":"ready");}
assert.equal(calls,100);
console.log("Passed: auth, persistence, duplicate rejection, thread separation, queued->ready with mock AI, retry idempotency, invalid output and daily cap.");