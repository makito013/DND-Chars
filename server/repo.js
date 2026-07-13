// Camada de acesso a dados: montagem do personagem completo + mutacoes.
const { db } = require('./db');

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
  const spells = db.prepare('SELECT * FROM spells WHERE character_id=? ORDER BY level, sort_order, name').all(id)
    .map((s) => ({ ...s, concentration: toBool(s.concentration), ritual: toBool(s.ritual),
      known: toBool(s.known), prepared: toBool(s.prepared), always_prepared: toBool(s.always_prepared) }));
  const spellSlots = db.prepare('SELECT level, total, used FROM spell_slots WHERE character_id=? ORDER BY level').all(id);
  const items = db.prepare('SELECT * FROM items WHERE character_id=? ORDER BY sort_order, id').all(id);
  const resources = db.prepare('SELECT * FROM resources WHERE character_id=? ORDER BY sort_order').all(id);
  const traits = db.prepare('SELECT id, category, name, description FROM traits WHERE character_id=? ORDER BY sort_order').all(id);
  const lore = db.prepare('SELECT id, field, label, content FROM lore WHERE character_id=? ORDER BY sort_order').all(id);
  const wildShapes = db.prepare('SELECT id, name, hp, ac, speed, notes FROM wild_shapes WHERE character_id=? ORDER BY sort_order').all(id);

  return {
    ...c,
    inspiration: toBool(c.inspiration),
    coins: { cp: c.cp, sp: c.sp, ep: c.ep, gp: c.gp, pp: c.pp },
    abilities, saves, skills, spells, spellSlots, items, resources, traits, lore, wildShapes,
    nextLevel: getGuideMeta(c.klass, c.level + 1),
  };
}

function getGuideMeta(klass, level) {
  const g = db.prepare('SELECT klass, level, title FROM levelup_guide WHERE klass=? AND level=?').get(klass, level);
  return { level, configured: !!g, title: g ? g.title : null };
}

module.exports = { db, listCharacters, getCharacter, getGuideMeta };
