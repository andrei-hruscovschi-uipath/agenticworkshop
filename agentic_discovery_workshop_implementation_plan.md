# Agentic Discovery Workshop App — Implementation Plan

## Assumptions and Defaults
- **Workshop runtime target:** 60–120 minutes, 10–150 participants.
- **Default mode per phase:**
  - Informative phases (1, 5): participant input locked by default.
  - Interactive phases (3, 6): participant input unlocked by default.
- **Autosave default:** participant forms autosave every **2 seconds** after a change (debounced) plus explicit Submit action.
- **Team assignment default (if Phase 2 enabled):** auto-assign participants evenly by team count configured by facilitator.
- **Invite model default:** tokenized workshop invite links with expiration at workshop end + 24 hours.
- **Conflict strategy default:** last-write-wins with version number checks and “updated by X at T” indicators.

---

## A) Product Requirements Doc (PRD)

### 1) Users and Roles
- **Facilitator**
  - Creates and configures workshop.
  - Controls phase, mode (Informative vs Interactive), and input lock state.
  - Monitors roster and progress.
  - Curates submissions (star/hide/merge duplicate).
  - Triggers Phase 7 generation automation.
- **Participant (no account required)**
  - Joins via invite link or QR.
  - Enters email + job title.
  - Views current phase content.
  - Submits/refines ideas individually or as team member.
  - Sees lock states and confirmation messages.

### 2) User Stories

#### Facilitator stories
- As a facilitator, I can create a workshop with title, agenda, and phase configuration so I can run the session end-to-end.
- As a facilitator, I can enable/disable optional Phase 2 so I can run the workshop with or without teams.
- As a facilitator, I can generate invite link and QR codes so participants can join quickly.
- As a facilitator, I can view participant roster and presence so I can confirm attendance.
- As a facilitator, I can switch phase and mode in real time so participants always see correct content.
- As a facilitator, I can lock/unlock inputs so I can control timing and avoid late edits.
- As a facilitator, I can monitor live submissions on a wallboard so I can drive discussion.
- As a facilitator, I can trigger UiPath generation in Phase 7 so each idea gets a prompt pack.
- As a facilitator, I can review job status/results and export outputs for follow-up.

#### Participant stories
- As a participant, I can join without creating an account so entry is low-friction.
- As a participant, I can always see current phase guidance so I know what to do now.
- As a participant, I can submit brainstorming ideas in a simple form so I can contribute quickly.
- As a participant, I can refine idea details in structured fields so the result is automation-ready.
- As a participant, I can collaborate with team members on shared idea/spec if teams are enabled.
- As a participant, I can see when editing is locked so I understand why I cannot change content.

### 3) Acceptance Criteria by Phase

#### Phase 0 — Join
- Participant can join using tokenized link/QR and submit email + job title.
- Facilitator roster updates within 2 seconds of join.
- Duplicate email joins in same workshop are prevented or mapped to rejoin session.
- Rejoining participant restores existing identity and team assignment.

#### Phase 1 — Informative (capability taxonomy intro)
- Participant view displays facilitator script + concise summary bullets.
- Taxonomy presented exactly with categories and capabilities:
  - Semantic data operation: Classification, Extraction, Formatting, Matching, Searching, Validation
  - Natural language processing: Communication, Sentiment detection, Summarization, Translation
  - Reasoning: Analysis, Suggestion
- Inputs are locked unless facilitator explicitly unlocks notes/comments area.

#### Phase 2 — Optional Team Split
- Facilitator can toggle phase on/off at workshop setup or runtime (before phase start).
- If enabled, facilitator can auto-assign or manually reassign teams.
- Team QR/link can deep-link to workshop + team context.
- Participant sees assigned team label and members.

#### Phase 3 — Interactive Brainstorm
- Participant/team can create idea with required fields:
  - task name
  - what agent will do
  - process context
  - capability classification (multi-select from taxonomy)
- Submissions appear live on facilitator wallboard within 2 seconds.
- Participant can edit until locked.

#### Phase 4 — Discussion
- Facilitator can filter/group submissions by capability/team/starred.
- Facilitator can star, hide, and merge duplicates (with audit trail).
- Participant views are read-only unless facilitator enables edits.

#### Phase 5 — Informative Agent Building Guidance
- Participant view shows core design framework:
  - role, context, tools, inputs/outputs, escalations, guardrails, success criteria.
- Inputs locked by default.

#### Phase 6 — Interactive Refinement
- Participant/team can complete structured Agent Definition fields:
  - role/persona
  - instructions
  - inputs (fields + sources)
  - outputs (format + destination)
  - tools (including UiPath tool calls/automations)
  - escalations/human-in-the-loop
  - constraints + success criteria
- Autosave persists in near real time.
- Wallboard reflects changes live.

#### Phase 7 — Automation Trigger
- Facilitator can trigger generation job for all eligible ideas or selected subset.
- System sends structured payload per idea/spec to UiPath automation/agent run.
- Job status lifecycle visible: queued → running → succeeded/failed.
- On completion, prompt pack artifacts attach to corresponding idea.

#### Phase 8 — Discussion on Outputs
- Facilitator can open each generated output and compare with source definition.
- Failed jobs show clear reason and retry action.

#### Phase 9 — Showcase
- Facilitator can present final agent artifacts/links.
- Export supports CSV/JSON summary and artifact references.

### 4) Edge Cases
- **Late joiners:** enter current active phase immediately; Phase 0 data capture remains mandatory.
- **Reconnect/drop:** participant session resumes by join token + email hash; unsaved local edits retried.
- **Phase changes mid-edit:** participant gets banner “Phase changed by facilitator”; form moves to read-only if locked; local unsent draft retained.
- **Duplicate submissions:** detector suggests merge based on normalized task name + process + team.
- **Team concurrent edits:** optimistic concurrency with version conflict warning; user can reload and reapply.
- **Facilitator accidental lock:** unlock action available with confirmation log.

### 5) Non-Functional Requirements
- **Performance:**
  - p95 API response < 500 ms for core actions.
  - Live update latency target < 2 seconds.
  - Support 150 concurrent participants/workshop.
- **Reliability:**
  - 99.9% uptime during business hours.
  - Idempotent submission/update endpoints.
  - Background job retries for Phase 7 integration.
- **Privacy & Compliance:**
  - Store minimal PII (email, job title).
  - Encrypt in transit (TLS 1.2+) and at rest.
  - Data retention policy configurable (default 30 days).

---

## B) UX + Screen-by-Screen Flow

### Facilitator Screens
1. **Workshop Builder**
   - Fields: title, date/time, timezone, phase toggles, team settings.
   - Actions: create workshop, generate invite link, generate QR(s), copy share text.
2. **Live Control Panel**
   - Phase timeline (0–9) with current phase highlight.
   - Controls: next/back phase, set mode (Informative/Interactive), global lock/unlock.
   - Presence panel: online/offline participants, team counts.
3. **Live Wallboard**
   - Card grid/table of ideas with real-time updates.
   - Filter chips: capability, team, starred, hidden, completion state.
4. **Idea Detail Drawer**
   - Full idea and spec with metadata (author/team, updated time, version).
   - Actions: star, hide, merge target selection, comments.
5. **Agent Spec Editor (facilitator assist mode)**
   - Editable override form mirroring participant Phase 6 fields.
   - Change attribution log.
6. **Generation Results Dashboard**
   - Batch run controls, status counters, per-idea result panel.
   - Retry failed jobs and download prompt pack artifacts.
7. **Export Screen**
   - Export options: CSV summary, JSON full dataset, ZIP of generated prompt packs.

### Participant Screens
1. **Join Screen (Phase 0 entry)**
   - Inputs: email, job title.
   - Optional passcode input.
2. **Phase Content Screen**
   - Dynamic content region driven by active phase.
   - Top status bar: phase title, mode, lock status.
3. **Brainstorm Form (Phase 3)**
   - Minimal 4-field form + capability multi-select chips.
   - Autosave + explicit Submit/Update button.
4. **Refine Form (Phase 6)**
   - Structured sections for agent definition fields.
   - Team edit indicators (“Alex is editing outputs section”).
5. **Confirmation/Read-only State**
   - Shows submission timestamp, lock notice, next-step guidance.

### Control Mechanism (Phase/Mode/Lock Sync)
- Participant app subscribes to **WorkshopState channel**.
- On state change:
  - `currentPhase` determines active screen.
  - `mode` controls display (content-only vs input enabled).
  - `locks` object controls per-form or global edit rights.
- UI behavior:
  - Soft transition with banner + countdown (optional 5-second grace period).
  - If lock engaged while editing, current text preserved locally and sync stops.

---

## C) Data Model + APIs

### Core Entities
- **Workshop**
  - `id`, `title`, `status`, `currentPhase`, `mode`, `locks`, `phase2Enabled`, `inviteToken`, `inviteExpiresAt`, `settings`, timestamps.
- **Participant**
  - `id`, `workshopId`, `email`, `jobTitle`, `displayName?`, `teamId?`, `sessionStatus`, timestamps.
- **Team**
  - `id`, `workshopId`, `name`, `joinToken?`, `qrCodeUrl?`.
- **Idea**
  - `id`, `workshopId`, `teamId?`, `ownerParticipantId`, `taskName`, `agentAction`, `processContext`, `capabilities[]`, `status`, `starred`, `hidden`, `mergedIntoIdeaId?`, `version`, timestamps.
- **AgentSpec**
  - `id`, `ideaId`, `rolePersona`, `instructions`, `inputs[]`, `outputs[]`, `tools[]`, `escalations`, `constraints`, `successCriteria`, `version`, timestamps.
- **GenerationJob**
  - `id`, `workshopId`, `ideaId`, `orchestratorJobId`, `status`, `requestPayload`, `resultPayload`, `error`, `attemptCount`, timestamps.

### API Endpoints (Representative)

- `POST /api/workshops/{workshopId}/join`
  - Auth: invite token + optional passcode
  - Body: email, jobTitle
  - Returns: participant profile + current workshop state + session token

- `GET /api/workshops/{workshopId}/state`
  - Returns: currentPhase, mode, locks, phase configs, timing, participant context

- `POST /api/workshops/{workshopId}/ideas`
  - Create idea (Phase 3)

- `PATCH /api/workshops/{workshopId}/ideas/{ideaId}`
  - Update idea fields (respect lock/phase rules)

- `PUT /api/workshops/{workshopId}/ideas/{ideaId}/spec`
  - Create/update agent spec (Phase 6)

- `POST /api/workshops/{workshopId}/controls/phase`
  - Facilitator sets phase/mode/locks

- `POST /api/workshops/{workshopId}/controls/lock`
  - Lock/unlock globally or by section

- `POST /api/workshops/{workshopId}/generation-jobs`
  - Starts Phase 7 batch generation for selected idea IDs

- `GET /api/workshops/{workshopId}/generation-jobs`
  - Returns status summary + per-idea results

### JSON Example 1: Idea Submission Payload
```json
{
  "workshopId": "ws_123",
  "participantId": "pt_789",
  "teamId": "team_3",
  "taskName": "Vendor Invoice Triage",
  "agentAction": "Read incoming invoices, classify urgency, and route exceptions",
  "processContext": "Accounts Payable - Invoice Intake",
  "capabilities": [
    "Classification",
    "Extraction",
    "Validation",
    "Suggestion"
  ],
  "clientTimestamp": "2026-03-03T09:30:00Z"
}
```

---

## D) Architecture Options (Recommended + Tradeoffs)

### Option 1: UiPath Apps + Minimal Realtime Backend (**Recommended**)
- **Shape**
  - UiPath Apps for facilitator/participant UI.
  - Lightweight backend (Node/.NET) for workshop state, persistence, realtime hub (WebSocket/SSE), and integration broker.
  - Database (PostgreSQL/SQL Server) + cache/pubsub (Redis) optional.
- **Pros**
  - Strong live workshop experience (instant wallboard updates).
  - Clear separation of orchestration logic from UI.
  - Reliable integration point for Phase 7 jobs and retries.
- **Cons**
  - Slightly higher build complexity than polling-only.

### Option 2: UiPath Apps + Polling-Only
- **Pros**
  - Simpler initial backend.
  - Fewer moving parts.
- **Cons**
  - Laggy live updates (poll every 2–5s).
  - Higher API load at scale.
  - Worse facilitator control feel.

### Option 3: External Web App Embedded/Linked from UiPath Apps
- **Pros**
  - Maximum UX flexibility and component control.
- **Cons**
  - More integration/auth complexity.
  - Less native alignment with UiPath Apps governance.

### Recommendation
Choose **Option 1** for best workshop outcomes: it balances delivery speed with reliable real-time behavior and robust Phase 7 integration/retry handling.

---

## E) Realtime Strategy
- **Primary transport:** WebSockets for bidirectional low-latency updates.
- **Fallback:** Server-Sent Events for downstream updates + HTTP POST for upstream actions.
- **Last fallback:** polling (`GET state`, `GET ideas`) every 3 seconds.

### Events (examples)
- `participant.joined`
- `workshop.phase.changed`
- `workshop.lock.changed`
- `idea.created`
- `idea.updated`
- `spec.updated`
- `generation.status.changed`

### Conflict Handling for Team Edits
- Use optimistic concurrency (`version` integer on Idea and AgentSpec).
- Update requires `If-Match-Version` header or body field.
- On mismatch:
  - API returns `409 CONFLICT` with latest server object.
  - UI shows diff summary and one-click “apply my changes to latest” flow.
- Default merge model: **last-write-wins** after explicit user confirmation on conflict.

---

## F) UiPath Integration Design (Phase 7)

### Trigger Path
1. Facilitator clicks “Generate Prompt Packs”.
2. Backend validates eligible ideas/spec completeness.
3. Backend posts structured payload to UiPath Orchestrator queue/job start (or Agent run API).
4. Job status tracked in `GenerationJob` table.
5. Completion callback or polling fetches output and stores artifact links in Idea.

### Payload Schema (per idea/spec)
- Metadata: workshop ID, idea ID, participant/team context.
- Idea core: task, process, capabilities.
- Agent spec: role/instructions/inputs/outputs/tools/escalations/constraints/success criteria.
- Output contract: expected prompt pack sections + format.

### JSON Example 2: Generation Request + Response
```json
{
  "request": {
    "generationBatchId": "gen_batch_20260303_01",
    "workshopId": "ws_123",
    "ideaId": "idea_456",
    "taxonomyVersion": "v1",
    "idea": {
      "taskName": "Vendor Invoice Triage",
      "agentAction": "Read incoming invoices, classify urgency, and route exceptions",
      "processContext": "Accounts Payable - Invoice Intake",
      "capabilities": ["Classification", "Extraction", "Validation", "Suggestion"]
    },
    "agentSpec": {
      "rolePersona": "AP Intake Copilot",
      "instructions": "Classify invoices, extract key fields, and escalate anomalies.",
      "inputs": [
        {"name": "InvoicePDF", "source": "Shared mailbox attachment"},
        {"name": "VendorMaster", "source": "ERP API"}
      ],
      "outputs": [
        {"name": "RoutingDecision", "format": "JSON", "destination": "AP Queue"}
      ],
      "tools": [
        {"system": "UiPath", "action": "Start_AP_Exception_Workflow"},
        {"system": "ERP", "action": "GetVendorProfile"}
      ],
      "escalations": "Escalate missing PO or confidence < 0.8 to AP Analyst",
      "constraints": "Do not post financial entries",
      "successCriteria": "95% correct routing with <2 min avg handling"
    },
    "expectedOutputs": [
      "system_prompt",
      "developer_prompt",
      "tool_contracts",
      "test_cases",
      "guardrails"
    ]
  },
  "response": {
    "generationJobId": "gj_999",
    "status": "succeeded",
    "artifacts": [
      {
        "type": "prompt_pack_json",
        "url": "https://storage.example.com/ws_123/idea_456/prompt-pack.json"
      },
      {
        "type": "review_markdown",
        "url": "https://storage.example.com/ws_123/idea_456/review.md"
      }
    ],
    "metrics": {
      "durationMs": 18450,
      "tokenEstimate": 6200
    },
    "error": null
  }
}
```

### Status, Retry, Failure Messaging
- Statuses: `queued`, `running`, `succeeded`, `failed`, `retrying`, `cancelled`.
- Retry policy: exponential backoff (e.g., 30s, 2m, 5m), max 3 attempts.
- Failure UX:
  - Surface root cause summary (validation, integration timeout, downstream error).
  - Allow per-idea retry and “skip for now”.

---

## G) Security & Privacy

### Access Control for No-Account Join
- Tokenized invite links with workshop-scoped JWT or opaque token.
- Optional workshop passcode.
- Expiration enforced server-side.
- Rate limit join attempts and add bot protection (basic CAPTCHA optional).

### PII Handling
- Collect only email + job title.
- Hash email for analytics keys; keep raw email only where operationally necessary.
- Encrypt sensitive columns and secure backups.
- Provide facilitator export warning for PII-containing files.

### Data Governance
- Configurable retention and delete-on-request workflow.
- Audit log for facilitator controls (phase changes, lock changes, merge/hide actions).

---

## H) Build Plan

### Milestones (1–2 Week Increments)

#### Sprint 1 (Week 1–2): Foundation + Join + Phase Control
- Setup repo structure, DB schema, auth/token model.
- Implement Workshop/Participant APIs.
- Build facilitator Workshop Builder + basic Live Control panel.
- Build participant Join + Phase Content screen.
- Deliver phase/mode/lock sync via polling (temporary) then WebSocket skeleton.

#### Sprint 2 (Week 3–4): Phase 3/4 Ideation + Wallboard
- Build idea submission APIs/UI and live wallboard.
- Add taxonomy multi-select and filtering/grouping.
- Add star/hide and basic duplicate detection.
- Add autosave and reconnect handling.

#### Sprint 3 (Week 5–6): Phase 6 Spec + Collaboration
- Build AgentSpec model/APIs/UI.
- Add team workflows (optional Phase 2) and manual reassignment.
- Implement optimistic concurrency + conflict UI.

#### Sprint 4 (Week 7–8): Phase 7 UiPath Integration + Export
- Integrate Orchestrator/agent trigger path.
- Implement GenerationJob tracking, retries, and result attachments.
- Build result dashboard and exports.
- End-to-end hardening, observability, and dry-run readiness.

### MVP Scope (Must-Have)
- Phases 0, 1, 3, 5, 6, 7, 8 minimal support.
- Single workshop at a time, up to 50 participants.
- Auto team assignment only (if Phase 2 enabled).
- Live updates for roster + ideas + spec changes.
- Generation trigger with basic success/failure handling.

### Cut First If Needed
1. Merge-duplicates advanced workflow (keep simple suggestions only).
2. Team QR per team (keep single invite link).
3. Advanced export packaging (keep JSON only).
4. Fine-grained section locks (keep global lock).

### Test Plan

#### Unit Tests
- Validation rules for phase permissions and lock enforcement.
- Taxonomy enumeration and capability mapping.
- Generation payload builder correctness.

#### Integration Tests
- Join → submit idea → refine spec → generate results flow.
- Reconnect/resume session and state consistency.
- Conflict update path (`409`) and retry save.

#### Workshop Dry-Run Checklist
- Invite + QR scanning from mobile works.
- Roster updates in real time.
- Phase switch propagation under load (50+ simulated users).
- Lock/unlock behavior blocks edits correctly.
- Phase 7 job trigger and result attachment verified.
- Export files readable and complete.
