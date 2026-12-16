# FineAI Desktop V0.3.0 – Staging internal trial

This package is NOT a Production or public release. It installs alongside v0.2 with a separate application ID and Windows profile (%APPDATA%/FineAI Desktop Staging). It deliberately does not migrate or modify the old settings/chat history. The taskbar pet, offline chat and existing settings are retained; the chat is not a live AI service.

## Use on Windows x64

1. Verify SHA-256 against the accompanying manifest. The internal installer is unsigned. Install only from the private build artifact or verified copy.
2. Close any previous OAuth test harness using TCP port 17653. Open the pet/chat panel.
3. Enter the Vercel Automation Bypass Secret for the **Desktop Staging Preview**, not a Supabase API key or Production token. The operator enters it locally; never post it in chat. It is kept only in main-process memory and is not packaged or persisted.
4. Select optional **Ghi nhớ phiên trên Windows**, click **Đăng nhập**, and complete OAuth in the default browser with a Staging test account. Expected: “Đã kết nối Staging”. The loopback browser tab may be closed after callback.
5. **Kiểm tra phiên** checks Profile and Session, including refresh when needed. The app also checks active sessions approximately once per minute. **Đăng xuất** reports success only on confirmed API revocation; if offline, retry after restoring the network. **Xóa phiên máy** clears local data only and explicitly does not guarantee server revocation.
6. After restarting: if the encrypted session was remembered, re-enter the Preview secret and use **Khôi phục phiên**. Otherwise sign in again. If refresh may have been rotated before an interruption, the old token will not be replayed.

## Isolation and scope

Backend commit b83b68ba79b653cb0fbfe4076f4d783a1fb987ef; tested deployment dpl_4eWJcxd1zwPjjfNCm6KYuh6BdNqq. Supabase project dubixlyarvdwfsubkcid. Exact pinned HTTPS endpoints; loopback PKCE S256, state and nonce; signed role/client/scope checks. Access tokens stay in Electron main memory. Optional refresh persistence uses Windows safeStorage with pending rotation marker. No raw credentials or tokens in renderer, reports, or logs (the Preview secret is supplied through a masked field and passed once to main). No Service Role, Production URL, model API, Zalo, payments, database changes or deployment. This binary does not change when main changes.

G4.1: 19/20 original live test, final case independently confirmed by revocation error and database evidence. G4.2: targeted mocked controller tests, plus private build checks. Actual sign-in from the installed Electron app (not CLI), Windows DPAPI, GUI/taskbar and restart must be verified on the operator's Windows PC before G4.2 acceptance.

## Build on Windows x64

Node.js LTS 22.12+ on the build computer only. Run BUILD-WINDOWS.bat (npm ci, npm test, npm run dist). End users do not need Node.js. Do not publish. Use the locked Electron and electron-builder versions.

## V0.3.1 – G4.3 candidate (source only)

Adds opt-in **Chat AI** beside offline chat; the authenticated main process uses only new
chat-status/chat endpoints on the pinned Staging origin. The new backend is in
fine-ai branch feature/desktop-g43-free-chat. Do not build/distribute this as a live
AI installer until a new isolated protected Preview is provisioned and its exact
hostname is pinned in desktop-session.cjs. The current hostname is the already
verified G4.2 Preview and does not implement the new chat endpoint.

Online transcripts are session-only in memory and isolated by verified account/session;
offline local history is never sent. No stored/synced online history, notes, tasks,
Zalo, MCP, uploads or real reminder actions. Mock responses are always labeled as mock.
When the free provider is unavailable, the app refuses the request; no paid fallback,
automatic replay, or fake answer. Use synthetic test text only.

Focused local tests: npm run test:g43 (8 new cases). Do not rerun the prior G4.2
suite or build installer until the new backend origin has been verified.
