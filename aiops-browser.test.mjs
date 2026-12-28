// Optional software browser QA. Requires an existing free local Playwright/Chromium installation.
// Loads only local checked-in files; no external account, network, or paid CI.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const core=await readFile(new URL('aiops-core.mjs',import.meta.url),'utf8');
const css=await readFile(new URL('aiops.css',import.meta.url),'utf8');
const ui=await readFile(new URL('aiops-ui.mjs',import.meta.url),'utf8');
const uri=s=>'data:text/javascript,'+encodeURIComponent(s);
const moduleUrl=uri(ui.replace("'./aiops-core.mjs'",JSON.stringify(uri(core))));
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--disable-dev-shm-usage']});
async function fixturePage(hosted=false){
 const p=await browser.newPage({viewport:{width:390,height:844}});
 await p.route('**/*',r=>r.abort());
 const mock=hosted?'const rpc=async()=>{throw new Error("Synthetic unavailable");};':'const rpc=null;';
 await p.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><main></main><script type="module">import {mountAIOps} from '+JSON.stringify(moduleUrl)+';'+mock+'mountAIOps(document.querySelector("main"),{rpc});</script>');
 await p.getByRole('heading',{name:'New workflow brief'}).waitFor({timeout:10000});
 return p;
}
try {
 const p=await fixturePage();
 assert.equal(await p.getByRole('link',{name:'Workflow records and privacy'}).getAttribute('href'),'/privacy/#ai-workflows');
 await p.getByLabel('Workflow',{exact:true}).selectOption('app_development');
 await p.getByLabel('Risk / requested authority',{exact:true}).selectOption('external');
 for(const [name,value] of [['Goal (required)','Prepare synthetic QA'],['Redacted context','Fictional run'],['Success condition (required)','All tests observed'],['Stop condition (required)','Stop on any failure']])await p.getByLabel(name,{exact:true}).fill(value);
 await p.getByRole('button',{name:'Create workflow run'}).click();
 await p.getByRole('heading',{name:'Completion checks'}).waitFor();
 assert.equal(await p.getByRole('heading',{name:/Approval/}).count(),1);
 assert(await p.getByText(/Completion remains locked/).isVisible());
 await p.getByLabel('New status').selectOption('running');await p.getByRole('button',{name:'Save status'}).click();
 for(const k of ['scope','data','quality','receipt','approval']){
  const box=p.locator('.ops-gate').filter({has:p.getByRole('button',{name:'Record '+k+' check'})});
  await box.getByLabel('Outcome').selectOption('pass');await box.getByLabel('Redacted evidence (required)').fill('Synthetic sample observed');
  await box.getByRole('button',{name:'Record '+k+' check'}).click();
 }
 await p.getByLabel('New status').selectOption('completed');await p.getByRole('button',{name:'Save status'}).click();
 assert(await p.getByText(/Checklist completed at/).isVisible());
 assert.equal(await p.getByRole('button',{name:/Record .* check/}).count(),0);
 for(const width of [390,768,1440]){
  await p.setViewportSize({width,height:900});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow '+width);
 }
 await p.getByRole('button',{name:'Clear local preview'}).click();assert(await p.getByText('No runs loaded yet.').isVisible());
 await p.close();
 console.log('PASS guest external gate, five check records, completion, terminal immutability, three widths, clear');
 const policy=await browser.newPage();
 await policy.route('**/*',r=>r.abort());
 await policy.setContent(await readFile(new URL('privacy/index.html',import.meta.url),'utf8'));
 assert(await policy.locator('#ai-workflows').isVisible());
 assert(await policy.getByText(/short check evidence/).isVisible());
 await policy.close();
 console.log('PASS workflow-log disclosure in existing privacy page');
 const q=await fixturePage(true);
 await q.getByRole('button',{name:'Use account run log'}).click();
 await q.getByText(/Hosted request was not confirmed/).waitFor();
 assert(await q.getByText('Account run log',{exact:true}).isVisible());
 assert(await q.getByText('No runs loaded yet.').isVisible());
 assert.equal(await q.getByText('Local-only preview',{exact:true}).count(),0);
 assert.equal(await q.getByRole('button',{name:'Create workflow run'}).isEnabled(),false);
 await q.close();
 console.log('PASS synthetic hosted unavailability, no local fallback');
} finally {await browser.close();}
