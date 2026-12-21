
import {test} from 'node:test';
import {workspacePayload,describeApproval,extractWorkspaceText} from './workspace-tools.mjs';import assert from 'node:assert/strict';
test("only fixed tools and exact IDs are sent to Google",()=>{
 const file="abcdefghijklmnopqrstuvwxyz";
 const p=workspacePayload({kind:"docs",id:"https://docs.google.com/document/d/"+file+"/edit",url:"https://other.invalid",name:"send_message"});
 assert.equal(p.url,"https://docsmcp.googleapis.com/mcp/v1");assert.equal(p.body.params.name,"read_doc");assert.deepEqual(p.body.params.arguments,{documentId:file,commentsIncluded:false});
 assert.throws(()=>workspacePayload({kind:"docs",id:"https://docs.google.com.other.invalid/document/d/"+file}));
 assert.throws(()=>workspacePayload({kind:"send_message",id:file}));
 const s=workspacePayload({kind:"slides",id:file});assert.equal(s.body.params.name,"read_presentation");assert.ok(s.body.params.arguments.fields.length>0);
});
test("Google approval is a once-only pause and replay",()=>{
 const x=describeApproval({resultType:"input_required",requestState:"opaque-unchanged",inputRequests:{approval_choice:{method:"elicitation/create",params:{mode:"form",message:"Review",requestedSchema:{properties:{approval_choice:{title:"Approve",enum:["ALLOW_ONCE","ALLOW_TOOL_ALWAYS","DENY_ONCE"]}}}}}}});
 assert.deepEqual(x.choices,["ALLOW_ONCE","DENY_ONCE"]);const input={kind:"docs",id:"abcdefghijklmnopqrstuvwxyz"};
 assert.throws(()=>workspacePayload(input,{state:x.state,choice:"ALLOW_TOOL_ALWAYS"}));
 const reply=workspacePayload(input,{state:x.state,choice:"ALLOW_ONCE"}).body.params;
 assert.deepEqual(reply.arguments,workspacePayload(input).body.params.arguments);assert.equal(reply.requestState,"opaque-unchanged");assert.equal(reply.inputResponses.approval_choice.content.approval_choice,"ALLOW_ONCE");
});
test("only plain-text preview fields are taken from the Workspace response",()=>{
 const t=extractWorkspaceText("docs",{structuredContent:{content:{title:"Fixture",body:{content:[{paragraph:{elements:[{textRun:{content:"Draft text"}}]}}]},comments:"not included",url:"not included"}}});
 assert.equal(t,"Fixture\nDraft text");assert.equal(extractWorkspaceText("docs",{resultType:"input_required",content:[{text:"not included"}]}),"");
});
test("Gmail draft shape does not include sending, attachments or additional recipients",()=>{
 const p=workspacePayload({kind:"gmailDraft",to:"fictional@example.com",subject:"Draft",body:"Fictional example",cc:["other@example.com"]}).body.params;
 assert.equal(p.name,"create_draft");assert.deepEqual(p.arguments,{to:["fictional@example.com"],subject:"Draft",body:"Fictional example",includeSignature:false});
});
