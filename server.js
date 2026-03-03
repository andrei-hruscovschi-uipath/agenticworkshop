const http = require('http');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const PORT = process.env.PORT || 3000;

const taxonomy = {
  semanticDataOperation: ['Classification', 'Extraction', 'Formatting', 'Matching', 'Searching', 'Validation'],
  naturalLanguageProcessing: ['Communication', 'Sentiment detection', 'Summarization', 'Translation'],
  reasoning: ['Analysis', 'Suggestion']
};

const taxonomyValues = new Set(Object.values(taxonomy).flat());
const PHASES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const facilitatorToken = process.env.FACILITATOR_TOKEN || 'facilitator-local-token';

const store = {
  workshops: new Map(),
  sseClients: new Map()
};

function modeForPhase(phase) {
  if ([3, 6].includes(phase)) return 'Interactive';
  return 'Informative';
}

function lockForPhase(phase) {
  return ![3, 6].includes(phase);
}

function createWorkshop(name = 'Agentic Discovery Workshop') {
  const id = randomUUID();
  const inviteToken = randomUUID().slice(0, 8);
  const workshop = {
    id,
    name,
    inviteToken,
    createdAt: new Date().toISOString(),
    phase2Enabled: true,
    currentPhase: 0,
    mode: modeForPhase(0),
    lockInputs: lockForPhase(0),
    participants: [],
    teams: [],
    ideas: [],
    generationJobs: []
  };
  store.workshops.set(id, workshop);
  return workshop;
}

const defaultWorkshop = createWorkshop();

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function broadcast(workshopId, type, payload) {
  const clients = store.sseClients.get(workshopId) || [];
  const event = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  clients.forEach((res) => res.write(event));
}

function getState(workshop) {
  return {
    id: workshop.id,
    name: workshop.name,
    inviteToken: workshop.inviteToken,
    currentPhase: workshop.currentPhase,
    mode: workshop.mode,
    lockInputs: workshop.lockInputs,
    phase2Enabled: workshop.phase2Enabled,
    taxonomy,
    participants: workshop.participants,
    teams: workshop.teams,
    ideas: workshop.ideas,
    generationJobs: workshop.generationJobs
  };
}

function handleStatic(req, res) {
  const requestPath = req.url === '/' ? '/index.html' : req.url;
  const filePath = path.join(__dirname, 'public', requestPath.split('?')[0]);
  if (!filePath.startsWith(path.join(__dirname, 'public'))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    const types = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json'
    };
    res.writeHead(200, { 'Content-Type': types[ext] || 'text/plain' });
    res.end(data);
  });
}

function autoAssignTeams(workshop, teamCount = 4) {
  workshop.teams = Array.from({ length: teamCount }, (_, i) => ({ id: `team-${i + 1}`, name: `Team ${i + 1}` }));
  workshop.participants.forEach((participant, i) => {
    participant.teamId = workshop.teams[i % teamCount].id;
  });
}

function requireFacilitator(req) {
  return req.headers['x-facilitator-token'] === facilitatorToken;
}

function ensureInteractive(workshop, phase) {
  if (workshop.currentPhase !== phase) {
    return `Action only allowed in phase ${phase}`;
  }
  if (workshop.lockInputs || workshop.mode !== 'Interactive') {
    return 'Inputs are locked or mode is not Interactive';
  }
  return null;
}

function startGeneration(workshop, ideaIds) {
  const selectedIdeas = workshop.ideas.filter((idea) => ideaIds.includes(idea.id) && idea.spec);
  selectedIdeas.forEach((idea) => {
    const job = {
      id: randomUUID(),
      ideaId: idea.id,
      status: 'queued',
      createdAt: new Date().toISOString(),
      result: null,
      error: null,
      attemptCount: 1
    };
    workshop.generationJobs.push(job);
    broadcast(workshop.id, 'generation.status.changed', { job });

    setTimeout(() => {
      job.status = 'running';
      broadcast(workshop.id, 'generation.status.changed', { job });
    }, 500);

    setTimeout(() => {
      job.status = 'succeeded';
      job.result = {
        system_prompt: `You are ${idea.spec?.rolePersona || 'an automation assistant'} for ${idea.taskName}.`,
        developer_prompt: idea.spec?.instructions || 'No instructions provided.',
        tool_contracts: (idea.spec?.tools || []).map((t) => `${t.system}:${t.action}`),
        test_cases: ['happy path', 'missing input', 'low-confidence escalation'],
        guardrails: idea.spec?.constraints || 'Follow compliance and data privacy policy.',
        success_criteria: idea.spec?.successCriteria || 'Improve throughput and quality.'
      };
      idea.generatedPack = job.result;
      broadcast(workshop.id, 'generation.status.changed', { job, ideaId: idea.id });
    }, 1500);
  });

  return selectedIdeas.length;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/api/taxonomy' && req.method === 'GET') {
    return sendJson(res, 200, taxonomy);
  }

  if (url.pathname === '/api/facilitator/token-hint' && req.method === 'GET') {
    return sendJson(res, 200, { hint: 'set x-facilitator-token header for control endpoints' });
  }

  if (url.pathname === '/api/workshops' && req.method === 'POST') {
    if (!requireFacilitator(req)) return sendJson(res, 403, { error: 'Facilitator authorization required' });
    const body = await readBody(req).catch((err) => ({ error: err.message }));
    if (body.error) return sendJson(res, 400, body);
    const workshop = createWorkshop(body.name);
    return sendJson(res, 201, getState(workshop));
  }

  const workshopMatch = url.pathname.match(/^\/api\/workshops\/([^/]+)(.*)$/);
  if (workshopMatch) {
    const workshopId = workshopMatch[1];
    const subPath = workshopMatch[2] || '';
    const workshop = store.workshops.get(workshopId);
    if (!workshop) return sendJson(res, 404, { error: 'Workshop not found' });

    if (subPath === '/events' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive'
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ workshopId })}\n\n`);
      if (!store.sseClients.has(workshopId)) store.sseClients.set(workshopId, []);
      store.sseClients.get(workshopId).push(res);
      req.on('close', () => {
        const remaining = (store.sseClients.get(workshopId) || []).filter((c) => c !== res);
        store.sseClients.set(workshopId, remaining);
      });
      return;
    }

    if (subPath === '/state' && req.method === 'GET') {
      return sendJson(res, 200, getState(workshop));
    }

    if (subPath === '/join' && req.method === 'POST') {
      const body = await readBody(req).catch((err) => ({ error: err.message }));
      if (body.error) return sendJson(res, 400, body);
      if (body.inviteToken !== workshop.inviteToken) return sendJson(res, 403, { error: 'Invalid invite token' });
      if (!body.email || !body.jobTitle) return sendJson(res, 400, { error: 'email and jobTitle required' });

      let participant = workshop.participants.find((p) => p.email.toLowerCase() === body.email.toLowerCase());
      if (!participant) {
        participant = {
          id: randomUUID(),
          email: body.email,
          jobTitle: body.jobTitle,
          teamId: null,
          joinedAt: new Date().toISOString()
        };
        workshop.participants.push(participant);
        if (workshop.phase2Enabled && workshop.teams.length > 0) {
          participant.teamId = workshop.teams[(workshop.participants.length - 1) % workshop.teams.length].id;
        }
      }
      broadcast(workshop.id, 'participant.joined', participant);
      return sendJson(res, 200, { participant, state: getState(workshop) });
    }

    if (subPath === '/controls' && req.method === 'POST') {
      if (!requireFacilitator(req)) return sendJson(res, 403, { error: 'Facilitator authorization required' });
      const body = await readBody(req).catch((err) => ({ error: err.message }));
      if (body.error) return sendJson(res, 400, body);

      if (typeof body.currentPhase === 'number' && PHASES.includes(body.currentPhase)) {
        workshop.currentPhase = body.currentPhase;
        if (!body.mode) workshop.mode = modeForPhase(body.currentPhase);
        if (body.lockInputs === undefined) workshop.lockInputs = lockForPhase(body.currentPhase);
      }

      if (body.mode === 'Informative' || body.mode === 'Interactive') workshop.mode = body.mode;
      if (typeof body.lockInputs === 'boolean') workshop.lockInputs = body.lockInputs;
      if (typeof body.phase2Enabled === 'boolean') workshop.phase2Enabled = body.phase2Enabled;
      if (body.autoAssignTeams === true) autoAssignTeams(workshop, body.teamCount || 4);

      const state = getState(workshop);
      broadcast(workshop.id, 'workshop.state.changed', state);
      return sendJson(res, 200, state);
    }

    if (subPath === '/ideas' && req.method === 'POST') {
      const err = ensureInteractive(workshop, 3);
      if (err) return sendJson(res, 409, { error: err });

      const body = await readBody(req).catch((e) => ({ error: e.message }));
      if (body.error) return sendJson(res, 400, body);
      const required = ['participantId', 'taskName', 'agentAction', 'processContext'];
      const missing = required.filter((f) => !body[f]);
      if (missing.length) return sendJson(res, 400, { error: `Missing fields: ${missing.join(', ')}` });

      const capabilities = Array.isArray(body.capabilities) ? body.capabilities.filter((c) => taxonomyValues.has(c)) : [];
      const idea = {
        id: randomUUID(),
        participantId: body.participantId,
        teamId: body.teamId || null,
        taskName: String(body.taskName).trim(),
        agentAction: String(body.agentAction).trim(),
        processContext: String(body.processContext).trim(),
        capabilities,
        spec: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: 1,
        starred: false,
        hidden: false
      };
      workshop.ideas.push(idea);
      broadcast(workshop.id, 'idea.created', idea);
      return sendJson(res, 201, idea);
    }

    if (subPath === '/ideas' && req.method === 'GET') {
      return sendJson(res, 200, workshop.ideas);
    }

    const ideaPatch = subPath.match(/^\/ideas\/([^/]+)$/);
    if (ideaPatch && req.method === 'PATCH') {
      const idea = workshop.ideas.find((i) => i.id === ideaPatch[1]);
      if (!idea) return sendJson(res, 404, { error: 'Idea not found' });
      const body = await readBody(req).catch((err) => ({ error: err.message }));
      if (body.error) return sendJson(res, 400, body);

      if (typeof body.version === 'number' && body.version !== idea.version) {
        return sendJson(res, 409, { error: 'Version mismatch', latest: idea });
      }

      const isFacilitator = requireFacilitator(req);
      if (!isFacilitator) {
        const err = ensureInteractive(workshop, 3);
        if (err) return sendJson(res, 409, { error: err });
      }

      const safe = {
        taskName: body.taskName,
        agentAction: body.agentAction,
        processContext: body.processContext,
        capabilities: Array.isArray(body.capabilities) ? body.capabilities.filter((c) => taxonomyValues.has(c)) : idea.capabilities,
        starred: isFacilitator && typeof body.starred === 'boolean' ? body.starred : idea.starred,
        hidden: isFacilitator && typeof body.hidden === 'boolean' ? body.hidden : idea.hidden
      };

      Object.assign(idea, Object.fromEntries(Object.entries(safe).filter(([, v]) => v !== undefined)), {
        updatedAt: new Date().toISOString(),
        version: idea.version + 1
      });

      broadcast(workshop.id, 'idea.updated', idea);
      return sendJson(res, 200, idea);
    }

    const specPut = subPath.match(/^\/ideas\/([^/]+)\/spec$/);
    if (specPut && req.method === 'PUT') {
      const idea = workshop.ideas.find((i) => i.id === specPut[1]);
      if (!idea) return sendJson(res, 404, { error: 'Idea not found' });

      const isFacilitator = requireFacilitator(req);
      if (!isFacilitator) {
        const err = ensureInteractive(workshop, 6);
        if (err) return sendJson(res, 409, { error: err });
      }

      const body = await readBody(req).catch((err) => ({ error: err.message }));
      if (body.error) return sendJson(res, 400, body);

      idea.spec = {
        rolePersona: body.rolePersona || '',
        instructions: body.instructions || '',
        inputs: Array.isArray(body.inputs) ? body.inputs : [],
        outputs: Array.isArray(body.outputs) ? body.outputs : [],
        tools: Array.isArray(body.tools) ? body.tools : [],
        escalations: body.escalations || '',
        constraints: body.constraints || '',
        successCriteria: body.successCriteria || ''
      };
      idea.updatedAt = new Date().toISOString();
      idea.version += 1;
      broadcast(workshop.id, 'spec.updated', idea);
      return sendJson(res, 200, idea);
    }

    if (subPath === '/generation-jobs' && req.method === 'POST') {
      if (!requireFacilitator(req)) return sendJson(res, 403, { error: 'Facilitator authorization required' });
      if (workshop.currentPhase !== 7) return sendJson(res, 409, { error: 'Generation is only allowed in phase 7' });

      const body = await readBody(req).catch((err) => ({ error: err.message }));
      if (body.error) return sendJson(res, 400, body);

      const ideaIds = Array.isArray(body.ideaIds) && body.ideaIds.length ? body.ideaIds : workshop.ideas.map((i) => i.id);
      const count = startGeneration(workshop, ideaIds);
      return sendJson(res, 202, { status: 'started', count });
    }

    if (subPath === '/generation-jobs' && req.method === 'GET') {
      return sendJson(res, 200, workshop.generationJobs);
    }
  }

  handleStatic(req, res);
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Facilitator token: ${facilitatorToken}`);
    console.log(`Default workshop: ${defaultWorkshop.id} invite token: ${defaultWorkshop.inviteToken}`);
  });
}

module.exports = { server, store, taxonomy, createWorkshop, modeForPhase, lockForPhase };
