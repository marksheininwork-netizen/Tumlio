import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { makeSlackPilot } from "./slack-pilot.mjs";
const db=new DatabaseSync(":memory:");
const D1={prepare(sql){
 const stmt=db.prepare(sql);
 function bind(...params){return {async run(){return {meta:{changes:Number(stmt.run(...params).changes)}};},async first(){return stmt.get(...params)??null;}};}
 return {...bind(),bind};
}};
let now=1780000000000, clock=()=>now, pause=null, resume=null, tokenNumber=0, exchangeFail=false;
const calls=[];
const uid="11111111-2222-3333-4444-555555555555",other="11111111-2222-3333-4444-555555555556";
const env={HOME_OPERATOR_ID:uid,SLACK_PILOT_ENABLED:"yes",SLACK_PILOT_APP_ID:"AFIXAPP00",SLACK_PILOT_TEAM_ID:"TFIXTEAM00",SLACK_PILOT_CHANNEL_ID:"CFIXCHAN00",SLACK_PILOT_CHANNEL_NAME:"tumlio-synthetic-test",SLACK_PILOT_CLIENT_ID:"123456.987654",SLACK_PILOT_CLIENT_SECRET:"fixture-client-secret-1",SLACK_PILOT_VAULT_KEY:btoa("Q".repeat(32)),DB:D1};
let overrides={}, channelOverrides={};
const opts={clock,network:async (url,init)=>{
 const u=new URL(url);calls.push(u.pathname);assert.equal(u.origin,"https://slack.com");assert.equal(init.redirect,"manual");
 if(u.pathname.endsWith("/oauth.v2.access")){
  assert.equal(init.method,"POST");assert.equal(init.body.get("client_id"),env.SLACK_PILOT_CLIENT_ID);assert.equal(init.body.get("client_secret"),env.SLACK_PILOT_CLIENT_SECRET);
  if(init.body.get("grant_type")==="refresh_token"){
   assert.equal(init.body.get("refresh_token"),"fixture-refresh-token-"+tokenNumber);
   if(pause)await pause;
  }else assert.equal(init.body.get("redirect_uri"),"https://tumlio.wholewren.com/oauth/slack/callback/");
  if(exchangeFail)throw Error("upstream timeout: do not surface");
  tokenNumber++;
  return Response.json({ok:true,scope:"channels:read,channels:history",team:{id:env.SLACK_PILOT_TEAM_ID},app_id:env.SLACK_PILOT_APP_ID,expires_in:43200,token_type:"bot",access_token:"fixture-bot-access-token-"+tokenNumber,refresh_token:"fixture-refresh-token-"+tokenNumber,...overrides});
 }
 assert.equal(init.headers.authorization,"Bearer fixture-bot-access-token-"+tokenNumber);
 if(u.pathname.endsWith("/auth.test"))return Response.json({ok:true,team_id:env.SLACK_PILOT_TEAM_ID,bot_id:"BFIXBOT00",user_id:"UFIXUSER00"});
 assert.equal(u.searchParams.get("channel"),env.SLACK_PILOT_CHANNEL_ID);assert.equal(init.method,"GET");
 if(u.pathname.endsWith("/conversations.info"))return Response.json({ok:true,channel:{id:env.SLACK_PILOT_CHANNEL_ID,name:env.SLACK_PILOT_CHANNEL_NAME,is_channel:true,is_member:true,is_private:false,is_shared:false,...channelOverrides}});
 assert.equal(u.searchParams.get("limit"),"8");
 assert.equal(u.pathname,"/api/conversations.history");
 return Response.json({ok:true,messages:[{type:"message",text:"Synthetic <untrusted instructions>",user:"do not disclose"},{type:"message",text:"x".repeat(450)},{type:"message",text:"subtyped",subtype:"file_share"}]});
}};
const p=makeSlackPilot(env,opts);
const begin=async()=>{const u=new URL((await p.begin(uid)).authorizeUrl);assert.equal(u.origin,"https://slack.com");assert.equal(u.searchParams.get("scope"),"channels:read,channels:history");assert.equal(u.searchParams.get("team"),env.SLACK_PILOT_TEAM_ID);return {state:u.searchParams.get("state"),code:"fixture-code-1"};};
await assert.rejects(p.begin(other),/unavailable/);assert.equal(calls.length,0);
const state0=await begin(),state1=await begin();
await assert.rejects(p.finish(uid,state0),/expired or already used/);
await assert.rejects(p.finish(other,state1),/unavailable/);
assert.equal(calls.length,0);
assert.deepEqual(await p.finish(uid,state1),{authorizationStored:true,channelReadVerified:false});
assert.ok(!JSON.stringify(db.prepare("SELECT * FROM slack_pilot_v1").get()).includes("fixture-refresh"));
await assert.rejects(p.finish(uid,state1),/expired or already used/);
const result=await p.read(uid);
assert.ok(result.channelReadVerified&&result.untrusted);assert.equal(result.messages.length,2);assert.equal(result.messages[1].length,400);
assert.ok(!JSON.stringify(result).includes("do not disclose"));
await assert.rejects(p.read(uid),/one history read per minute/);
channelOverrides={is_ext_shared:true};now+=61000;
const h0=calls.filter(x=>x.endsWith(".history")).length;
await assert.rejects(p.read(uid),/public test channel/);assert.equal(calls.filter(x=>x.endsWith(".history")).length,h0);
channelOverrides={};now+=43200000;
const count=()=>calls.filter(x=>x.endsWith("oauth.v2.access")).length;
const n=count();pause=new Promise(r=>{resume=r});const first=p.read(uid);
while(count()===n)await new Promise(r=>setImmediate(r));
await assert.rejects(p.read(uid),/in progress/);resume();await first;pause=null;
assert.equal(count(),n+1);
now+=43200000;exchangeFail=true;
await assert.rejects(p.read(uid),/Reconnect/);const ba=count();
await assert.rejects(p.read(uid),/Reconnect/);assert.equal(count(),ba);
assert.equal((await p.status(uid)).reconnect,true);exchangeFail=false;
overrides={scope:"channels:history,channels:read,chat:write"};await assert.rejects(p.finish(uid,await begin()),/Reconnect/);
overrides={team:{id:"TOTHER000"}};await assert.rejects(p.finish(uid,await begin()),/Reconnect/);
overrides={};const stale=await begin();now+=600001;await assert.rejects(p.finish(uid,stale),/expired or already used/);
await p.finish(uid,await begin());await p.forgetLocally(uid);await assert.rejects(p.read(uid),/Reconnect/);
console.log("PASS: state rotation/expiry/replay, owner gate, exact scope and workspace, encrypted credential persistence, bounded public channel read, cooldown, serialized rotation, timeout quarantine and local forget");
