// Pure rules for beasts: Wild Shape limits and summon-spell options (PHB 2014).

function parseCr(cr) {
  const s = String(cr);
  if (s.includes('/')) {
    const [num, den] = s.split('/').map(Number);
    return num / den;
  }
  return Number(s);
}

function wildShapeLimits(druidLevel, subclass) {
  let maxCr;
  if (String(subclass || '').includes('Lua')) {
    maxCr = druidLevel >= 6 ? Math.floor(druidLevel / 3) : 1;
  } else if (druidLevel < 4) {
    maxCr = 0.25;
  } else if (druidLevel < 8) {
    maxCr = 0.5;
  } else {
    maxCr = 1;
  }
  return { maxCr, swim: druidLevel >= 4, fly: druidLevel >= 8 };
}

function canWildShape(beast, limits) {
  if (beast.type !== 'besta') return false;
  if (parseCr(beast.cr) > limits.maxCr) return false;
  const speed = beast.speed || {};
  if (speed.swim && !limits.swim) return false;
  if (speed.fly && !limits.fly) return false;
  return true;
}

const CONJURE_ANIMALS_BASE = [
  { cr: '2', count: 1 },
  { cr: '1', count: 2 },
  { cr: '1/2', count: 4 },
  { cr: '1/4', count: 8 },
];

function conjureAnimalsOptions(slotLevel) {
  const mult = slotLevel >= 9 ? 4 : slotLevel >= 7 ? 3 : slotLevel >= 5 ? 2 : 1;
  return CONJURE_ANIMALS_BASE.map((o) => ({ cr: o.cr, count: o.count * mult }));
}

const SUMMON_SPELLS = { 'Invocar Animais': { minSlot: 3 } };

module.exports = { parseCr, wildShapeLimits, canWildShape, conjureAnimalsOptions, SUMMON_SPELLS };
