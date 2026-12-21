# FORGE

FORGE is a rebranded, multi-client distribution built on the OpenHands open-source agent platform.

## Source layout

The upstream projects are tracked as Git submodules so their complete source history and license notices remain intact:

- `upstream/agent-canvas` — Agent Canvas web application and local orchestration.
- `upstream/software-agent-sdk` — canonical SDK, Agent Server, tools, workspaces, REST and WebSocket APIs.
- `upstream/automation` — schedules, event/webhook triggers, run history and dispatch.
- `apps/mobile-upstream` — Expo / React Native phone and tablet client.

The mobile upstream is an early MVP, not feature-parity with Agent Canvas. FORGE mobile work must be implemented and tested against the shared Agent Server API; do not imply that desktop-only capabilities already work on mobile.

## Clone the full source

```bash
git clone --recurse-submodules https://github.com/nxwalker8/FORGE.git
cd FORGE
git submodule update --init --recursive
```

## Upstream licenses

The source repositories declare MIT licensing. Keep each upstream LICENSE and copyright/attribution notices in place. Review all dependency and asset licenses before distributing builds.

## Product requirements

- Web application and Android/iOS clients.
- Google sign-in required for FORGE accounts.
- Preserve upstream agent, backend, automation and model-provider functionality.
- Keep model-provider credentials separate from Google account authentication.
- Free access at launch; enforce transparent fair-use/resource safeguards to prevent abuse and runaway compute.
- Do not expose secrets or provider credentials in browser/mobile bundles.

## Deployment architecture

Agent Canvas is a Node.js 24+ application. The Software Agent SDK / Agent Server and Automation service are Python services with separate runtime and database requirements. A Vercel frontend deployment alone is not a complete FORGE deployment: agent execution and automation need suitable persistent backend compute, networking, secrets, and database infrastructure.

## Engineering gate

A release is not production-ready until:
1. Source submodules are initialized and pinned.
2. Environment variables and Google OAuth redirect URIs are configured.
3. Backend database migrations and indexes are reviewed.
4. Web and mobile type checks, lint, unit, integration and end-to-end tests pass.
5. Agent execution, streaming, workspace isolation, file operations, automation, authentication and reconnect behavior are verified.
6. A production deployment is smoke-tested with real sign-in and a real agent-server connection.

## Upstream references

- https://github.com/OpenHands/OpenHands
- https://github.com/OpenHands/software-agent-sdk
- https://github.com/OpenHands/automation
- https://github.com/OpenHands/openhands-mobile
