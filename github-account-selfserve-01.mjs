export function githubInstallUrl(raw){
 return typeof raw==='string'&&raw.length<=128&&/^https:\/\/github\.com\/apps\/[a-z0-9]+(?:-[a-z0-9]+)*\/installations\/new$/.test(raw)&&raw.trim()===raw?raw:null;
}
const endpoint='https://tumlio-planner-pilot.marksheininwork.workers.dev/api/home-chat/github-connect';
const node=(tag,t,c)=>{let n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
export async function githubConnectRequest(accessToken,operation,params={}){
 if(location.origin!=='https://tumlio.wholewren.com'||typeof accessToken!=='string'||!accessToken)throw Error('Sign in to Tumlio first.');
 const r=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'},body:JSON.stringify({...params,operation}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error(r.status===401?'Your Tumlio session expired. Sign in and try again.':r.status===404||r.status===503?'GitHub account linking is not available yet.':r.status===429?'Too many requests. Wait a minute and try again.':'GitHub did not confirm that step. Please try again.');
 return r.json();
}
export function mountGithubAccount(root,{getAccessToken,returnToSetup=false}){
 const box=node('article','','tw-choice'),status=node('p','Checking GitHub account linking…','tw-status');status.setAttribute('role','status');
 const connect=node('button','Connect GitHub account','tw-button'),view=node('button','Show selected repositories','tw-button'),forget=node('button','Disconnect from Tumlio','tw-button'),rows=node('ul');
 const install=node('a','Choose repositories on GitHub','tw-textlink');install.hidden=true;install.target='_blank';install.rel='noopener noreferrer';
 connect.type=view.type=forget.type='button';connect.hidden=view.hidden=forget.hidden=true;
 box.append(node('h2','GitHub account'),node('p','Read-only access to repositories you choose in GitHub. Tumlio will not commit code or change repository settings.'),status,install,connect,view,forget,rows);root.append(box);
 const call=async (op,p)=>githubConnectRequest(await getAccessToken(),op,p);
 const showStatus=async()=>{try{const r=await call('status');if(!box.isConnected)return;
  const setup=githubInstallUrl(r.installUrl);install.hidden=!setup;if(setup)install.href=setup;else install.removeAttribute('href');
  const linked=r.connected===true&&typeof r.login==='string';
  connect.hidden=linked;view.hidden=forget.hidden=!linked;
  if(linked){status.textContent='Authorized as '+r.login+'. Select Show selected repositories to verify what Tumlio can read. Beta access expires; reconnect when prompted.';}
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
  try{if(returnToSetup)sessionStorage.setItem('tumlio.githubSetupReturn','yes');else sessionStorage.removeItem('tumlio.githubSetupReturn');}catch{}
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
   for(const repo of repos)if(typeof repo.name==='string')list.append(node('li',repo.name+(repo.private?' · Private':' · Public')));
   if(!repos.length)list.append(node('li','No authorized repositories returned.'));
   else status.textContent='Access verified for '+repos.length+' selected '+(repos.length===1?'repository.':'repositories.')+(rs.hasMore===true?' This pilot shows the first 30.':'');
  }catch(e){status.textContent=e.message;}finally{show.disabled=view.disabled=forget.disabled=false;}};
 }catch(e){status.textContent=e.message;}finally{view.disabled=forget.disabled=false;}};
 if(location.origin==='https://tumlio.wholewren.com')void showStatus();
 else status.textContent='GitHub account linking is only available on Tumlio’s main site.';
}
