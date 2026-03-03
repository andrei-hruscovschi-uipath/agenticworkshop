# Agentic Discovery Workshop App

A lightweight implementation of a two-role workshop app for UiPath-centered agentic discovery sessions.

## What is implemented
- Facilitator and Participant views.
- Workshop phases 0-9 with live control of phase, mode, and lock state.
- Join flow without participant account (email + job title + invite token).
- Optional team auto-assignment (Phase 2 control).
- Interactive idea capture (Phase 3) and agent spec refinement (Phase 6).
- Server-side phase/mode/lock enforcement for submissions.
- Live wallboard updates via Server-Sent Events (SSE).
- Phase 7 generation trigger (simulated async lifecycle + generated prompt-pack output).

## Run
```bash
npm start
```
Then open:
- Facilitator: `http://localhost:3000/facilitator.html`
- Participant: `http://localhost:3000/participant.html`

## Facilitator auth (MVP)
Control endpoints require header `x-facilitator-token`.
- Default token: `facilitator-local-token`
- Override with env var: `FACILITATOR_TOKEN=...`

The facilitator frontend sends this header automatically with the default token.

## UiPath Brand/UX Notes
- Uses a clean, high-contrast palette aligned with UiPath-style blue accents.
- Keeps participant experience low-friction for live workshops.
- Distinguishes informative vs interactive phases and lock status visibly.

## API highlights
- `POST /api/workshops` *(facilitator only)*
- `POST /api/workshops/:id/join`
- `GET /api/workshops/:id/state`
- `POST /api/workshops/:id/controls` *(facilitator only)*
- `POST /api/workshops/:id/ideas` *(phase 3 interactive + unlocked only)*
- `PATCH /api/workshops/:id/ideas/:ideaId`
- `PUT /api/workshops/:id/ideas/:ideaId/spec` *(phase 6 interactive + unlocked only)*
- `POST /api/workshops/:id/generation-jobs` *(phase 7 + facilitator only)*
- `GET /api/workshops/:id/generation-jobs`

## Limitations (MVP)
- In-memory storage (data resets on restart).
- UiPath orchestration is mocked/simulated in this implementation.
- No persistent user identity/auth provider.
