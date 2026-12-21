export function githubInstallUrl(raw){
 return typeof raw==='string'&&raw.length<=128&&/^https:\/\/github\.com\/apps\/[a-z0-9]+(?:-[a-z0-9]+)*\/installations\/new$/.test(raw)&&raw.trim()===raw?raw:null;
}
const endpoint='https://tumlio-planner-pilot.marksheininwork.workers.dev/api/home-chat/github-connect';
const node=(tag,t,c)=>{let n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
export function githubEditRequest(accessToken,operation,params={}){return githubRequest(endpoint.replace(/github-connect$/,'github-editor'),accessToken,operation,params);}
export function githubConnectRequest(accessToken,operation,params={}){return githubRequest(endpoint,accessToken,operation,params);}
async function githubRequest(route,accessToken,operation,params){
 if(location.origin!=='https://tumlio.wholewren.com'||typeof accessToken!=='string'||!accessToken)throw Error('Sign in to Tumlio first.');
 const r=await fetch(route,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'},body:JSON.stringify({...params,operation}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error(r.status===401?'Your Tumlio session expired. Sign in and try again.':r.status===404||r.status===503?'GitHub account linking is not available yet.':r.status===429?'Too many requests. Wait a minute and try again.':'GitHub did not confirm that step. Please try again.');
 return r.json();
}

function mountEditUI(root,call,installationId,repository){
 const heading=node('h3','Edit one file'),help=node('p','Tumlio creates a new review branch. It never writes to your default branch.','tw-note');
 const pathLabel=node('label','Existing file path','tw-field'),textLabel=node('label','Replacement text','tw-field');
 const path=node('input'),replacement=node('textarea'),preview=node('button','Preview edit','tw-button');
 path.placeholder='README.md';path.maxLength=240;replacement.maxLength=12000;replacement.rows=7;pathLabel.append(path);textLabel.append(replacement);
 const result=node('div'),status=node('p','','tw-status');status.setAttribute('role','status');preview.type='button';
 const forgetPreview=()=>result.replaceChildren();path.oninput=replacement.oninput=forgetPreview;
 preview.onclick=async()=>{if(preview.disabled)return;preview.disabled=path.disabled=replacement.disabled=true;forgetPreview();status.textContent='Checking the file…';
  try{
   const data=await call('preview_edit',{installationId,repository,path:path.value.trim(),text:replacement.value});
   if(!data?.id||data.repository!==repository||data.path!==path.value.trim()||data.after!==replacement.value)throw Error('Tumlio could not verify the preview.');
   const before=node('pre',data.before,'tw-prompt'),after=node('pre',data.after,'tw-prompt'),target=node('p',data.repository+' · '+data.path+' · '+data.branch,'tw-note');
   const accept=node('button','Create commit on review branch','tw-button tw-primary');accept.type='button';
   result.append(target,node('h4','Before'),before,node('h4','After'),after,accept);
   status.textContent='Review the exact changes. This preview expires in five minutes.';
   accept.onclick=async()=>{if(accept.disabled||preview.disabled)return;accept.disabled=preview.disabled=path.disabled=replacement.disabled=true;status.textContent='Creating the review branch…';
    try{
     const saved=await call('apply_edit',{id:data.id,confirm:true});
     if(saved.repository!==repository||saved.branch!==data.branch||!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/commit\/[a-f0-9]{40}$/.test(saved.url))throw Error('GitHub did not confirm the review branch.');
     const open=node('a','View commit on GitHub','tw-textlink');open.href=saved.url;open.target='_blank';open.rel='noopener noreferrer';
     result.replaceChildren(open);status.textContent='Committed to '+saved.branch+'. The default branch wasn’t changed.';
    }catch(e){result.replaceChildren();status.textContent=e.message+' Preview again before retrying.';}finally{preview.disabled=path.disabled=replacement.disabled=false;}
   };
  }catch(e){status.textContent=e.message;}finally{preview.disabled=path.disabled=replacement.disabled=false;}
 };
 root.append(heading,help,pathLabel,textLabel,preview,status,result);
}

export function mountGithubAccount(root,{getAccessToken,returnToSetup=false,editor=false}){
 const box=node('article','','tw-choice'),status=node('p','Checking GitHub account linking…','tw-status');status.setAttribute('role','status');
 const connect=node('button','Connect GitHub account','tw-button'),view=node('button','Show selected repositories','tw-button'),forget=node('button','Disconnect from Tumlio','tw-button'),rows=node('ul');
 const install=node('a','Choose repositories on GitHub','tw-textlink');install.hidden=true;install.target='_blank';install.rel='noopener noreferrer';
 connect.type=view.type=forget.type='button';connect.hidden=view.hidden=forget.hidden=true;
 box.append(node('h2',editor?'GitHub editor pilot':'GitHub account'),node('p','Connect only the repositories you choose in GitHub. When editing is enabled, Tumlio creates changes on a separate review branch only after you approve the preview.'),status,install,connect,view,forget,rows);root.append(box);
 let permission='read';
 const call=async (op,p)=>(editor?githubEditRequest:githubConnectRequest)(await getAccessToken(),op,p);
 const showStatus=async()=>{try{const r=await call('status');if(!box.isConnected)return;
  const setup=githubInstallUrl(r.installUrl);install.hidden=!setup;if(setup)install.href=setup;else install.removeAttribute('href');
  permission=r.permission==='write'?'write':'read';
  const linked=r.connected===true&&typeof r.login==='string';
  connect.hidden=linked;view.hidden=forget.hidden=!linked;
  if(linked){status.textContent='Authorized as '+r.login+'. Select Show selected repositories to verify access. Beta access expires; reconnect when prompted.';}
  else{rows.replaceChildren();status.textContent='No GitHub account is linked. Choose repositories on GitHub, then connect your account.';}
 }catch(e){if(box.isConnected)status.textContent=e.message;}};
 forget.onclick=async()=>{if(forget.disabled||view.disabled)return;forget.disabled=view.disabled=true;try{
   const r=await call('forget');if(r.connected!==false||r.localOnly!==true)throw Error('Tumlio could not confirm the disconnect.');
   rows.replaceChildren();view.hidden=forget.hidden=true;connect.hidden=false;
   status.textContent='Removed from Tumlio. To revoke the GitHub authorization too, open your GitHub settings.';
   const item=node('li'),link=node('a','Open GitHub settings','tw-textlink');
   link.href='https://github.com/settings/apps/authorizations';link.target='_blank';link.rel='noopener noreferrer';
   item.append(link);rows.append(item);
 }catch(e){status.textContent=e.message;}finally{forget.disabled=view.disabled=false;}};

 connect.onclick=async()=>{if(connect.disabled)return;connect.disabled=true;try{
  const r=await call('begin'),url=new URL(r.authorizeUrl);if(url.origin!=='https://github.com'||url.pathname!=='/login/oauth/authorize'||url.username||url.password||url.hash)throw Error('GitHub did not return a valid authorization link.');
  try{if(editor)sessionStorage.setItem('tumlio.githubEditorReturn','yes');else sessionStorage.removeItem('tumlio.githubEditorReturn');if(returnToSetup)sessionStorage.setItem('tumlio.githubSetupReturn','yes');else sessionStorage.removeItem('tumlio.githubSetupReturn');}catch{if(editor)throw Error('Turn on browser storage to connect the editor.');}
  location.assign(url.href);
 }catch(e){status.textContent=e.message;connect.disabled=false;}};
 view.onclick=async()=>{if(view.disabled||forget.disabled)return;view.disabled=forget.disabled=true;rows.replaceChildren();try{
  const r=await call('installations'),items=Array.isArray(r.installations)?r.installations.slice(0,10):[];
  if(!items.length){status.textContent='No selected read-only repositories were found. Install the Tumlio GitHub App for only the repositories you choose.';return;}
  const sel=node('select'),label=node('label','GitHub account or organization','tw-field');label.append(sel);const holder=node('li');holder.append(label);rows.append(holder);
  for(const i of items){if(!Number.isSafeInteger(i.id)||typeof i.owner!=='string')continue;const o=node('option',i.owner);o.value=String(i.id);sel.append(o);}
  const show=node('button','List repositories','tw-button');show.type='button';holder.append(show);const list=node('ul');holder.append(list);
  show.onclick=async()=>{if(show.disabled||forget.disabled)return;show.disabled=view.disabled=forget.disabled=true;list.replaceChildren();try{
   const rs=await call('repositories',{installationId:Number(sel.value)});const repos=Array.isArray(rs.repositories)?rs.repositories.slice(0,30):[];
   for(const repo of repos)if(typeof repo.name==='string'){
    const row=node('li',repo.name+(repo.private?' · Private':' · Public'));list.append(row);
    if(permission==='write'){const details=node('details','','tw-extra');details.append(node('summary','Edit a file in '+repo.name));const panel=node('div');mountEditUI(panel,call,Number(sel.value),repo.name);details.append(panel);row.append(details);}
   }
   if(!repos.length)list.append(node('li','No authorized repositories returned.'));
   else status.textContent='Access verified for '+repos.length+' selected '+(repos.length===1?'repository.':'repositories.')+(rs.hasMore===true?' This pilot shows the first 30.':'');
  }catch(e){status.textContent=e.message;}finally{show.disabled=view.disabled=forget.disabled=false;}};
 }catch(e){status.textContent=e.message;}finally{view.disabled=forget.disabled=false;}};
 if(location.origin==='https://tumlio.wholewren.com')void showStatus();
 else status.textContent='GitHub account linking is only available on Tumlio’s main site.';
}
