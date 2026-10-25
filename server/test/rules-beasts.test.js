const test = require('node:test');
const assert = require('node:assert');
const { parseCr, wildShapeLimits, canWildShape, conjureAnimalsOptions } = require('../rules/beasts');

const bear = { type: 'besta', cr: '1', speed: { walk: '12m' } };
const polar = { type: 'besta', cr: '2', speed: { walk: '12m', swim: '9m' } };
const eagle = { type: 'besta', cr: '1', speed: { walk: '3m', fly: '24m' } };
const croc = { type: 'besta', cr: '1/2', speed: { walk: '6m', swim: '9m' } };

test('parseCr', () => { assert.equal(parseCr('1/4'), 0.25); assert.equal(parseCr('1/2'), 0.5); assert.equal(parseCr('2'), 2); });
test('Moon druid level 5: CR 1, swim yes, fly no', () => {
  const l = wildShapeLimits(5, 'Circulo da Lua');
  assert.deepEqual(l, { maxCr: 1, swim: true, fly: false });
  assert.equal(canWildShape(bear, l), true);
  assert.equal(canWildShape(polar, l), false);
  assert.equal(canWildShape(eagle, l), false);
  assert.equal(canWildShape(croc, l), true);
});
test('Moon druid level 6 allows CR 2, level 8 allows fly', () => {
  assert.equal(canWildShape(polar, wildShapeLimits(6, 'Circulo da Lua')), true);
  assert.equal(canWildShape(eagle, wildShapeLimits(8, 'Circulo da Lua')), true);
});
test('Moon druid level 3 cannot swim', () => {
  assert.equal(canWildShape(croc, wildShapeLimits(3, 'Circulo da Lua')), false);
});
test('Conjure Animals options scale with slot', () => {
  assert.deepEqual(conjureAnimalsOptions(3).map((o) => o.count), [1, 2, 4, 8]);
  assert.deepEqual(conjureAnimalsOptions(5).map((o) => o.count), [2, 4, 8, 16]);
  assert.deepEqual(conjureAnimalsOptions(3).map((o) => o.cr), ['2', '1', '1/2', '1/4']);
});
