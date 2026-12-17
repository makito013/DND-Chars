// Per-slot-level descriptions for spells and for class features that spend a spell slot.
const { UPCAST } = require('../spell_upcast_data');

// One item per slot level from baseLevel to maxSlotLevel (empty when maxSlotLevel < baseLevel).
function describeLevels(spellName, baseLevel, maxSlotLevel) {
  const entry = UPCAST[spellName] || null;
  const levels = [];
  for (let level = baseLevel; level <= maxSlotLevel; level++) {
    if (!entry) {
      levels.push({
        level,
        text: level === baseLevel ? 'Efeito normal' : `Mesmo efeito do nível ${baseLevel}`,
        delta: null,
      });
      continue;
    }
    const delta = level > baseLevel && entry.delta ? entry.delta(level, baseLevel) : null;
    levels.push({ level, text: entry.text(level), delta: delta || null });
  }
  return levels;
}

const SLOT_ACTIONS = {
  Paladino: [{ key: 'divine_smite', name: 'Destruição Divina', minLevel: 1, upcastKey: 'Destruição Divina' }],
};

// Slot-spending features of the class that the character can already fuel (some slot >= minLevel).
function slotActionsFor(klass, maxSlotLevel) {
  return (SLOT_ACTIONS[klass] || [])
    .filter((a) => maxSlotLevel >= a.minLevel)
    .map((a) => ({
      key: a.key,
      name: a.name,
      minLevel: a.minLevel,
      upcast: describeLevels(a.upcastKey, a.minLevel, maxSlotLevel),
    }));
}

module.exports = { describeLevels, SLOT_ACTIONS, slotActionsFor };
