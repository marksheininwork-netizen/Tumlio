import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeGoogleFile} from '../connectors.mjs';
test('every file type creates only the named file on Google Drive',async()=>{
 for(const [kind,mime] of [['docs','document'],['slides','presentation'],['sheets','spreadsheet']]){
  const r=await makeGoogleFile(kind,' Fixture name ','fake-token',async(url,request)=>{
   assert.equal(url,'https://www.googleapis.com/drive/v3/files?fields=id,name');
   assert.equal(request.headers.authorization,'Bearer fake-token'); assert.equal(request.redirect,'error');
   assert.deepEqual(JSON.parse(request.body),{name:'Fixture name',mimeType:'application/vnd.google-apps.'+mime});
   return Response.json({id:'fixture-id-12345'});
  });
  assert.match(r.url,/^https:\/\/docs\.google\.com\//);
 }
});
test('blocked inputs never reach the provider',async()=>{
 for(const [k,n,t] of [['constructor','fake','key'],['docs','','key'],['docs','fake','']])await assert.rejects(makeGoogleFile(k,n,t,async()=>assert.fail('provider called')));
});
test('missing API, expired consent and unconfirmed creation fail safely',async()=>{
 for(const [code,body,pattern] of [[403,{error:{details:[{reason:'SERVICE_DISABLED'}]}},/needs to be enabled/],[401,{},/expired/],[503,{},/did not confirm/],[200,{id:'https://other.invalid'},/did not confirm/]])await assert.rejects(makeGoogleFile('docs','Test','fake',async()=>Response.json(body,{status:code})),pattern);
});
