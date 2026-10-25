const test = require('node:test');
const assert = require('node:assert');
const { startTestServer } = require('./helpers');

test('Druida level 6 guide no longer uses the retired wildShapes field', async () => {
  const { close } = await startTestServer();
  try {
    const { db } = require('../db');
    const row = db.prepare("SELECT steps_json FROM levelup_guide WHERE klass='Druida' AND level=6").get();
    assert.ok(row, 'Druida/6 guide row exists');
    const steps = JSON.parse(row.steps_json);
    assert.ok(steps.every((s) => !('wildShapes' in s)), 'no step has wildShapes');
    assert.ok(steps.some((s) => s.title === 'Novas formas na lista'), 'has the "Novas formas na lista" step');
    const flat = JSON.stringify(steps);
    assert.ok(flat.includes('Formas de ND 2 na lista'), 'checklist says "na lista"');
    assert.ok(!flat.includes('na tabela'), 'no leftover "na tabela"');
  } finally {
    await close();
  }
});
