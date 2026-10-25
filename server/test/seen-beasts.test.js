const test = require('node:test');
const assert = require('node:assert');
const { startTestServer, api } = require('./helpers');
const { findBeast } = require('../beast_data');
const { DEFAULT_SEEN_BEASTS } = require('../seen_beasts_data');

let ctx;
let db;
const MATO = 2;
const url = (p) => `/api/characters/${MATO}${p}`;
const post = (p, body) => api(ctx.baseUrl, 'POST', url(p), body);
const get = (p) => api(ctx.baseUrl, 'GET', url(p));

test.before(async () => {
  ctx = await startTestServer();
  db = require('../db').db;
  db.prepare(`INSERT INTO spells (character_id, name, level, concentration, ritual, known, prepared)
    VALUES (?, 'Invocar Animais', 3, 1, 0, 1, 1)`).run(MATO);
  db.prepare('INSERT INTO spell_slots (character_id, level, total, used) VALUES (?, 3, 2, 0)').run(MATO);
});
test.after(async () => { await ctx.close(); });
test.beforeEach(async () => { await post('/rest/long'); });

const spellId = (name) => db.prepare('SELECT id FROM spells WHERE character_id=? AND name=?').get(MATO, name).id;

test('every default seen beast exists in the bestiary', () => {
  for (const [name, keys] of Object.entries(DEFAULT_SEEN_BEASTS)) {
    for (const k of keys) assert.ok(findBeast(k), `${name}: unknown beast key ${k}`);
  }
});

test('seed gives Mato Verde his default seen beasts', async () => {
  const r = await get('');
  assert.deepEqual([...r.body.seenBeasts].sort(), [...DEFAULT_SEEN_BEASTS['Mato Verde']].sort());
  assert.ok(r.body.seenBeasts.includes('crocodilo'));
  assert.ok(!r.body.seenBeasts.includes('alossauro'));
});

test('beast-options flags each beast as seen or not, keeping the rule filter', async () => {
  const r = await get('/beast-options?mode=wild_shape');
  assert.equal(r.status, 200);
  const bear = r.body.find((b) => b.key === 'urso-pardo');
  const panther = r.body.find((b) => b.key === 'pantera');
  assert.equal(bear.seen, true);
  assert.equal(panther.seen, false);
  assert.ok(!r.body.some((b) => b.key === 'alossauro'), 'CR 2 must stay out at level 3');
});

test('wild-shape into an unseen beast is refused until it is marked as seen', async () => {
  let r = await post('/wild-shape', { beastKey: 'pantera' });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /ainda não viu/);
  r = await post('/seen-beasts', { beastKey: 'pantera' });
  assert.equal(r.status, 200);
  assert.ok(r.body.seenBeasts.includes('pantera'));
  r = await post('/wild-shape', { beastKey: 'pantera' });
  assert.equal(r.status, 200);
  assert.equal(r.body.effects.find((e) => e.kind === 'wild_shape').beastKey, 'pantera');
});

test('marking a beast as seen twice is harmless; unknown keys are refused', async () => {
  assert.equal((await post('/seen-beasts', { beastKey: 'lobo' })).status, 200);
  const r = await post('/seen-beasts', { beastKey: 'lobo' });
  assert.equal(r.status, 200);
  assert.equal(r.body.seenBeasts.filter((k) => k === 'lobo').length, 1);
  assert.equal((await post('/seen-beasts', { beastKey: 'dragao' })).status, 400);
});

test('Invocar Animais refuses an unseen beast and spends nothing', async () => {
  const r = await post('/cast', { spellId: spellId('Invocar Animais'), slotLevel: 3, summon: { beastKey: 'alce', count: 8 } });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /ainda não viu/);
  const ch = (await get('')).body;
  assert.equal(ch.spellSlots.find((s) => s.level === 3).used, 0);
});

test('familiar refuses an unseen form', async () => {
  const r = await post('/familiar', { beastKey: 'polvo' });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /ainda não viu/);
});
