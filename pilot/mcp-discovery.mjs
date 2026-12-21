
const registry=Object.freeze({
 "https://mcp.ether.fi/mcp":Object.freeze({
  name:"Ether.fi",resource:"https://mcp.ether.fi/mcp",
  protectedMetadata:"https://mcp.ether.fi/.well-known/oauth-protected-resource/mcp",
  issuer:"https://mcp.ether.fi",issuerMetadata:"https://mcp.ether.fi/.well-known/oauth-authorization-server",
  authorize:"https://mcp.ether.fi/oauth2/authorize",token:"https://mcp.ether.fi/oauth2/token",
  scopes:Object.freeze(["transactions:read","cards:read","balances:read"])
 })
});
const protocol="2025-11-25";
const fail=()=>new Error("The provider did not return verifiable MCP sign-in metadata.");
export async function inspectRemoteMcp(endpoint,network=fetch){
 if(typeof endpoint!=="string"||!Object.hasOwn(registry,endpoint))return {status:"unreviewed"};
 const p=registry[endpoint],signal=AbortSignal.timeout(10000);
 const headers={accept:"application/json, text/event-stream","user-agent":"Tumlio Public MCP Discovery"};
 const challenge=await network(p.resource,{method:"POST",headers:{...headers,"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:protocol,capabilities:{},clientInfo:{name:"Tumlio MCP Discovery",version:"0.1.0"}}}),redirect:"manual",signal});
 const auth=challenge.headers.get("www-authenticate")||"";
 await challenge.body?.cancel().catch(()=>{});
 if(challenge.status!==401||!/^Bearer\b/i.test(auth)||auth.length>1800)throw fail();
 const rm=[...auth.matchAll(/\bresource_metadata\s*=\s*"([^"]+)"/gi)];
 if(rm.length!==1||rm[0][1]!==p.protectedMetadata)throw fail();
 const get=async(url)=>{
  const response=await network(url,{method:"GET",headers:{...headers,accept:"application/json"},redirect:"manual",signal});
  if(response.status!==200||!/^application\/json\b/i.test(response.headers.get("content-type")||"")||!response.body)throw fail();
  const rd=response.body.getReader(), d=new TextDecoder();let size=0,txt="";
  try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>20000)throw fail();txt+=d.decode(value,{stream:true});}txt+=d.decode();}
  finally{await rd.cancel().catch(()=>{});}
  return JSON.parse(txt);
 };
 const resource=await get(p.protectedMetadata);
 if(resource.resource!==p.resource||!Array.isArray(resource.authorization_servers)||resource.authorization_servers.length!==1||resource.authorization_servers[0]!==p.issuer)throw fail();
 const issuer=await get(p.issuerMetadata);
 if(issuer.issuer!==p.issuer||issuer.authorization_endpoint!==p.authorize||issuer.token_endpoint!==p.token||issuer.client_id_metadata_document_supported!==true||!Array.isArray(issuer.code_challenge_methods_supported)||!issuer.code_challenge_methods_supported.includes("S256")||!Array.isArray(issuer.response_types_supported)||!issuer.response_types_supported.includes("code")||!Array.isArray(issuer.token_endpoint_auth_methods_supported)||!issuer.token_endpoint_auth_methods_supported.includes("none"))throw fail();
 const scopes=p.scopes.filter(s=>Array.isArray(resource.scopes_supported)&&resource.scopes_supported.includes(s)&&Array.isArray(issuer.scopes_supported)&&issuer.scopes_supported.includes(s));
 if(!scopes.length)throw fail();
 return {status:"needs-consent",provider:p.name,authorization:"OAuth 2.1 / PKCE S256",clientRegistration:"Client ID metadata document",scopes,accountConnected:false};
}
