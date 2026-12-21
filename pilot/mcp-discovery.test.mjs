import {inspectRemoteMcp} from "./mcp-discovery.mjs";

const endpoint="https://mcp.ether.fi/mcp", url="https://mcp.ether.fi/.well-known/oauth-protected-resource/mcp", issuer="https://mcp.ether.fi";
const expects=["transactions:read","cards:read","balances:read"];
const json=(o,status=200,h={})=>new Response(JSON.stringify(o),{status,headers:{"content-type":"application/json",...h}});
const fixture=async(t,o)=>{
 if(o.redirect!=="manual"||o.headers.Authorization)throw Error("unsafe request");
 if(t===endpoint)return json({},401,{"www-authenticate":'Bearer resource_metadata="'+url+'"'});
 if(t===url)return json({resource:endpoint,authorization_servers:[issuer],scopes_supported:expects});
 if(t===issuer+"/.well-known/oauth-authorization-server")return json({issuer,authorization_endpoint:issuer+"/oauth2/authorize",token_endpoint:issuer+"/oauth2/token",client_id_metadata_document_supported:true,code_challenge_methods_supported:["S256"],response_types_supported:["code"],token_endpoint_auth_methods_supported:["none"],scopes_supported:expects});
 throw Error("unexpected request");
};
const good=await inspectRemoteMcp(endpoint,fixture);if(good.accountConnected||good.status!=="needs-consent"||good.scopes.length!==3)throw Error("valid preview");
let seen=0;const bad=await inspectRemoteMcp("https://127.0.0.1/mcp",async()=>{seen++;});if(bad.status!=="unreviewed"||seen)throw Error("unknown endpoint called");
for(const kind of ["redirect","foreign metadata","issuer mismatch","missing PKCE","oversize"]){
 let rejected=false;try{await inspectRemoteMcp(endpoint,async(t,o)=>{
 if(t===endpoint&&kind==="redirect")return new Response(null,{status:302,headers:{location:"https://other.invalid"}});
 if(t===endpoint&&kind==="foreign metadata")return json({},401,{"www-authenticate":'Bearer resource_metadata="https://other.invalid/resource"'});
 if(t===url&&kind==="issuer mismatch")return json({resource:endpoint,authorization_servers:["https://other.invalid"],scopes_supported:expects});
 if(t===url&&kind==="oversize")return json({pad:"z".repeat(22000)});
 if(t===issuer+"/.well-known/oauth-authorization-server"&&kind==="missing PKCE"){let j=await (await fixture(t,o)).json();j.code_challenge_methods_supported=["plain"];return json(j);}
 return fixture(t,o);
 });}catch{rejected=true;}if(!rejected)throw Error(kind);
}
console.log("7 discovery safety cases passed.");
