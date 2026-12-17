// Manual, idempotent migration, run once after the real 4 -> 5 level-up of Biorn and Kael.
// Run with: node --experimental-sqlite server/migrations/2026-10-25-level5-derived-values-and-class-traits.js
// (DB_PATH is honored by server/db.js, so it can be tested on a scratch copy first)
//
// WHY: POST /levelup used to bump `prof_bonus` without touching anything derived from
// it, and `info` steps (e.g. "Ataque Extra") were display-only, so the class feature
// never reached Traits & Features. The endpoint now handles both for future level-ups;
// this script backfills the characters that already leveled up and adds the new
// `trait` field to the existing guide steps (mirrored in server/seed.js).
//
// WHAT:
//   1) Recomputes, as ABSOLUTE values (so re-running is a no-op): proficient saves and
//      skills (ability mod + prof), spell DC/attack, and passive perception
//      (10 + Percepcao). Biorn's passive perception was 11 since the original HTML
//      even though he is proficient in Perception — fixed here too.
//   2) Applies Kael's Resiliente (CON) feat, chosen at level 4 but never applied
//      (ASI/feats do not cascade by design): CON 14 -> 15 and CON save proficiency.
//   3) Adds missing traits: Biorn "Ataque Extra"; Kael "Forma Selvagem de Combate"
//      (Circle of the Moon level 2 feature, missing since the seed).
//   4) Replaces stale hard-coded numbers in descriptions (Garras "ataque +5",
//      "prepara 6 magias/dia") and the wrong swim/fly rule in Wild Shape.
//   5) Adds `trait` to the Paladino 5/6/7 guide steps that grant a feature.
const { db, transaction } = require('../db');

const EXTRA_ATTACK = {
  category: 'class',
  name: 'Ataque Extra',
  description: `Quando você usa a ação Atacar no seu turno, faz dois ataques em vez de um. Vale só para a ação Atacar: ataque de oportunidade e ataque bônus (como o do Great Weapon Master) continuam sendo um cada. Destruição Divina pode ser aplicada em cada acerto, gastando 1 espaço de magia por uso.

Exemplo de uso: você ataca duas vezes com o espadão. Pode decidir o -5/+10 do Great Weapon Master ataque a ataque, e se o primeiro golpe derrubar o inimigo, o segundo pode ir em outro alvo ao alcance.`,
};

const AURA_OF_PROTECTION = {
  category: 'class',
  name: 'Aura de Proteção',
  description: `Enquanto você estiver consciente, você e criaturas amigáveis a até 3 metros de você somam o seu modificador de Carisma (mínimo +1) em todos os testes de resistência. A aura é passiva e sempre ativa: não gasta ação nem recurso.

Exemplo de uso: o aliado ao seu lado precisa passar num teste de Sabedoria contra medo e soma o seu mod. de Carisma ao resultado. Ficar perto do grupo em lutas contra conjuradores faz muita diferença.`,
};

const RELENTLESS_AVENGER = {
  category: 'subclass',
  name: 'Perseguidor Implacável',
  description: `Quando você acerta uma criatura com um ataque de oportunidade, pode se mover até metade do seu deslocamento logo após o ataque, como parte da mesma reação. Esse movimento não provoca ataques de oportunidade.

Exemplo de uso: o inimigo tenta fugir de você; você acerta o ataque de oportunidade e anda atrás dele na hora, ficando colado para atacar de novo no seu turno.`,
};

const COMBAT_WILD_SHAPE = {
  category: 'subclass',
  name: 'Forma Selvagem de Combate (Círculo da Lua)',
  description: `Você assume a Forma Selvagem como ação bônus, em vez de ação. Enquanto estiver transformado, pode usar uma ação bônus para gastar um espaço de magia e recuperar 1d8 PV por nível do espaço gasto (espaço de 1º nível = 1d8, de 2º = 2d8, e assim por diante).

Exemplo de uso: em forma de urso e com pouca vida, você gasta um espaço de 2º nível como ação bônus, cura 2d8 e ainda ataca com a ação normal no mesmo turno.`,
};

const GUIDE_TRAITS = [
  { klass: 'Paladino', level: 5, stepTitle: 'Ataque Extra', trait: EXTRA_ATTACK },
  { klass: 'Paladino', level: 6, stepTitle: 'Aura de Protecao', trait: AURA_OF_PROTECTION },
  { klass: 'Paladino', level: 7, stepTitle: 'Perseguidor Implacavel', trait: RELENTLESS_AVENGER },
];

const SPELL_ABILITY_CODE = { Carisma: 'CAR', Sabedoria: 'SAB', Inteligencia: 'INT' };

function findCharacter(name) {
  return db.prepare('SELECT * FROM characters WHERE name=?').get(name);
}

function abilityMods(characterId) {
  const mods = {};
  for (const a of db.prepare('SELECT code, modifier FROM abilities WHERE character_id=?').all(characterId)) mods[a.code] = a.modifier;
  return mods;
}

function addTrait(characterId, trait) {
  if (db.prepare('SELECT id FROM traits WHERE character_id=? AND name=?').get(characterId, trait.name)) return;
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM traits WHERE character_id=?').get(characterId).s;
  db.prepare('INSERT INTO traits (character_id,category,name,description,sort_order) VALUES (?,?,?,?,?)')
    .run(characterId, trait.category, trait.name, trait.description, maxSort + 1);
  console.log(`[migration] trait added: ${trait.name}`);
}

// Replaces a description only while it still contains the stale sentinel text.
function fixDescription(table, characterId, name, sentinel, description) {
  const row = db.prepare(`SELECT id, description FROM ${table} WHERE character_id=? AND name=?`).get(characterId, name);
  if (!row || !row.description || !row.description.includes(sentinel)) return;
  db.prepare(`UPDATE ${table} SET description=? WHERE id=?`).run(description, row.id);
  console.log(`[migration] ${table} description fixed: ${name}`);
}

// Absolute recompute of everything that adds the proficiency bonus.
function recomputeProficiencyDerived(c) {
  const mods = abilityMods(c.id);
  for (const s of db.prepare('SELECT id, ability_code FROM saves WHERE character_id=? AND proficient=1').all(c.id)) {
    db.prepare('UPDATE saves SET value=? WHERE id=?').run(mods[s.ability_code] + c.prof_bonus, s.id);
  }
  for (const s of db.prepare('SELECT id, ability_code FROM skills WHERE character_id=? AND proficient=1').all(c.id)) {
    db.prepare('UPDATE skills SET value=? WHERE id=?').run(mods[s.ability_code] + c.prof_bonus, s.id);
  }
  const spellMod = mods[SPELL_ABILITY_CODE[c.spell_ability]];
  if (spellMod != null) {
    db.prepare('UPDATE characters SET spell_dc=?, spell_attack=? WHERE id=?')
      .run(8 + c.prof_bonus + spellMod, c.prof_bonus + spellMod, c.id);
  }
  const perception = db.prepare("SELECT value FROM skills WHERE character_id=? AND name='Percepcao'").get(c.id);
  if (perception) db.prepare('UPDATE characters SET passive_perception=? WHERE id=?').run(10 + perception.value, c.id);
  console.log(`[migration] ${c.name}: saves/skills/spell DC/attack/passive recomputed with prof +${c.prof_bonus}`);
}

function fixBiorn() {
  const c = findCharacter('Biorn Dorflex');
  if (!c) return;
  recomputeProficiencyDerived(c);
  addTrait(c.id, EXTRA_ATTACK);
  fixDescription('traits', c.id, 'Garras Formidaveis', '(ataque +5)',
    'Armas naturais: 1d4 + mod. de FOR de dano Cortante. Ataque = mod. de FOR + bônus de proficiência.');
}

function fixKael() {
  const c = findCharacter('Mato Verde');
  if (!c) return;
  // Resiliente (CON): +1 CON (14 -> 15 keeps the +2 mod) and CON save proficiency.
  const hasResilient = db.prepare("SELECT 1 FROM traits WHERE character_id=? AND category='feat' AND name='Resiliente (CON)'").get(c.id);
  if (hasResilient) {
    const con = db.prepare("SELECT id, score FROM abilities WHERE character_id=? AND code='CON'").get(c.id);
    if (con && con.score === 14) {
      db.prepare('UPDATE abilities SET score=15, modifier=2 WHERE id=?').run(con.id);
      console.log('[migration] Mato Verde: CON 14 -> 15 (Resiliente)');
    }
    db.prepare("UPDATE saves SET proficient=1 WHERE character_id=? AND ability_code='CON'").run(c.id);
  }
  recomputeProficiencyDerived(c);
  addTrait(c.id, COMBAT_WILD_SHAPE);
  fixDescription('traits', c.id, 'Conjuracao Druidica', 'prepara 6 magias/dia',
    'Conhece toda a lista de druida; prepara mod. de Sabedoria + nível de druida magias por dia (mínimo 1), trocando a cada descanso longo. Atributo: Sabedoria. Foco: Bordão.');
  fixDescription('resources', c.id, 'Forma Selvagem', 'a partir do 6o nivel isso muda',
    'Como uma acao bonus, voce pode assumir magicamente a forma de uma besta que ja tenha visto. Voce tem 2 usos, recuperados em um descanso curto ou longo. No Circulo da Lua o ND maximo e 1 ate o nivel 5; a partir do nivel 6 passa a ser nivel de druida / 3 (arredondado para baixo). Formas com deslocamento de natacao estao liberadas desde o nivel 4; formas com voo, so a partir do nivel 8. Voce mantem seu alinhamento, personalidade, INT/SAB/CAR e a capacidade de falar apenas se a forma permitir. Ganha os PV e Dados de Vida da besta; ao chegar a 0 PV na forma, volta a sua forma normal com os PV que tinha antes de se transformar (o dano excedente transborda). Pode permanecer transformado por horas iguais a metade do seu nivel de druida.');
}

function addGuideTraits() {
  for (const g of GUIDE_TRAITS) {
    const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get(g.klass, g.level);
    if (!row) continue;
    const steps = JSON.parse(row.steps_json);
    const step = steps.find((s) => s.type === 'info' && s.title === g.stepTitle);
    if (!step || step.trait) continue;
    step.trait = g.trait;
    db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(JSON.stringify(steps), row.id);
    console.log(`[migration] guide ${g.klass}/${g.level}: trait added to step "${g.stepTitle}"`);
  }
}

function run() {
  transaction(() => {
    fixBiorn();
    fixKael();
    addGuideTraits();
  });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = { run, EXTRA_ATTACK, AURA_OF_PROTECTION, RELENTLESS_AVENGER, COMBAT_WILD_SHAPE };
