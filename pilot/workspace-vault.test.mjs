import assert from 'node:assert/strict';import {test} from 'node:test';import {webcrypto} from 'node:crypto';
import {sealWorkspaceRefresh,openWorkspaceRefresh} from './workspace-vault.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const e={GWS_OAUTH_CLIENT_ID:"fixture",GWS_OAUTH_CLIENT_SECRET:"fixture",GWS_VAULT_KEY:btoa(String.fromCharCode(...new Uint8Array(32).fill(8)))};
const owner="11111111-2222-3333-4444-555555555555",other="11111111-2222-3333-4444-555555555556";
test("refresh token encrypted with per-user binding; copied ciphertext cannot be opened for another user",async()=>{const token="fixture-refresh-token-only";const row=await sealWorkspaceRefresh(owner,token,e);assert.ok(!JSON.stringify(row).includes(token));assert.equal(await openWorkspaceRefresh(owner,row,e),token);await assert.rejects(openWorkspaceRefresh(other,row,e));});
test("distinct encryptions use distinct nonces; no vault without configuration",async()=>{const a=await sealWorkspaceRefresh(owner,"fixture-refresh-token-only",e),b=await sealWorkspaceRefresh(owner,"fixture-refresh-token-only",e);assert.notEqual(a.iv,b.iv);await assert.rejects(sealWorkspaceRefresh(owner,"fixture-refresh-token-only",{...e,GWS_VAULT_KEY:null}));});
