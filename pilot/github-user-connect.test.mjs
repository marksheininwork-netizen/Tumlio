import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {githubUserEntry} from "./github-user-connect.mjs";
const schema=readFileSync(new URL("./github-user-connect.sql",import.meta.url),"utf8");
const A="00000000-0000-4000-8000-000000000001",B="00000000-0000-4000-8000-000000000002";
const origin="https://tumlio.wholewren.com", token="fictional-token-opaque-9999999";
const good={id:7,repository_selection:"selected",permissions:{contents:"read",metadata:"read"},account:{login:"fixture"}};
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec(schema);
 const prepare=sql=>({bind:(...v)=>({first:async()=>db.prepare(sql).get(...v),run:async()=>db.prepare(sql).run(...v)})});
 const env={DB:{prepare,batch:xs=>Promise.all(xs.map(x=>x.run()))},GITHUB_CONNECT_ENABLED:"yes",GITHUB_CONNECT_READ_ONLY_CONFIRMED:"yes",GITHUB_CONNECT_CLIENT_ID:"testclient1",GITHUB_CONNECT_CLIENT_SECRET:"test-secret",GITHUB_CONNECT_VAULT_KEY:Buffer.alloc(32,5).toString("base64")};
 let time=1000000,calls=[],onMint;
 const network=async(url,o)=>{
  calls.push([url,o.method]);
  if(url==="https://github.com/login/oauth/access_token"){assert.equal(o.body.get("redirect_uri"),origin+"/oauth/github/callback/");assert.match(o.body.get("code_verifier"),/^[\w-]{43}$/);if(onMint)await onMint();return Response.json({access_token:token,expires_in:28800,token_type:"bearer",refresh_token:"discard-this-token"});}
  assert.equal(o.headers.authorization,"Bearer "+token);
  if(url==="https://api.github.com/user")return Response.json({id:42,login:"fixture"});
  if(url==="https://api.github.com/user/installations?per_page=30")return Response.json({installations:[good,{...good,id:8,repository_selection:"all"},{...good,id:9,permissions:{...good.permissions,pull_requests:"write"}}]});
  if(url==="https://api.github.com/user/installations/7/repositories?per_page=30")return Response.json({total_count:1,repositories:[{id:4,full_name:"fixture/Selected",private:true,description:"do-not-return"}]});
  assert.fail("Unapproved provider route: "+url);
 };
 const call=async(body,who=A,site=origin)=>{const r=await githubUserEntry(new Request(origin+"/api/home-chat/github-connect",{method:"POST",headers:{origin:site,"content-type":"application/json"},body:JSON.stringify(body)}),env,{authenticate:async()=>who,network,now:()=>time});return [r.status,await r.json()];};
 const start=async()=>{const [status,b]=await call({operation:"begin"});assert.equal(status,200);return new URL(b.authorizeUrl).searchParams.get("state")};
 const finish=(state,who=A)=>call({operation:"finish",state,code:"fictional_code"},who);
 return {db,env,calls,call,start,finish,advance:x=>time+=x,onMint:f=>{onMint=f}};
}
test("sign-in and origin gate make no provider requests",async()=>{const f=fixture();assert.equal((await f.call({operation:"begin"},null))[0],403);assert.equal((await f.call({operation:"begin"},A,"https://wrong.example"))[0],403);f.env.GITHUB_CONNECT_READ_ONLY_CONFIRMED="no";assert.equal((await f.call({operation:"begin"}))[0],503);assert.equal(f.calls.length,0);});
test("one-time state, tenant, encrypted grant and minimal permitted repos",async()=>{const f=fixture(),s=await f.start();assert.equal((await f.finish(s,B))[0],409);assert.equal((await f.finish(s))[0],200);assert.equal((await f.finish(s))[0],409);assert.equal((await f.call({operation:"status"},B))[1].connected,false);assert(!JSON.stringify(f.db.prepare("SELECT * FROM github_connect_grant").all()).includes(token));assert.deepEqual((await f.call({operation:"installations"}))[1].installations,[{id:7,owner:"fixture"}]);for(const id of [8,9,999])assert.equal((await f.call({operation:"repositories",installationId:id}))[0],403);assert.deepEqual((await f.call({operation:"repositories",installationId:7}))[1].repositories,[{id:4,name:"fixture/Selected",private:true}]);});
test("expired callback and disconnect during OAuth cannot create a grant",async()=>{const f=fixture(),s=await f.start();f.advance(600001);assert.equal((await f.finish(s))[0],409);assert.equal(f.calls.length,0);const s2=await f.start();f.onMint(async()=>{assert.equal((await f.call({operation:"forget"}))[0],200)});assert.equal((await f.finish(s2))[0],409);assert.equal((await f.call({operation:"status"}))[1].connected,false);});
test("per-user quota does not turn into provider traffic",async()=>{const f=fixture();for(let i=0;i<24;i++)assert.equal((await f.call({operation:"begin"}))[0],200);assert.equal((await f.call({operation:"begin"}))[0],429);assert.equal((await f.call({operation:"begin"},B))[0],200);assert.equal(f.calls.length,0);});
