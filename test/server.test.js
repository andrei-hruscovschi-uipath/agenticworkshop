const test = require('node:test');
const assert = require('node:assert/strict');
const { createWorkshop, taxonomy, modeForPhase, lockForPhase } = require('../server');

test('createWorkshop creates workshop with invite token and defaults', () => {
  const ws = createWorkshop('Test Workshop');
  assert.equal(ws.name, 'Test Workshop');
  assert.ok(ws.id);
  assert.ok(ws.inviteToken);
  assert.equal(ws.currentPhase, 0);
  assert.equal(ws.mode, 'Informative');
  assert.equal(ws.lockInputs, true);
});

test('taxonomy contains required capabilities', () => {
  assert.ok(taxonomy.semanticDataOperation.includes('Classification'));
  assert.ok(taxonomy.naturalLanguageProcessing.includes('Summarization'));
  assert.ok(taxonomy.reasoning.includes('Suggestion'));
});

test('phase defaults match workshop behavior', () => {
  assert.equal(modeForPhase(3), 'Interactive');
  assert.equal(modeForPhase(5), 'Informative');
  assert.equal(lockForPhase(3), false);
  assert.equal(lockForPhase(6), false);
  assert.equal(lockForPhase(1), true);
});
