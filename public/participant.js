const params = new URLSearchParams(location.search);
let workshopId = params.get('workshopId') || localStorage.getItem('participantWorkshopId') || '';
let inviteToken = params.get('inviteToken') || localStorage.getItem('participantInviteToken') || '';
let participantId = localStorage.getItem('participantId') || '';
let stateCache = null;
let autosaveTimer = null;

const status = document.getElementById('status');
const joinCard = document.getElementById('joinCard');
const phaseCard = document.getElementById('phaseCard');
const ideaCard = document.getElementById('ideaCard');
const specCard = document.getElementById('specCard');
const phaseContent = document.getElementById('phaseContent');
const phaseBanner = document.getElementById('phaseBanner');

if (workshopId) document.getElementById('workshopId').value = workshopId;
if (inviteToken) document.getElementById('inviteToken').value = inviteToken;

const phaseNotes = {
  1: `
  <h4>Agentic capability taxonomy</h4>
  <ul>
    <li><strong>Semantic data operation:</strong> Classification, Extraction, Formatting, Matching, Searching, Validation</li>
    <li><strong>Natural language processing:</strong> Communication, Sentiment detection, Summarization, Translation</li>
    <li><strong>Reasoning:</strong> Analysis, Suggestion</li>
  </ul>
  <p><strong>Facilitator script:</strong> “Think in terms of actions your process needs—extract, validate, summarize, reason—and map each idea to one or more capabilities.”</p>`,
  5: `<p>Build your agent definition using: role, context, tools, inputs/outputs, escalations, guardrails, and success criteria.</p>`
};

async function api(path, options = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function setEditingEnabled(state) {
  const disabled = state.lockInputs || state.mode === 'Informative';
  [...ideaCard.querySelectorAll('input, textarea, button')].forEach((el) => { el.disabled = disabled; });
  [...specCard.querySelectorAll('input, textarea, button')].forEach((el) => { el.disabled = disabled; });
}

function fillIdeaSelector(state) {
  const ideaInput = document.getElementById('ideaId');
  const mine = state.ideas.filter((i) => i.participantId === participantId);
  if (mine.length && !ideaInput.value) ideaInput.value = mine[mine.length - 1].id;
}

function renderPhase(state) {
  stateCache = state;
  status.textContent = `Workshop ${state.id} • Phase ${state.currentPhase} • ${state.mode} • lock=${state.lockInputs}`;
  phaseCard.classList.remove('hidden');
  phaseBanner.textContent = `Current Phase: ${state.currentPhase} (${state.mode})`;

  phaseContent.innerHTML = phaseNotes[state.currentPhase] || '<p>Follow facilitator instructions for this phase.</p>';

  ideaCard.classList.toggle('hidden', state.currentPhase !== 3);
  specCard.classList.toggle('hidden', state.currentPhase !== 6);
  setEditingEnabled(state);
  fillIdeaSelector(state);
}

function connectEvents() {
  const es = new EventSource(`/api/workshops/${workshopId}/events`);
  es.addEventListener('workshop.state.changed', (e) => renderPhase(JSON.parse(e.data)));
  ['idea.created', 'idea.updated', 'spec.updated'].forEach((type) => {
    es.addEventListener(type, () => refresh());
  });
}

async function refresh() {
  if (!workshopId) return;
  const state = await api(`/api/workshops/${workshopId}/state`);
  renderPhase(state);
}

document.getElementById('joinBtn').onclick = async () => {
  workshopId = document.getElementById('workshopId').value.trim();
  inviteToken = document.getElementById('inviteToken').value.trim();
  const email = document.getElementById('email').value.trim();
  const jobTitle = document.getElementById('jobTitle').value.trim();
  const joined = await api(`/api/workshops/${workshopId}/join`, {
    method: 'POST',
    body: JSON.stringify({ inviteToken, email, jobTitle })
  });
  participantId = joined.participant.id;
  localStorage.setItem('participantWorkshopId', workshopId);
  localStorage.setItem('participantInviteToken', inviteToken);
  localStorage.setItem('participantId', participantId);
  joinCard.classList.add('hidden');
  renderPhase(joined.state);
  connectEvents();
};

document.getElementById('submitIdea').onclick = async () => {
  const capabilities = document.getElementById('capabilities').value.split(',').map((s) => s.trim()).filter(Boolean);
  const created = await api(`/api/workshops/${workshopId}/ideas`, {
    method: 'POST',
    body: JSON.stringify({
      participantId,
      taskName: document.getElementById('taskName').value,
      agentAction: document.getElementById('agentAction').value,
      processContext: document.getElementById('processContext').value,
      capabilities
    })
  });
  document.getElementById('ideaId').value = created.id;
  alert('Idea submitted. Your idea is now available for Phase 6 refinement.');
};

async function saveSpec(showToast = false) {
  let inputs = []; let outputs = []; let tools = [];
  try {
    inputs = JSON.parse(document.getElementById('inputs').value || '[]');
    outputs = JSON.parse(document.getElementById('outputs').value || '[]');
    tools = JSON.parse(document.getElementById('tools').value || '[]');
  } catch {
    if (showToast) alert('Inputs/outputs/tools must be valid JSON arrays.');
    return;
  }

  const ideaId = document.getElementById('ideaId').value.trim();
  if (!ideaId) return;
  await api(`/api/workshops/${workshopId}/ideas/${ideaId}/spec`, {
    method: 'PUT',
    body: JSON.stringify({
      rolePersona: document.getElementById('rolePersona').value,
      instructions: document.getElementById('instructions').value,
      inputs,
      outputs,
      tools,
      escalations: document.getElementById('escalations').value,
      constraints: document.getElementById('constraints').value,
      successCriteria: document.getElementById('successCriteria').value
    })
  });
  if (showToast) alert('Agent specification saved.');
}

document.getElementById('saveSpec').onclick = () => saveSpec(true);

['rolePersona', 'instructions', 'inputs', 'outputs', 'tools', 'escalations', 'constraints', 'successCriteria'].forEach((id) => {
  document.getElementById(id).addEventListener('input', () => {
    if (!stateCache || stateCache.currentPhase !== 6 || stateCache.mode !== 'Interactive' || stateCache.lockInputs) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      saveSpec(false).catch(() => {});
    }, 2000);
  });
});

if (workshopId && participantId) {
  joinCard.classList.add('hidden');
  refresh().then(connectEvents).catch(() => {
    joinCard.classList.remove('hidden');
  });
}
