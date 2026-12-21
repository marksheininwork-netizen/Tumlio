import assert from "node:assert/strict";import {test} from "node:test";import {makeBridge} from "./bridge.mjs";
test("strict source, origin, challenge, ready, duplicate and plain text",async()=>{
 const outgoing=[],prompts=[];const peer={postMessage:(body,origin)=>outgoing.push({body,origin})};
 const b=makeBridge({provider:"local",peer,generate:async p=>{prompts.push(p);return "result"}});
 const channel="channel-1234567890",id="request-1234567890",origin="https://tumlio.wholewren.com";
 const msg=(type,rest={},source=peer,o=origin)=>b.receive({origin:o,source,data:{type:"tumlio-ai:"+type,channel,provider:"local",...rest}});
 await msg("init",{},{});await msg("init",{},peer,"https://not-tumlio.com");assert.equal(outgoing.length,0);
 await msg("init");assert.equal(outgoing[0].body.type,"tumlio-ai:ready");assert.equal(outgoing[1].body.ready,false);assert.equal(outgoing[0].origin,origin);
 b.setState(true,"ready");await msg("prompt",{channel:"other-channel-333",id,prompt:"no"});assert.equal(prompts.length,0);
 await msg("prompt",{id,prompt:"  fixture  ",history:["do not send"],token:"do not send"});await msg("prompt",{id,prompt:"duplicate"});
 assert.deepEqual(prompts,["fixture"]);assert.deepEqual(outgoing.at(-1).body,{type:"tumlio-ai:reply",channel,provider:"local",id,answer:"result"});
});
