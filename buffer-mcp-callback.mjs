const u=new URL(location.href),state=u.searchParams.get("state"),code=u.searchParams.get("code"),issuer=u.searchParams.get("iss"),error=u.searchParams.get("error");
history.replaceState(null,"",location.pathname);
if(state&&/^[A-Za-z0-9_-]{43}$/.test(state)&&(code||error)){
 try{sessionStorage.setItem("tumlio.buffer.mcp.callback.v1",JSON.stringify({state,...(code&&code.length<=2000?{code}:{}),...(issuer&&issuer.length<160?{issuer}:{}),...(error&&error.length<100?{error}:{})}));}catch{}
}
location.replace("/#home");