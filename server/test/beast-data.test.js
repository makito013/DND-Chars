const test = require('node:test');
const assert = require('node:assert');
const { BEASTS, findBeast } = require('../beast_data');

test('every beast key is unique and slug-shaped', () => {
  const keys = BEASTS.map((b) => b.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.match(k, /^[a-z0-9-]+$/);
});

test('every beast has the required fields', () => {
  for (const b of BEASTS) {
    assert.ok(b.name, `${b.key}: name`);
    assert.ok(b.size, `${b.key}: size`);
    assert.ok(b.cr, `${b.key}: cr`);
    assert.ok(b.ac > 0, `${b.key}: ac`);
    assert.ok(b.hp > 0, `${b.key}: hp`);
    assert.ok(b.speed && b.speed.walk, `${b.key}: speed.walk`);
    assert.ok(b.emoji, `${b.key}: emoji`);
    assert.ok(Array.isArray(b.attacks), `${b.key}: attacks`);
  }
});

test('at least 6 non-familiar beasts for each summonable CR', () => {
  for (const cr of ['1/4', '1/2', '1', '2']) {
    const n = BEASTS.filter((b) => !b.familiar && b.cr === cr).length;
    assert.ok(n >= 6, `CR ${cr} has only ${n}`);
  }
});

test('exactly 15 familiars', () => {
  assert.equal(BEASTS.filter((b) => b.familiar === true).length, 15);
});

test('brown bear matches the SRD stat block', () => {
  const bear = findBeast('urso-pardo');
  assert.ok(bear);
  assert.equal(bear.ac, 11);
  assert.equal(bear.hp, 34);
  const bite = bear.attacks.find((a) => a.name === 'Mordida');
  assert.equal(bite.bonus, 6);
  assert.equal(bite.damage, '1d8+4');
  const claws = bear.attacks.find((a) => a.name === 'Garras');
  assert.equal(claws.bonus, 6);
  assert.equal(claws.damage, '2d6+4');
});

test('findBeast returns undefined for unknown keys', () => {
  assert.equal(findBeast('dragao-vermelho'), undefined);
});
