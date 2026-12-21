const A="https://www.googleapis.com/auth/";
export const GOOGLE_WORKSPACE_SCOPES=Object.freeze(["drive","gmail.readonly","gmail.drafts.create","calendar.readonly","calendar.events"].map(s=>A+s));
export function approvedScopeSet(env){
 if(env.GWS_UNIFIED_REVIEWED!=="yes")throw Error("Unified Google Workspace access is not live.");
 return GOOGLE_WORKSPACE_SCOPES;
}
