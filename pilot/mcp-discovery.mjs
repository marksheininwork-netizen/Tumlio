// Shared remote MCP discovery. The entered URL selects a pinned policy; it never becomes an arbitrary server-side fetch.
const registry=Object.freeze({
  "https://mcp.notion.com/mcp": {
    "name": "Notion",
    "resource": "https://mcp.notion.com/mcp",
    "protectedMetadata": "https://mcp.notion.com/.well-known/oauth-protected-resource/mcp",
    "issuer": "https://mcp.notion.com",
    "issuerMetadata": "https://mcp.notion.com/.well-known/oauth-authorization-server",
    "authorize": "https://mcp.notion.com/authorize",
    "token": "https://mcp.notion.com/token",
    "registration": "https://mcp.notion.com/register",
    "policy": {
      "limit": "Official OAuth supports client metadata or registration. Its default grant is not restricted to selected pages; no workspace access requested."
    }
  },
  "https://mcp.buffer.com/mcp": {
    "name": "Buffer",
    "resource": "https://mcp.buffer.com/mcp",
    "protectedMetadata": "https://mcp.buffer.com/.well-known/oauth-protected-resource/mcp",
    "issuer": "https://auth.buffer.com",
    "issuerMetadata": "https://auth.buffer.com/.well-known/oauth-authorization-server",
    "authorize": "https://auth.buffer.com/auth",
    "token": "https://auth.buffer.com/token",
    "registration": "https://auth.buffer.com/reg",
    "policy": {
      "preferred": [
        "account:read"
      ],
      "limit": "Official OAuth advertises automatic registration, but Buffer rejected Tumlio’s registration. No account connected."
    }
  },
  "https://mcp.figma.com/mcp": {
    "name": "Figma",
    "resource": "https://mcp.figma.com/mcp",
    "protectedMetadata": "https://mcp.figma.com/.well-known/oauth-protected-resource",
    "issuer": "https://api.figma.com",
    "issuerMetadata": "https://api.figma.com/.well-known/oauth-authorization-server",
    "authorize": "https://www.figma.com/oauth/mcp",
    "token": "https://api.figma.com/v1/oauth/token",
    "registration": "https://api.figma.com/v1/oauth/mcp/register",
    "policy": {
      "limit": "Figma requires an approved app and confidential OAuth credentials; Tumlio is not approved."
    }
  },
  "https://mcp.firecrawl.dev/v2/mcp-oauth": {
    "name": "Firecrawl",
    "resource": "https://mcp.firecrawl.dev/v2/mcp-oauth",
    "protectedMetadata": "https://mcp.firecrawl.dev/.well-known/oauth-protected-resource/v2/mcp-oauth",
    "issuer": "https://www.firecrawl.dev",
    "issuerMetadata": "https://www.firecrawl.dev/.well-known/oauth-authorization-server",
    "authorize": "https://www.firecrawl.dev/api/oauth/authorize",
    "token": "https://www.firecrawl.dev/api/oauth/token",
    "registration": "https://www.firecrawl.dev/api/oauth/register",
    "policy": {
      "limit": "The provider offers firecrawl:global, not public-page-only access. The separate keyless public MCP is available."
    }
  },
  "https://mcp.supabase.com/mcp": {
    "name": "Supabase",
    "resource": "https://mcp.supabase.com/mcp",
    "protectedMetadata": "https://mcp.supabase.com/.well-known/oauth-protected-resource/mcp",
    "issuer": "https://api.supabase.com",
    "issuerMetadata": "https://api.supabase.com/.well-known/oauth-authorization-server",
    "authorize": "https://api.supabase.com/v1/oauth/authorize",
    "token": "https://api.supabase.com/v1/oauth/token",
    "registration": "https://api.supabase.com/platform/oauth/apps/register",
    "policy": {
      "preferred": [
        "projects:read",
        "database:read"
      ],
      "limit": "Use an isolated test project and a project-scoped grant. No production access."
    }
  },
  "https://mcp.ether.fi/mcp": {
    "name": "Ether.fi",
    "resource": "https://mcp.ether.fi/mcp",
    "protectedMetadata": "https://mcp.ether.fi/.well-known/oauth-protected-resource/mcp",
    "issuer": "https://mcp.ether.fi",
    "issuerMetadata": "https://mcp.ether.fi/.well-known/oauth-authorization-server",
    "authorize": "https://mcp.ether.fi/oauth2/authorize",
    "token": "https://mcp.ether.fi/oauth2/token",
    "registration": null,
    "policy": {
      "preferred": [
        "transactions:read",
        "cards:read",
        "balances:read"
      ],
      "limit": "Financial account access was not requested. No sign-in was started."
    }
  }
});
const protocol="2025-11-25";
const fail=stage=>Object.assign(new Error("The provider did not return verifiable MCP sign-in metadata."),{diagnostic:stage});
const validScope=s=>typeof s==="string"&&/^[a-zA-Z][a-zA-Z0-9:._-]{0,63}$/.test(s);
const list=(v,limit=64)=>Array.isArray(v)&&v.length<=limit&&v.every(validScope)?v:[];
export function isReviewedMcpEndpoint(endpoint){return typeof endpoint==="string"&&Object.hasOwn(registry,endpoint);}
export async function inspectRemoteMcp(endpoint,network=fetch){
 if(!isReviewedMcpEndpoint(endpoint))return {status:"unreviewed",accountConnected:false};
 const p=registry[endpoint],signal=AbortSignal.timeout(12000);
 const headers={accept:"application/json, text/event-stream","user-agent":"Tumlio MCP discovery"};
 let challenge;try{challenge=await network(p.resource,{method:"POST",headers:{...headers,"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:protocol,capabilities:{},clientInfo:{name:"Tumlio",version:"0.2.0"}}}),redirect:"manual",signal});}catch{throw fail("challenge-transport");}
 const auth=challenge.headers.get("www-authenticate")||"";
 await challenge.body?.cancel().catch(()=>{});
 if(challenge.status!==401||challenge.redirected||!/^Bearer\b/i.test(auth)||auth.length>1800)throw fail("challenge-status-"+challenge.status);
 const rm=[...auth.matchAll(/\bresource_metadata\s*=\s*"([^"]+)"/gi)];
 if(rm.length!==1||rm[0][1]!==p.protectedMetadata)throw fail("challenge-metadata");
 const get=async(url,stage)=>{
  let response;try{response=await network(url,{method:"GET",headers:{...headers,accept:"application/json"},redirect:"manual",signal});}catch{throw fail(stage+"-transport");}
  if(response.status!==200||response.redirected||!/^application\/json\b/i.test(response.headers.get("content-type")||"")||!response.body)throw fail(stage+"-status-"+response.status);
  const rd=response.body.getReader(), d=new TextDecoder();let size=0,txt="";
  try{for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>20000)throw fail();txt+=d.decode(value,{stream:true});}txt+=d.decode();}
  finally{void rd.cancel().catch(()=>{});}
  return JSON.parse(txt);
 };
 const resource=await get(p.protectedMetadata,"resource");
 if(resource.resource!==p.resource||!Array.isArray(resource.authorization_servers)||resource.authorization_servers.length!==1||resource.authorization_servers[0]!==p.issuer)throw fail("resource-policy");
 const issuer=await get(p.issuerMetadata,"issuer");
 if(issuer.issuer!==p.issuer||issuer.authorization_endpoint!==p.authorize||issuer.token_endpoint!==p.token||(p.registration&&issuer.registration_endpoint!==p.registration)||!list(issuer.code_challenge_methods_supported).includes("S256")||!list(issuer.response_types_supported).includes("code"))throw fail("issuer-policy");
 const resourceScopes=list(resource.scopes_supported);
 const scopes=(p.policy.preferred||resourceScopes).filter(x=>resourceScopes.includes(x)).slice(0,12);
 if(!scopes.length)throw fail("scope-policy");
 const methods=list(issuer.token_endpoint_auth_methods_supported);
 const registration=[];
 if(issuer.client_id_metadata_document_supported===true&&methods.includes("none"))registration.push("published client identity");
 if(p.registration&&issuer.registration_endpoint===p.registration)registration.push("dynamic registration advertised");
 if(!methods.includes("none"))registration.push("confidential OAuth client");
 if(!registration.length)registration.push("manual app setup");
 return {status:"needs-consent",provider:p.name,authorization:"OAuth with PKCE",clientRegistration:registration.join("; "),registration,scopes,accountConnected:false,nextStep:p.policy.limit};
}
