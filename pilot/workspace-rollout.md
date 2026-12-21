# Unified Google Workspace connection
One Google consent for Docs, Drive, Slides, Gmail and Calendar, independent of Tumlio sign-in. Use the reviewed Drive scope for Docs and Slides too, Gmail read and draft-only scopes, and Calendar read and event scopes. No blanket access outside Google file permissions. No Gmail send or permanent file deletion in this pilot.

Code exchange requires a fresh, one-time, per-Tumlio-account request and PKCE. The Worker vault stores an encrypted Google refresh token; hosted jobs renew server-side and never pass credentials to a browser or model. The same account can disconnect and revoke Google access. Google expiry, revocation and administrator policies still apply. Routine authorized calls do not need a second Tumlio prompt; honor Google’s approval or denial for protected actions, and do not retry writes automatically.

## Launch gates
- API activation is not a data grant. Google Cloud Tumlio shows Calendar MCP enabled in addition to Docs, Drive, Slides and Gmail MCP.
- Verify Google consent scopes and complete any required Google verification/security assessment before enabling the reviewed bundle. Keep existing sign-in and the narrow pilot unchanged. Production remains disabled. No consent was granted for this bundle.
- Set the dedicated AI OAuth web client's exact redirect URI to https://tumlio.wholewren.com/oauth/google/callback/ . Install its secret and an independent 32-byte vault key only in Worker secret configuration.
- Mount the authenticated, exact-origin POST operations and a same-origin callback page. The callback page must promptly remove the code and state from the URL, use no third-party scripts or referrers, never persist the code, and exchange only after restoring the same Tumlio session; return to one Connect Google card with Disconnect. Google requires routine scopes to be approved in its own consent flow.
- Test five live services against a dedicated fixture mailbox, calendar and files; verify new browser session and scheduled refresh, 400 diagnostics, disconnect, Google-side revoke, isolation, scope denial and any required Google tool confirmations. Never use real mailbox contents in automated tests or submit a security-assessment purchase without approval.

References: https://developers.google.com/identity/protocols/oauth2/web-server ; https://developers.google.com/workspace/guides/configure-mcp-servers ; https://developers.google.com/workspace/drive/api/guides/api-specific-auth ; https://developers.google.com/workspace/guides/mcp-elicitation
