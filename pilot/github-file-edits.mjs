// Opt-in file editing pilot. Explicit browser preview and apply only; no AI/tool dispatch.
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const num=x=>Number.isSafeInteger(x)&&x>0;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const repoName=x=>typeof x==="string"&&/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_.-]{1,100}$/i.test(x);
const branchName=x=>typeof x==="string"&&x.length<=160&&x.split("/").every(s=>/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(s)&&!s.includes("..")&&!s.endsWith(".")&&!s.endsWith(".lock"));
const editablePath=x=>typeof x==="string"&&x.length<=240&&x.split("/").length<=6&&x.split("/").every(s=>/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(s)&&!s.includes(".."))&&/\.(md|txt|html|css|js|mjs|ts|tsx|jsx)$/i.test(x)&&!/(?:^|\/)(?:node_modules|secrets?|credentials?|scripts?|tools?|dist|vendor|deploy|infra|tests?)\//i.test(x)&&!/^(?:makefile|dockerfile|CODEOWNERS)(?:\.|$)/i.test(x.split("/").at(-1));
const bounded=x=>typeof x==="string"&&x.length<=12000&&!x.includes("\0");
const approvalID=x=>typeof x==="string"&&/^[a-z0-9]{24}$/.test(x);
const encodePath=x=>x.split("/").map(encodeURIComponent).join("/");
async function access(github,installationId,repo){
 if(!num(installationId)||!repoName(repo))throw fail(400,"Choose a valid installation and repository.");
 const installations=await github("/user/installations?per_page=100");
 const installation=installations.installations?.find(x=>x.id===installationId&&x.repository_selection==="selected"&&!x.suspended_at&&x.permissions?.contents==="write"&&x.permissions?.metadata==="read"&&Object.entries(x.permissions).every(([k,v])=>(k==="contents"&&v==="write")||(k==="metadata"&&v==="read")));
 if(!installation)throw fail(403,"Grant write access only to the repositories you select.");
 const repos=await github("/user/installations/"+installationId+"/repositories?per_page=100");
 const found=repos.repositories?.find(x=>typeof x.full_name==="string"&&x.full_name.toLowerCase()===repo.toLowerCase());
 if(!found||!num(found.id)||!branchName(found.default_branch)||!repoName(found.full_name))throw fail(403,"This repository is not available on the selected installation.");
 return found;
}
async function anchor(github,r){
 const prefix="/repos/"+r.full_name;
 const ref=await github(prefix+"/git/ref/heads/"+encodePath(r.default_branch));
 if(ref.object?.type!=="commit"||!sha(ref.object.sha))throw fail(502,"Unable to confirm the default branch commit.");
 const commit=await github(prefix+"/git/commits/"+ref.object.sha);
 if(!sha(commit.tree?.sha)||commit.sha!==ref.object.sha)throw fail(502,"Unable to confirm the base commit.");
 return {prefix,base:ref.object.sha,tree:commit.tree.sha};
}
async function regularBlob(github,anchor,path){
 const names=path.split("/");let tree=anchor.tree;
 for(let i=0;i<names.length;i++){
  const r=await github(anchor.prefix+"/git/trees/"+tree);
  if(r.truncated===true||!Array.isArray(r.tree))throw fail(502,"GitHub did not return the full directory.");
  const x=r.tree.find(z=>z.path===names[i]);
  if(!x||!sha(x.sha))throw fail(400,"The file is not present in the reviewed version.");
  if(i===names.length-1){if(x.type!=="blob"||x.mode!=="100644")throw fail(400,"Only ordinary text files can be edited.");return x.sha;}
  if(x.type!=="tree"||x.mode!=="040000")throw fail(400,"The file must be in an ordinary directory.");
  tree=x.sha;
 }
}
export function githubFileEdits({github,approval,makeId,decodeBase64,now=Date.now}){
 return async function run(owner,input){
  if(input?.operation==="preview_edit"){
   const {installationId,repository,path,text}=input;
   if(!editablePath(path)||!bounded(text))throw fail(400,"Choose an existing supported text file and keep the edit under 12,000 characters.");
   const r=await access(github,installationId,repository),b=await anchor(github,r);
   const blob=await regularBlob(github,b,path);
   const file=await github(b.prefix+"/contents/"+encodePath(path)+"?ref="+b.base);
   if(file.type!=="file"||file.encoding!=="base64"||file.sha!==blob||file.path!==path||typeof file.size!=="number"||file.size>48000)throw fail(400,"Only existing small text files can be edited.");
   const before=decodeBase64(file.content);if(!bounded(before)||before===text)throw fail(400,"No supported text change was found.");
   const id=makeId();if(!approvalID(id))throw fail(503,"Unable to prepare an approval.");
   const branch="tumlio/review-"+id;
   if(branch===r.default_branch)throw fail(409,"Could not choose a separate review branch.");
   const expires=now()+300000;
   await approval.save(owner,id,{base:b.base,tree:b.tree,path,text,repo:r.full_name,repoId:r.id,installationId,branch},expires);
   return {id,repository:r.full_name,path,branch,base:b.base,before,after:text,expires};
  }
  if(input?.operation==="apply_edit"){
   if(!approvalID(input.id)||input.confirm!==true)throw fail(400,"Review and confirm the exact edit first.");
   const p=await approval.claim(owner,input.id,now());
   if(!p||!editablePath(p.path)||!bounded(p.text)||!sha(p.base)||!sha(p.tree)||p.branch!=="tumlio/review-"+input.id)throw fail(409,"The approval expired or was already used. Preview again.");
   const r=await access(github,p.installationId,p.repo);
   if(r.id!==p.repoId||p.branch===r.default_branch)throw fail(409,"The selected repository changed. Preview again.");
   const b=await anchor(github,r);
   if(b.base!==p.base||b.tree!==p.tree)throw fail(409,"The default branch changed. Preview the edit against the latest version.");
   const tree=await github(b.prefix+"/git/trees",{base_tree:p.tree,tree:[{path:p.path,mode:"100644",type:"blob",content:p.text}]});
   if(!sha(tree.sha))throw fail(502,"GitHub did not confirm the new file tree.");
   const commit=await github(b.prefix+"/git/commits",{message:"Update "+p.path+" from Tumlio",tree:tree.sha,parents:[p.base]});
   if(!sha(commit.sha))throw fail(502,"GitHub did not confirm the new commit.");
   const ref=await github(b.prefix+"/git/refs",{ref:"refs/heads/"+p.branch,sha:commit.sha});
   if(ref.ref!=="refs/heads/"+p.branch||ref.object?.sha!==commit.sha)throw fail(502,"GitHub did not confirm the review branch.");
   return {repository:r.full_name,branch:p.branch,commit:commit.sha,url:"https://github.com/"+r.full_name+"/commit/"+commit.sha};
  }
  throw fail(400,"Unknown file edit request.");
 };
}
