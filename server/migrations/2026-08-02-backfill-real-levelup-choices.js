// One-off, idempotent backfill for the two characters that already went
// through the real level-up (3 -> 4) before the fixes in
// 2026-08-02-levelup-guide-fixes.js existed:
//
//   1) Both characters chose a named Talento in the level-up wizard, but at
//      the time the wizard only recorded that choice as free text in the
//      session notes (lore.notes) — it never became a Traits & Characteristics
//      entry (category 'feat'), even though the UI already has a "Talento"
//      section for exactly this. Backfills the two choices as proper traits.
//      (server.js's POST /levelup now does this automatically going forward.)
//
//   2) Mato Verde/Kael's prepared-spell capacity went from 7 to 8 at level 4,
//      but the level 4 guide only had a step for an extra cantrip — no step
//      to pick the extra leveled spell (fixed for future level-ups in
//      2026-08-02-levelup-guide-fixes.js's fixDruidaLevel4MissingSpellStep).
//      Bruno asked to just pick a good one and add it now: "Raio Lunar"
//      (Moonbeam) — level 2 damage spell, thematically fits Circulo da Lua.
//
// Run with: node server/migrations/2026-08-02-backfill-real-levelup-choices.js
const { db, transaction } = require('../db');

function backfillFeatTrait(characterId, featName, description) {
  const already = db.prepare("SELECT id FROM traits WHERE character_id=? AND category='feat' AND name=?").get(characterId, featName);
  if (already) {
    console.log(`[migration] character ${characterId} already has feat trait "${featName}", skipping.`);
    return;
  }
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM traits WHERE character_id=?').get(characterId).s;
  db.prepare("INSERT INTO traits (character_id,category,name,description,sort_order) VALUES (?,'feat',?,?,?)")
    .run(characterId, featName, description, maxSort + 1);
  console.log(`[migration] character ${characterId}: added feat trait "${featName}".`);
}

function backfillKaelExtraSpell() {
  const KAEL_ID = 2;
  const SPELL_NAME = 'Raio Lunar';
  const already = db.prepare('SELECT id FROM spells WHERE character_id=? AND name=?').get(KAEL_ID, SPELL_NAME);
  if (already) {
    console.log(`[migration] Kael already knows "${SPELL_NAME}", skipping.`);
    return;
  }
  const cat = db.prepare("SELECT * FROM spell_catalog WHERE klass='Druida' AND name=?").get(SPELL_NAME);
  if (!cat) {
    console.log(`[migration] "${SPELL_NAME}" not found in spell_catalog, skipping.`);
    return;
  }
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM spells WHERE character_id=?').get(KAEL_ID).s;
  db.prepare(`INSERT INTO spells
      (character_id,name,level,school,casting_time,range,components,duration,concentration,ritual,save_dc,description,known,prepared,always_prepared,sort_order)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,1,0,?)`)
    .run(KAEL_ID, cat.name, cat.level, cat.school, cat.casting_time, cat.range, cat.components, cat.duration,
      cat.concentration ? 1 : 0, cat.ritual ? 1 : 0, cat.save_dc, cat.description, maxSort + 1);
  console.log(`[migration] Kael: added "${SPELL_NAME}" to fill the level 4 prepared-spell capacity.`);
}

function run() {
  transaction(() => {
    backfillFeatTrait(1, 'Great Weapon Master (+10 dano)', 'Talento escolhido no level-up.');
    backfillFeatTrait(2, 'Resiliente (CON)', 'Talento escolhido no level-up.');
    backfillKaelExtraSpell();
  });
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = { run, backfillFeatTrait, backfillKaelExtraSpell };
