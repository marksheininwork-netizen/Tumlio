export const LINEAR_READONLY_MCP="https://mcp.linear.app/mcp/readonly";
const LAUNCH="https://mcp.linear.app/authorize";
const SITE="https://tumlio.wholewren.com";
const CLIENT=SITE+"/oauth/linear/client.json";
const CALLBACK=SITE+"/oauth/linear/preview/";
export const LINEAR_CLIENT=Object.freeze({client_id:CLIENT,client_name:"Tumlio",client_uri:SITE,redirect_uris:[CALLBACK],grant_types:["authorization_code"],response_types:["code"],token_endpoint_auth_method:"none",scope:"read"});
function randomURLSafe(){
 return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
export async function getLinearLoginPreview(value, contextOrigin){
 if(value!==LINEAR_READONLY_MCP||contextOrigin!==SITE)throw new Error("Linear login preview is only available for the approved read-only URL.");
 const challenge=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(randomURLSafe())));
 const code=btoa(String.fromCharCode(...challenge)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
 const target=new URL(LAUNCH);
 target.search=new URLSearchParams({client_id:CLIENT,redirect_uri:CALLBACK,response_type:"code",scope:"read",code_challenge:code,code_challenge_method:"S256",state:randomURLSafe(),resource:LINEAR_READONLY_MCP}).toString();
 // The verifier is deliberately discarded: this login preview cannot exchange a code.
 return target.href;
}
export function openLinearLoginPreview(value){
 if(value!==LINEAR_READONLY_MCP||location.origin!==SITE)return Promise.reject(new Error("Unsupported Linear login preview."));
 const win=window.open("about:blank","_blank");
 if(!win)return Promise.reject(new Error("Allow pop-ups for Tumlio, then try again."));
 win.opener=null;
 return getLinearLoginPreview(value,location.origin).then(url=>{win.location.replace(url);}).catch(e=>{win.close();throw e;});
}
