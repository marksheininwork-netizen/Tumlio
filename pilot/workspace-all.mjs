// Staged contract. Do not mount write operations until OAuth verification and
// server-validated, one-time confirmation of the displayed arguments are implemented.
import {targetId} from './workspace-tools.mjs';
export const DRIVE_ALL="https://www.googleapis.com/auth/drive";
export const GMAIL_READ="https://www.googleapis.com/auth/gmail.readonly";
export const GMAIL_DRAFT="https://www.googleapis.com/auth/gmail.drafts.create";
export const requestedScopes=(includeGmail=false)=>includeGmail?[DRIVE_ALL,GMAIL_READ,GMAIL_DRAFT]:[DRIVE_ALL];
const DRIVE="https://drivemcp.googleapis.com/mcp/v1",DOCS="https://docsmcp.googleapis.com/mcp/v1",SLIDES="https://slidesmcp.googleapis.com/mcp/v1";
const str=(v,max)=>typeof v==="string"?v.trim().slice(0,max):"";
export function prepareWorkspaceAction(input){
 const kind=input?.kind;
 if(kind==="searchDrive"){
  const term=str(input.query,90);if(!term||/[\r\n\x00]/.test(term))throw Error("Enter part of a file name.");
  const termEscaped=term.replace(/\\/g,"\\\\").replace(/'/g,"\\'");
  return {endpoint:DRIVE,name:"search_files",args:{query:"title contains '"+termEscaped+"' and trashed = false",pageSize:10,excludeContentSnippets:true},approval:"none"};
 }
 if(kind==="newDoc"||kind==="newSlides"){
  const name=str(input.title,120);if(!name||/[\x00\r\n]/.test(name))throw Error("Enter a file name.");
  return {route:"user-file-creation",args:{name,mimeType:kind==="newDoc"?"application/vnd.google-apps.document":"application/vnd.google-apps.presentation"},approval:"confirm-create"};
 }
 const id=targetId(kind==="replaceSlideText"?"slides":kind==="replaceDocText"?"docs":"drive",input?.fileId);
 if(!id)throw Error("Select the exact file first.");
 if(kind==="trash"){const title=str(input.title,120);if(!title)throw Error("Preview the exact file name before moving it to Trash.");
  return {endpoint:DRIVE,name:"trash_file",args:{fileId:id},preview:{title,fileId:id,action:"Move to Trash (recoverable)"},approval:"confirm-exact-file"};
 }
 if(kind==="replaceDocText"||kind==="replaceSlideText"){
  const from=str(input.find,240),to=typeof input.replace==="string"?input.replace.slice(0,1000):null,r=str(input.revisionId,180);
  if(!from||to===null||from===to||!/^[A-Za-z0-9._-]{3,180}$/.test(r))throw Error("Review a replacement against the current file revision.");
  const req={replaceAllText:{containsText:{text:from,matchCase:true},replaceText:to}};
  return kind==="replaceDocText"?{endpoint:DOCS,name:"update_doc",args:{documentId:id,requests:[req],writeControl:{requiredRevisionId:r}},preview:{fileId:id,from,to},approval:"confirm-exact-edit"}:{endpoint:SLIDES,name:"update_presentation",args:{presentationId:id,requests:[req],writeControl:{requiredRevisionId:r}},preview:{fileId:id,from,to},approval:"confirm-exact-edit"};
 }
 throw Error("This action is not supported. Permanent deletion and sharing changes are not exposed.");
}
