// Camada de acesso a dados: montagem do personagem completo + mutacoes.
const { db } = require('./db');
const { describeLevels, slotActionsFor } = require('./rules/upcast');
const { findBeast } = require('./beast_data');
const { conjureAnimalsOptions, SUMMON_SPELLS } = require('./rules/beasts');

const toBool = (v) => !!v;

function listCharacters() {
  return db.prepare(`SELECT id, name, nickname, race, klass, subclass, level, background,
    alignment, icon, color, hp_max, hp_current FROM characters ORDER BY sort_order, id`).all();
}

function getCharacter(id) {
  const c = db.prepare('SELECT * FROM characters WHERE id = ?').get(id);
  if (!c) return null;

  const abilities = db.prepare('SELECT code, score, modifier FROM abilities WHERE character_id=? ORDER BY sort_order').all(id);
  const saves = db.prepare('SELECT ability_code, proficient, value FROM saves WHERE character_id=? ORDER BY sort_order').all(id)
    .map((s) => ({ ...s, proficient: toBool(s.proficient) }));
  const skills = db.prepare('SELECT id, name, ability_code, proficient, value, note FROM skills WHERE character_id=? ORDER BY sort_order').all(id)
    .map((s) => ({ ...s, proficient: toBool(s.proficient) }));
  const spellSlots = db.prepare('SELECT level, total, used FROM spell_slots WHERE character_id=? ORDER BY level').all(id);
  const maxSlot = spellSlots.reduce((max, sl) => (sl.total > 0 && sl.level > max ? sl.level : max), 0);
  const spells = db.prepare('SELECT * FROM spells WHERE character_id=? ORDER BY level, sort_order, name').all(id)
    .map((s) => ({ ...s, concentration: toBool(s.concentration), ritual: toBool(s.ritual),
      known: toBool(s.known), prepared: toBool(s.prepared), always_prepared: toBool(s.always_prepared) }))
    .map((s) => withSpellExtras(s, maxSlot));
  const items = db.prepare('SELECT * FROM items WHERE character_id=? ORDER BY sort_order, id').all(id);
  const resources = db.prepare('SELECT * FROM resources WHERE character_id=? ORDER BY sort_order').all(id);
  const traits = db.prepare('SELECT id, category, name, description FROM traits WHERE character_id=? ORDER BY sort_order').all(id);
  const lore = db.prepare('SELECT id, field, label, content FROM lore WHERE character_id=? ORDER BY sort_order').all(id);
  const wildShapes = db.prepare('SELECT id, name, hp, ac, speed, notes FROM wild_shapes WHERE character_id=? ORDER BY sort_order').all(id);

  const { effects, concentration } = getEffects(id);
  const seenBeasts = db.prepare('SELECT beast_key FROM seen_beasts WHERE character_id=? ORDER BY beast_key').all(id)
    .map((r) => r.beast_key);

  return {
    ...c,
    inspiration: toBool(c.inspiration),
    coins: { cp: c.cp, sp: c.sp, ep: c.ep, gp: c.gp, pp: c.pp },
    abilities, saves, skills, spells, spellSlots, items, resources, traits, lore, wildShapes,
    slotActions: slotActionsFor(c.klass, maxSlot),
    effects, concentration, seenBeasts,
    nextLevel: getGuideMeta(c.klass, c.level + 1),
  };
}

// Leveled spells get their per-slot-level effect texts; summon spells also get the
// creature options for each castable slot level.
function withSpellExtras(spell, maxSlot) {
  if (spell.level < 1) return spell;
  const out = { ...spell, upcast: describeLevels(spell.name, spell.level, maxSlot) };
  const summon = SUMMON_SPELLS[spell.name];
  if (summon) {
    const optionsByLevel = {};
    for (let level = summon.minSlot; level <= maxSlot; level++) optionsByLevel[level] = conjureAnimalsOptions(level);
    out.summon = { optionsByLevel };
  }
  return out;
}

// In-play state: concentration is split out; the rest are beast-backed effects.
function getEffects(id) {
  const rows = db.prepare('SELECT * FROM active_effects WHERE character_id=? ORDER BY id').all(id);
  const conc = rows.find((r) => r.kind === 'concentration');
  const effects = rows.filter((r) => r.kind !== 'concentration').map((r) => ({
    id: r.id,
    kind: r.kind,
    source: r.source,
    beastKey: r.beast_key,
    beast: findBeast(r.beast_key),
    hp: r.hp_json ? JSON.parse(r.hp_json) : [],
    tiedToConcentration: !!r.tied_to_concentration,
  }));
  return { effects, concentration: conc ? { id: conc.id, source: conc.source } : null };
}

function getGuideMeta(klass, level) {
  const g = db.prepare('SELECT klass, level, title FROM levelup_guide WHERE klass=? AND level=?').get(klass, level);
  return { level, configured: !!g, title: g ? g.title : null };
}

module.exports = { db, listCharacters, getCharacter, getGuideMeta };
