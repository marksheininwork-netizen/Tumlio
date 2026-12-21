
const endpoint='https://tumlio-planner-pilot.marksheininwork.workers.dev/api/home-chat/github-connect';
const node=(tag,t,c)=>{let n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
export async function githubConnectRequest(accessToken,operation,params={}){
 if(location.origin!=='https://tumlio.wholewren.com'||typeof accessToken!=='string'||!accessToken)throw Error('Sign in to Tumlio first.');
 const r=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'},body:JSON.stringify({...params,operation}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error(r.status===401?'Your Tumlio session expired. Sign in and try again.':r.status===404||r.status===503?'GitHub account linking is not available yet.':r.status===429?'Too many requests. Wait a minute and try again.':'GitHub did not confirm that step. Please try again.');
 return r.json();
}
export function mountGithubAccount(root,{getAccessToken}){
 const box=node('article','','tw-choice'),status=node('p','Checking GitHub account linking…','tw-status');status.setAttribute('role','status');
 const connect=node('button','Connect GitHub account','tw-button'),view=node('button','Show selected repositories','tw-button'),rows=node('ul');connect.type=view.type='button';connect.hidden=view.hidden=true;
 box.append(node('h2','GitHub account'),node('p','Read-only access to repositories you choose in GitHub. Tumlio will not commit code or change repository settings.'),status,connect,view,rows);root.append(box);
 const call=async (op,p)=>githubConnectRequest(await getAccessToken(),op,p);
 const showStatus=async()=>{try{const r=await call('status');if(!box.isConnected)return;
  if(r.connected===true&&typeof r.login==='string'){status.textContent='Connected to GitHub as '+r.login+'.';view.hidden=false;}
  else{status.textContent='No GitHub account is linked.';connect.hidden=false;}
 }catch(e){if(box.isConnected)status.textContent=e.message;}};
 connect.onclick=async()=>{if(connect.disabled)return;connect.disabled=true;try{
  const r=await call('begin'),url=new URL(r.authorizeUrl);if(url.origin!=='https://github.com'||url.pathname!=='/login/oauth/authorize'||url.username||url.password||url.hash)throw Error('GitHub did not return a valid authorization link.');
  location.assign(url.href);
 }catch(e){status.textContent=e.message;connect.disabled=false;}};
 view.onclick=async()=>{if(view.disabled)return;view.disabled=true;rows.replaceChildren();try{
  const r=await call('installations'),items=Array.isArray(r.installations)?r.installations.slice(0,10):[];
  if(!items.length){status.textContent='No selected read-only repositories were found. Install the Tumlio GitHub App for only the repositories you choose.';return;}
  const sel=node('select'),label=node('label','GitHub account or organization','tw-field');label.append(sel);const holder=node('li');holder.append(label);rows.append(holder);
  for(const i of items){if(!Number.isSafeInteger(i.id)||typeof i.owner!=='string')continue;const o=node('option',i.owner);o.value=String(i.id);sel.append(o);}
  const show=node('button','List repositories','tw-button');show.type='button';holder.append(show);const list=node('ul');holder.append(list);
  show.onclick=async()=>{if(show.disabled)return;show.disabled=true;list.replaceChildren();try{
   const rs=await call('repositories',{installationId:Number(sel.value)});const repos=Array.isArray(rs.repositories)?rs.repositories.slice(0,30):[];
   for(const repo of repos)if(typeof repo.name==='string')list.append(node('li',repo.name+(repo.private?' · Private':' · Public')));
   if(!repos.length)list.append(node('li','No authorized repositories returned.'));
  }catch(e){status.textContent=e.message;}finally{show.disabled=false;}};
 }catch(e){status.textContent=e.message;}finally{view.disabled=false;}};
 if(location.origin==='https://tumlio.wholewren.com')void showStatus();
 else status.textContent='GitHub account linking is only available on Tumlio’s main site.';
}
