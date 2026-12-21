import assert from 'node:assert/strict';
import {verifyGitHubInstallation} from './github-private-check.mjs';
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const secret=Buffer.from(await crypto.subtle.exportKey('pkcs8',kp.privateKey)).toString('base64');
const e={GITHUB_SANDBOX_VERIFIED_SETUP:'yes',GITHUB_PILOT_PKCS8:secret,GITHUB_PILOT_CLIENT_ID:'FixtureA1'};
const uid='11111111-2222-3333-4444-555555555555',now=Date.now(),token='ghs_fixture_token_0123456789',base={env:e,approvedOperatorId:uid,sessionUserId:uid,now};
const calls=[];
const stub=({extras=false,other=false}={})=>async (address,opts)=>{
 const u=new URL(address);calls.push(u.pathname);assert.equal(u.origin,'https://api.github.com');assert.equal(opts.redirect,'manual');
 if(u.pathname.endsWith('/access_tokens')){
  const j=JSON.parse(opts.body);assert.deepEqual(j,{repositories:['Tumlio-Pilot-Sandbox'],permissions:{contents:'read',metadata:'read'}});
  const [a,b,s]=opts.headers.Authorization.split(' ')[1].split('.');assert.equal(JSON.parse(Buffer.from(a,'base64url')).alg,'RS256');
  assert.equal(JSON.parse(Buffer.from(b,'base64url')).iss,e.GITHUB_PILOT_CLIENT_ID);
  assert.ok(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',kp.publicKey,Buffer.from(s,'base64url'),Buffer.from(a+'.'+b)));
  return Response.json({token,expires_at:new Date(now+3600000).toISOString(),permissions:{contents:'read',metadata:'read',...(extras?{issues:'write'}:{})}},{status:201});
 }
 assert.equal(opts.headers.Authorization,'Bearer '+token);
 if(u.pathname.endsWith('/installation/token')){assert.equal(opts.method,'DELETE');return new Response(null,{status:204});}
 return Response.json({total_count:1,repositories:[{private:true,full_name:other?'example/other':'marksheininwork-netizen/Tumlio-Pilot-Sandbox'}]});
};
assert.equal((await verifyGitHubInstallation({...base,network:stub()})).verified,true);
assert.deepEqual(calls,['/app/installations/195426636/access_tokens','/installation/repositories','/installation/token']);calls.length=0;
await assert.rejects(verifyGitHubInstallation({...base,sessionUserId:'wrong',network:stub()}),/not enabled/);
assert.equal(calls.length,0);
await assert.rejects(verifyGitHubInstallation({...base,network:stub({extras:true})}),/isolation/);
assert.deepEqual(calls,['/app/installations/195426636/access_tokens','/installation/token']);calls.length=0;
await assert.rejects(verifyGitHubInstallation({...base,network:stub({other:true})}),/isolation/);
assert.equal(calls.at(-1),'/installation/token');
console.log('Private GitHub adapter: mocked JWT signing and verification, one repo, extra permissions rejected, cross-account gate, and token revocation passed.');
