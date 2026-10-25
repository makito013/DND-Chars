const test = require('node:test');
const assert = require('node:assert');
const { startTestServer, api } = require('./helpers');
const { describeLevels, slotActionsFor } = require('../rules/upcast');
const { UPCAST } = require('../spell_upcast_data');
const { CATALOG } = require('../spell_catalog_data');

test('Curar Ferimentos scales by 1d8', () => {
  const l = describeLevels('Curar Ferimentos', 1, 2);
  assert.equal(l.length, 2);
  assert.match(l[0].text, /1d8/);
  assert.match(l[1].text, /2d8/);
  assert.equal(l[0].delta, null);
  assert.match(l[1].delta, /\+1d8/);
});

test('Imobilizar Pessoa adds one target per level', () => {
  assert.match(describeLevels('Imobilizar Pessoa', 2, 3)[1].text, /2 humanoides/);
});

test('spell without scaling', () => {
  const l = describeLevels('Passo Nebuloso', 2, 3);
  assert.equal(l[0].text, 'Efeito normal');
  assert.equal(l[1].text, 'Mesmo efeito do nível 2');
  assert.equal(l[1].delta, null);
});

test('unknown spell behaves like a spell without scaling', () => {
  const l = describeLevels('Magia Inexistente', 1, 2);
  assert.deepEqual(l, [
    { level: 1, text: 'Efeito normal', delta: null },
    { level: 2, text: 'Mesmo efeito do nível 1', delta: null },
  ]);
});

test('Divine Smite caps at 5d8', () => {
  const s = slotActionsFor('Paladino', 5)[0];
  assert.equal(s.key, 'divine_smite');
  assert.equal(s.name, 'Destruição Divina');
  assert.deepEqual(s.upcast.map((x) => x.text.slice(0, 3)), ['2d8', '3d8', '4d8', '5d8', '5d8']);
  assert.deepEqual(s.upcast.map((x) => x.delta), [null, '+1d8', '+2d8', '+3d8', '+3d8']);
  assert.equal(s.upcast[1].text, '3d8 radiante · +1d8 vs. mortos-vivos/corruptores');
  assert.deepEqual(slotActionsFor('Druida', 3), []);
});

test('Invocar Animais multiplies the beasts at slots 5, 7 and 9', () => {
  const l = describeLevels('Invocar Animais', 3, 9);
  assert.equal(l[0].delta, null);
  assert.equal(l[1].delta, null); // slot 4: same as slot 3
  assert.match(l[2].text, /2 de ND 2/);
  assert.match(l[4].text, /3 de ND 2/);
  assert.match(l[6].text, /4 de ND 2/);
});

test('every catalog spell of level >= 1 has an UPCAST key', () => {
  const missing = CATALOG.filter((s) => s.level >= 1 && !(s.name in UPCAST)).map((s) => s.name);
  assert.deepEqual(missing, []);
});

test('every UPCAST entry is null or produces short texts for slots 1-9', () => {
  for (const [name, entry] of Object.entries(UPCAST)) {
    if (entry === null) continue;
    assert.equal(typeof entry.text, 'function', name);
    for (let n = 1; n <= 9; n++) {
      const t = entry.text(n);
      assert.equal(typeof t, 'string', name);
      assert.ok(t.length > 0 && t.length <= 70, `${name} @${n}: "${t}" (${t.length})`);
      assert.ok(!/undefined|NaN/.test(t), `${name} @${n}: "${t}"`);
    }
  }
});

test('API: seed spells, Biorn slot actions and spell catalog upcast', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const { db } = require('../db');

    // Every level >= 1 spell the seed gives to the characters (directly or via level-up guides).
    const seedNames = new Set(db.prepare('SELECT DISTINCT name FROM spells WHERE level >= 1').all().map((r) => r.name));
    for (const g of db.prepare('SELECT steps_json FROM levelup_guide').all()) {
      for (const step of JSON.parse(g.steps_json)) {
        if (step.type !== 'spells') continue;
        for (const s of step.spells || []) if (s.level >= 1) seedNames.add(s.name);
      }
    }
    assert.ok(seedNames.has('Marca do Cacador'));
    assert.ok(seedNames.has('Passo Nebuloso'));
    const missing = [...seedNames].filter((n) => !(n in UPCAST));
    assert.deepEqual(missing, []);

    const biorn = await api(baseUrl, 'GET', '/api/characters/1');
    assert.equal(biorn.status, 200);
    assert.equal(biorn.body.slotActions[0].key, 'divine_smite');
    const leveled = biorn.body.spells.filter((s) => s.level >= 1);
    assert.ok(leveled.length > 0);
    for (const s of leveled) {
      assert.ok(Array.isArray(s.upcast) && s.upcast.length > 0, s.name);
      assert.equal(s.upcast[0].level, s.level, s.name);
    }
    assert.ok(biorn.body.spells.filter((s) => s.level === 0).every((s) => s.upcast === undefined));

    let kael = await api(baseUrl, 'GET', '/api/characters/2');
    assert.deepEqual(kael.body.slotActions, []);

    // Give Kael (temp DB only) 3rd-level slots and Invocar Animais to check the summon block.
    db.prepare('INSERT INTO spell_slots (character_id, level, total, used) VALUES (2, 3, 2, 0)').run();
    db.prepare(`INSERT INTO spells (character_id, name, level, school, known, prepared, always_prepared, sort_order)
      VALUES (2, 'Invocar Animais', 3, 'Conjuracao', 1, 1, 0, 99)`).run();
    kael = await api(baseUrl, 'GET', '/api/characters/2');
    const conjureKael = kael.body.spells.find((s) => s.name === 'Invocar Animais');
    assert.deepEqual(Object.keys(conjureKael.summon.optionsByLevel), ['3']);
    assert.deepEqual(conjureKael.summon.optionsByLevel['3'][0], { cr: '2', count: 1 });
    assert.equal(conjureKael.upcast.length, 1);
    const otherKael = kael.body.spells.find((s) => s.level >= 1 && s.name !== 'Invocar Animais');
    assert.equal(otherKael.summon, undefined);

    const cat = await api(baseUrl, 'GET', '/api/spell-catalog?klass=Druida');
    assert.equal(cat.status, 200);
    const cure = cat.body.find((s) => s.name === 'Curar Ferimentos');
    assert.equal(cure.upcast.length, 9);
    assert.match(cure.upcast[8].text, /9d8/);
    const conjure = cat.body.find((s) => s.name === 'Invocar Animais');
    assert.equal(conjure.upcast.length, 7);
    assert.ok(cat.body.filter((s) => s.level === 0).every((s) => s.upcast === undefined));
  } finally {
    await close();
  }
});
