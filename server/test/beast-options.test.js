const test = require('node:test');
const assert = require('node:assert');
const { startTestServer, api } = require('./helpers');
const { parseCr } = require('../rules/beasts');

function assertSorted(list, crDirection = 1) {
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1];
    const b = list[i];
    const d = (parseCr(a.cr) - parseCr(b.cr)) * crDirection;
    assert.ok(d < 0 || (d === 0 && a.name.localeCompare(b.name, 'pt-BR') <= 0),
      `out of order: ${a.name} (${a.cr}) before ${b.name} (${b.cr})`);
  }
}

// One server per file: require('../server') is cached and close() closes the DB.
let ctx;
test.before(async () => { ctx = await startTestServer(); });
test.after(async () => { await ctx.close(); });

test('wild_shape for Mato Verde (Moon druid level 3): CR <= 1, no swim, no fly', async () => {
  const res = await api(ctx.baseUrl, 'GET', '/api/characters/2/beast-options?mode=wild_shape');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  for (const b of res.body) {
    assert.ok(!b.speed.swim, `${b.key} swims`);
    assert.ok(!b.speed.fly, `${b.key} flies`);
    assert.ok(parseCr(b.cr) <= 1, `${b.key} CR ${b.cr}`);
  }
  assert.ok(res.body.some((b) => b.key === 'urso-pardo'));
  // Combat forms first: CR descending, then name.
  assert.equal(parseCr(res.body[0].cr), 1);
  assertSorted(res.body, -1);
});

test('summon cr=1/4 returns only CR 1/4 non-familiars, flyers included', async () => {
  const res = await api(ctx.baseUrl, 'GET', '/api/characters/2/beast-options?mode=summon&cr=1/4');
  assert.equal(res.status, 200);
  assert.ok(res.body.length >= 6);
  for (const b of res.body) {
    assert.equal(b.cr, '1/4');
    assert.equal(b.familiar, false);
    assert.equal(b.type, 'besta');
  }
  assert.ok(res.body.some((b) => b.speed.fly), 'no flyer in CR 1/4');
  assertSorted(res.body);
});

test('summon without cr returns 400', async () => {
  const res = await api(ctx.baseUrl, 'GET', '/api/characters/2/beast-options?mode=summon');
  assert.equal(res.status, 400);
  assert.ok(res.body.error);
});

test('familiar returns the 15 familiars', async () => {
  const res = await api(ctx.baseUrl, 'GET', '/api/characters/2/beast-options?mode=familiar');
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 15);
  assert.ok(res.body.every((b) => b.familiar === true));
  assertSorted(res.body);
});

test('wild_shape for Biorn (Paladin) returns 400', async () => {
  const res = await api(ctx.baseUrl, 'GET', '/api/characters/1/beast-options?mode=wild_shape');
  assert.equal(res.status, 400);
  assert.ok(res.body.error);
});

test('unknown mode returns 400 and unknown character returns 404', async () => {
  const bad = await api(ctx.baseUrl, 'GET', '/api/characters/2/beast-options?mode=dragon');
  assert.equal(bad.status, 400);
  const missing = await api(ctx.baseUrl, 'GET', '/api/characters/999/beast-options?mode=familiar');
  assert.equal(missing.status, 404);
});
