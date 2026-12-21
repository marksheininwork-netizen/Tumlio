const p=new URLSearchParams(location.search);history.replaceState(null,"",location.pathname);
const code=p.get("code"),state=p.get("state"),iss=p.get("iss");
const allowed=typeof code==="string"&&code.length<=4096&&/^[A-Za-z0-9._~+/-]+={0,2}$/.test(code)&&typeof state==="string"&&/^[A-Za-z0-9_-]{43}$/.test(state)&&iss==="https://mcp.linear.app";
try{sessionStorage.setItem('tumlio.linear.metadata.callback.v1',JSON.stringify(allowed?{code,state,iss}:{cancelled:true}));}catch{}
location.replace('/#home');