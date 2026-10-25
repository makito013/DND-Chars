const test = require('node:test');
const assert = require('node:assert');
const { startTestServer, api } = require('./helpers');

let ctx;
let db;
const BIORN = 1;
const MATO = 2;
const url = (id, p) => `/api/characters/${id}${p}`;
const post = (id, p, body) => api(ctx.baseUrl, 'POST', url(id, p), body);

test.before(async () => {
  ctx = await startTestServer();
  db = require('../db').db;
  const addSpell = db.prepare(`INSERT INTO spells (character_id, name, level, concentration, ritual, known, prepared)
    VALUES (?, ?, ?, ?, ?, 1, 1)`);
  addSpell.run(BIORN, 'Bencao Teste', 1, 1, 0);
  addSpell.run(BIORN, 'Escudo Teste', 1, 1, 0);
  addSpell.run(MATO, 'Invocar Animais', 3, 1, 0);
  addSpell.run(MATO, 'Bencao Mato', 1, 1, 0);
  db.prepare('INSERT INTO spell_slots (character_id, level, total, used) VALUES (?, 3, 2, 0)').run(MATO);
  // Make sure the Moon druid has the Fey Touched resource
  const has = db.prepare("SELECT id FROM resources WHERE character_id=? AND name='Passo Nebuloso (Fey Touched)'").get(MATO);
  if (!has) {
    db.prepare("INSERT INTO resources (character_id, name, current, max, unit, recharge) VALUES (?, 'Passo Nebuloso (Fey Touched)', 1, 1, 'usos', 'long')").run(MATO);
  }
});
test.after(async () => { await ctx.close(); });
test.beforeEach(async () => {
  await post(BIORN, '/rest/long');
  await post(MATO, '/rest/long');
});

const spellId = (cid, name) => db.prepare('SELECT id FROM spells WHERE character_id=? AND name=?').get(cid, name).id;
const slot = (ch, level) => ch.spellSlots.find((s) => s.level === level);
const resource = (ch, name) => ch.resources.find((r) => r.name === name);

test('cast spends a slot of the chosen level', async () => {
  const r = await post(BIORN, '/cast', { spellId: spellId(BIORN, 'Curar Ferimentos'), slotLevel: 1 });
  assert.equal(r.status, 200);
  assert.equal(slot(r.body, 1).used, 1);
});

test('cast with no slots left is refused', async () => {
  const id = spellId(BIORN, 'Curar Ferimentos');
  for (let i = 0; i < 3; i++) assert.equal((await post(BIORN, '/cast', { spellId: id, slotLevel: 1 })).status, 200);
  const r = await post(BIORN, '/cast', { spellId: id, slotLevel: 1 });
  assert.equal(r.status, 400);
});

test('two concurrent casts spend exactly two slots', async () => {
  const id = spellId(BIORN, 'Curar Ferimentos');
  await Promise.all([post(BIORN, '/cast', { spellId: id, slotLevel: 1 }), post(BIORN, '/cast', { spellId: id, slotLevel: 1 })]);
  const r = await api(ctx.baseUrl, 'GET', url(BIORN, ''));
  assert.equal(slot(r.body, 1).used, 2);
});

test('cantrips cannot be cast with a slot', async () => {
  const cantrip = db.prepare('SELECT id FROM spells WHERE character_id=? AND level=0').get(MATO);
  const r = await post(MATO, '/cast', { spellId: cantrip.id, slotLevel: 1 });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'Truques não gastam espaço');
});

test('casting a second concentration spell replaces the first', async () => {
  await post(BIORN, '/cast', { spellId: spellId(BIORN, 'Bencao Teste'), slotLevel: 1 });
  const r = await post(BIORN, '/cast', { spellId: spellId(BIORN, 'Escudo Teste'), slotLevel: 1 });
  assert.equal(r.body.concentration.source, 'Escudo Teste');
});

test('Conjure Animals creates a summon tied to concentration; validation and replacement', async () => {
  const id = spellId(MATO, 'Invocar Animais');
  const bad = await post(MATO, '/cast', { spellId: id, slotLevel: 3, summon: { beastKey: 'lobo', count: 9 } });
  assert.equal(bad.status, 400);
  assert.equal((await post(MATO, '/cast', { spellId: id, slotLevel: 3 })).status, 400);
  const r = await post(MATO, '/cast', { spellId: id, slotLevel: 3, summon: { beastKey: 'lobo', count: 8 } });
  assert.equal(r.status, 200);
  const summon = r.body.effects.find((e) => e.kind === 'summon');
  assert.equal(summon.hp.length, 8);
  assert.equal(summon.beast.key, 'lobo');
  assert.equal(r.body.concentration.source, 'Invocar Animais');
  assert.ok(!r.body.effects.some((e) => e.kind === 'concentration'));

  const r2 = await post(MATO, '/cast', { spellId: spellId(MATO, 'Bencao Mato'), slotLevel: 1 });
  assert.equal(r2.body.effects.filter((e) => e.kind === 'summon').length, 0);
});

test('deleting the summon drops concentration', async () => {
  const id = spellId(MATO, 'Invocar Animais');
  const r = await post(MATO, '/cast', { spellId: id, slotLevel: 3, summon: { beastKey: 'lobo', count: 8 } });
  const summon = r.body.effects.find((e) => e.kind === 'summon');
  const d = await api(ctx.baseUrl, 'DELETE', url(MATO, `/effects/${summon.id}`));
  assert.equal(d.status, 200);
  assert.equal(d.body.concentration, null);
  assert.equal(d.body.effects.length, 0);
});

test('deleting concentration drops tied summons; other character effect is 404', async () => {
  const id = spellId(MATO, 'Invocar Animais');
  const r = await post(MATO, '/cast', { spellId: id, slotLevel: 3, summon: { beastKey: 'lobo', count: 8 } });
  const d404 = await api(ctx.baseUrl, 'DELETE', url(BIORN, `/effects/${r.body.effects[0].id}`));
  assert.equal(d404.status, 404);
  const d = await api(ctx.baseUrl, 'DELETE', url(MATO, `/effects/${r.body.concentration.id}`));
  assert.equal(d.body.effects.length, 0);
  assert.equal(d.body.concentration, null);
});

test('wild shape spends a use and records the beast HP', async () => {
  const r = await post(MATO, '/wild-shape', { beastKey: 'urso-pardo' });
  assert.equal(r.status, 200);
  assert.equal(resource(r.body, 'Forma Selvagem').current, 1);
  assert.deepEqual(r.body.effects.find((e) => e.kind === 'wild_shape').hp, [34]);
  const r2 = await post(MATO, '/wild-shape', { beastKey: 'lobo' });
  assert.equal(r2.body.effects.filter((e) => e.kind === 'wild_shape').length, 1);
});

test('wild shape refuses beasts over the limit, non-druids, low-level druids and no uses', async () => {
  assert.equal((await post(MATO, '/wild-shape', { beastKey: 'urso-polar' })).status, 400);
  assert.equal((await post(BIORN, '/wild-shape', { beastKey: 'lobo' })).status, 400);
  db.prepare("UPDATE resources SET current=0 WHERE character_id=? AND name='Forma Selvagem'").run(MATO);
  assert.equal((await post(MATO, '/wild-shape', { beastKey: 'lobo' })).status, 400);
  db.prepare("UPDATE resources SET current=2 WHERE character_id=? AND name='Forma Selvagem'").run(MATO);
  db.prepare('UPDATE characters SET level=1 WHERE id=?').run(MATO);
  try {
    assert.equal((await post(MATO, '/wild-shape', { beastKey: 'lobo' })).status, 400);
  } finally {
    db.prepare('UPDATE characters SET level=3 WHERE id=?').run(MATO);
  }
});

test('PATCH effect hp is clamped to [0, beast max]', async () => {
  const r = await post(MATO, '/wild-shape', { beastKey: 'urso-pardo' });
  const eid = r.body.effects[0].id;
  const low = await api(ctx.baseUrl, 'PATCH', url(MATO, `/effects/${eid}`), { hp: [-5] });
  assert.deepEqual(low.body.effects[0].hp, [0]);
  const high = await api(ctx.baseUrl, 'PATCH', url(MATO, `/effects/${eid}`), { hp: [999] });
  assert.deepEqual(high.body.effects[0].hp, [34]);
  assert.equal((await api(ctx.baseUrl, 'PATCH', url(MATO, `/effects/${eid}`), { hp: [1, 2] })).status, 400);
});

test('familiar: only one at a time, costs a Wild Shape use, needs the feature', async () => {
  await post(MATO, '/familiar', { beastKey: 'gato' });
  const r = await post(MATO, '/familiar', { beastKey: 'coruja' });
  const fam = r.body.effects.filter((e) => e.kind === 'familiar');
  assert.equal(fam.length, 1);
  assert.equal(fam[0].beastKey, 'coruja');
  assert.equal(resource(r.body, 'Forma Selvagem').current, 0);
  assert.equal((await post(BIORN, '/familiar', { beastKey: 'gato' })).status, 400);
  assert.equal((await post(MATO, '/familiar', { beastKey: 'coruja' })).status, 400);
});

test('divine smite: Paladin spends a slot, Druid is refused', async () => {
  const r = await post(BIORN, '/cast', { action: 'divine_smite', slotLevel: 1 });
  assert.equal(r.status, 200);
  assert.equal(slot(r.body, 1).used, 1);
  assert.equal(r.body.concentration, null);
  assert.equal((await post(MATO, '/cast', { action: 'divine_smite', slotLevel: 1 })).status, 400);
});

test('ritual mode needs a ritual spell; free mode spends the feature resource', async () => {
  const r = await post(BIORN, '/cast', { spellId: spellId(BIORN, 'Curar Ferimentos'), mode: 'ritual' });
  assert.equal(r.status, 400);
  const ritual = db.prepare('SELECT id FROM spells WHERE character_id=? AND ritual=1 AND level>0').get(MATO);
  if (ritual) {
    const ok = await post(MATO, '/cast', { spellId: ritual.id, mode: 'ritual' });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.spellSlots.every((s) => s.used === 0));
  }
  const step = spellId(MATO, 'Passo Nebuloso');
  const f = await post(MATO, '/cast', { spellId: step, mode: 'free' });
  assert.equal(f.status, 200);
  assert.equal(resource(f.body, 'Passo Nebuloso (Fey Touched)').current, 0);
  assert.equal((await post(MATO, '/cast', { spellId: step, mode: 'free' })).status, 400);
});

test('long rest clears effects and concentration', async () => {
  await post(MATO, '/wild-shape', { beastKey: 'lobo' });
  await post(MATO, '/cast', { spellId: spellId(MATO, 'Bencao Mato'), slotLevel: 1 });
  const r = await post(MATO, '/rest/long');
  assert.equal(r.body.effects.length, 0);
  assert.equal(r.body.concentration, null);
});

test('free and ritual summons ignore a client-supplied slotLevel', async () => {
  const id = spellId(MATO, 'Invocar Animais');
  db.prepare("INSERT INTO resources (character_id, name, current, max, unit, recharge) VALUES (?, 'Invocar Animais (Teste)', 1, 1, 'usos', 'long')").run(MATO);
  try {
    // 16 wolves is only valid for a level 5 slot; a free cast counts as the spell level (3).
    const r = await post(MATO, '/cast', { spellId: id, mode: 'free', slotLevel: 5, summon: { beastKey: 'lobo', count: 16 } });
    assert.equal(r.status, 400);
    const ok = await post(MATO, '/cast', { spellId: id, mode: 'free', slotLevel: 5, summon: { beastKey: 'lobo', count: 8 } });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.effects.find((e) => e.kind === 'summon').hp.length, 8);
  } finally {
    db.prepare("DELETE FROM resources WHERE character_id=? AND name='Invocar Animais (Teste)'").run(MATO);
  }
});

test('PATCH effect hp requires integers (null, empty string and booleans are refused)', async () => {
  const r = await post(MATO, '/wild-shape', { beastKey: 'urso-pardo' });
  const eid = r.body.effects[0].id;
  for (const bad of [null, '', true, 1.5, 'abc']) {
    const res = await api(ctx.baseUrl, 'PATCH', url(MATO, `/effects/${eid}`), { hp: [bad] });
    assert.equal(res.status, 400, `hp [${JSON.stringify(bad)}] should be refused`);
  }
  const ok = await api(ctx.baseUrl, 'PATCH', url(MATO, `/effects/${eid}`), { hp: [10] });
  assert.deepEqual(ok.body.effects[0].hp, [10]);
});
