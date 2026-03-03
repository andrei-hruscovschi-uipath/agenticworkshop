let workshopId = localStorage.getItem('facilitatorWorkshopId') || '';
const FACILITATOR_TOKEN = localStorage.getItem('facilitatorToken') || 'facilitator-local-token';

const wkInfo = document.getElementById('wkInfo');
const invite = document.getElementById('invite');
const stateLine = document.getElementById('stateLine');
const roster = document.getElementById('roster');
const ideas = document.getElementById('ideas');
const jobs = document.getElementById('jobs');

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', 'x-facilitator-token': FACILITATOR_TOKEN, ...(options.headers || {}) };
  const res = await fetch(path, { ...options, headers });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function renderState(state) {
  workshopId = state.id;
  localStorage.setItem('facilitatorWorkshopId', workshopId);
  wkInfo.textContent = `Workshop: ${state.name} (${state.id})`;
  invite.innerHTML = `Participant link: <a href="${location.origin}/participant.html?workshopId=${state.id}&inviteToken=${state.inviteToken}">${location.origin}/participant.html?workshopId=${state.id}&inviteToken=${state.inviteToken}</a>`;
  document.getElementById('phase').value = state.currentPhase;
  document.getElementById('mode').value = state.mode;
  stateLine.textContent = `Phase ${state.currentPhase} • ${state.mode} • lockInputs=${state.lockInputs} • participants=${state.participants.length} • ideas=${state.ideas.length}`;

  roster.innerHTML = state.participants.map((p) => `<div class="idea">${p.email} • ${p.jobTitle} ${p.teamId ? `<span class='badge'>${p.teamId}</span>` : ''}</div>`).join('') || '<p class="small">No participants yet.</p>';

  ideas.innerHTML = state.ideas.map((i) => `
    <div class="idea">
      <div class="row"><strong>${i.taskName}</strong> ${i.starred ? '⭐' : ''} ${i.hidden ? '<span class="badge warning">Hidden</span>' : ''}</div>
      <div>${i.agentAction}</div>
      <div class="small">Process: ${i.processContext} • Caps: ${(i.capabilities || []).join(', ') || 'none'}</div>
      <div class="small">Idea ID: ${i.id} • v${i.version}</div>
      <div class="row" style="margin-top:6px">
        <button class="secondary" onclick="toggleStar('${i.id}', ${i.starred})">${i.starred ? 'Unstar' : 'Star'}</button>
        <button class="secondary" onclick="toggleHide('${i.id}', ${i.hidden})">${i.hidden ? 'Unhide' : 'Hide'}</button>
      </div>
      ${i.generatedPack ? `<details><summary>Generated Prompt Pack</summary><pre>${JSON.stringify(i.generatedPack, null, 2)}</pre></details>` : ''}
    </div>`).join('') || '<p class="small">No ideas yet.</p>';

  jobs.innerHTML = state.generationJobs.map((j) => `<div class="idea"><strong>${j.status}</strong> • ${j.ideaId}<br/><span class='small'>${j.id}</span></div>`).join('') || '<p class="small">No generation jobs yet.</p>';
}

async function toggleStar(ideaId, starred) {
  const state = await api(`/api/workshops/${workshopId}/state`, { method: 'GET' });
  const current = state.ideas.find((i) => i.id === ideaId);
  if (!current) return;
  await api(`/api/workshops/${workshopId}/ideas/${ideaId}`, {
    method: 'PATCH',
    body: JSON.stringify({ version: current.version, starred: !starred })
  });
  refresh();
}

async function toggleHide(ideaId, hidden) {
  const state = await api(`/api/workshops/${workshopId}/state`, { method: 'GET' });
  const current = state.ideas.find((i) => i.id === ideaId);
  if (!current) return;
  await api(`/api/workshops/${workshopId}/ideas/${ideaId}`, {
    method: 'PATCH',
    body: JSON.stringify({ version: current.version, hidden: !hidden })
  });
  refresh();
}

window.toggleStar = toggleStar;
window.toggleHide = toggleHide;

function connectEvents() {
  if (!workshopId) return;
  const es = new EventSource(`/api/workshops/${workshopId}/events`);
  es.addEventListener('workshop.state.changed', (e) => renderState(JSON.parse(e.data)));
  ['participant.joined', 'idea.created', 'idea.updated', 'spec.updated', 'generation.status.changed'].forEach((type) => {
    es.addEventListener(type, () => refresh());
  });
}

async function refresh() {
  if (!workshopId) return;
  const state = await api(`/api/workshops/${workshopId}/state`, { method: 'GET' });
  renderState(state);
}

document.getElementById('createBtn').onclick = async () => {
  const state = await api('/api/workshops', { method: 'POST', body: JSON.stringify({ name: 'Agentic Discovery Workshop' }) });
  renderState(state);
  connectEvents();
};

document.getElementById('refreshBtn').onclick = refresh;

document.getElementById('applyControl').onclick = async () => {
  const payload = {
    currentPhase: Number(document.getElementById('phase').value),
    mode: document.getElementById('mode').value
  };
  const state = await api(`/api/workshops/${workshopId}/controls`, { method: 'POST', body: JSON.stringify(payload) });
  renderState(state);
};

document.getElementById('lockBtn').onclick = async () => {
  const state = await api(`/api/workshops/${workshopId}/state`, { method: 'GET' });
  const updated = await api(`/api/workshops/${workshopId}/controls`, {
    method: 'POST',
    body: JSON.stringify({ lockInputs: !state.lockInputs })
  });
  renderState(updated);
};

document.getElementById('teamsBtn').onclick = async () => {
  const state = await api(`/api/workshops/${workshopId}/controls`, {
    method: 'POST',
    body: JSON.stringify({ phase2Enabled: true, autoAssignTeams: true, teamCount: 4 })
  });
  renderState(state);
};

document.getElementById('genBtn').onclick = async () => {
  await api(`/api/workshops/${workshopId}/generation-jobs`, { method: 'POST', body: JSON.stringify({}) });
  refresh();
};

if (workshopId) {
  refresh().then(connectEvents).catch(() => {
    localStorage.removeItem('facilitatorWorkshopId');
    workshopId = '';
  });
}
