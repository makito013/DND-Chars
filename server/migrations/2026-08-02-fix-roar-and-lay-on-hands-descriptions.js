// One-off, idempotent fix for two stale descriptions on Biorn (character id 1):
//
//   1) "Rugido Assustador" (race trait + resource) had a one-line/hardcoded
//      summary ("CD 13") baked from his stats at seed time. Bruno gave the
//      actual Leonin trait text (Wisdom save, DC = 8 + prof + CON mod, no
//      baked-in number) — replaces both the trait one-liner and the resource
//      description with it.
//
//   2) "Cura pelas Maos" (class trait + resource) described the pool as a
//      fixed number ("Reserva de 15 PV", "(nivel 3 = 15 PV)") from when Biorn
//      was level 3. He's level 4 now (pool is 20, tracked correctly in
//      resources.max/current — only the description text was stale) and will
//      keep leveling, so the description is rewritten as the formula (nivel x
//      5) instead of a number that goes stale on every level-up.
//
// Run with: node server/migrations/2026-08-02-fix-roar-and-lay-on-hands-descriptions.js
const { db, transaction } = require('../db');

const BIORN_ID = 1;

const ROAR_TEXT = 'Como uma ação bônus, você pode soltar um rugido especialmente ameaçador. '
  + 'Criaturas de sua escolha a até 3 metros de você que podem ouvi-lo devem ter sucesso em um '
  + 'teste de resistência de Sabedoria ou ficar com medo de você até o final de seu próximo turno. '
  + 'A CD do teste de resistência é igual a 8 + seu bônus de proficiência + seu modificador de '
  + 'Constituição. Depois de usar essa característica, você não pode usá-la novamente até terminar '
  + 'um descanso curto ou longo.';

const LAY_ON_HANDS_TRAIT_TEXT = 'Reserva de PV = nível de paladino x 5 (atualiza a cada level-up). '
  + 'Toque para curar ou gastar 5 PV para remover doença/veneno.';

const LAY_ON_HANDS_RESOURCE_TEXT = 'Você tem uma reserva de energia curativa que se renova a cada '
  + 'descanso longo, com um total de PV igual ao seu nível de paladino x 5. Como uma ação, você pode '
  + 'tocar uma criatura e distribuir PV dessa reserva para restaurar seus pontos de vida, até o máximo '
  + 'restante na reserva. Alternativamente, pode gastar 5 PV da reserva para curar o alvo de uma doença '
  + 'ou neutralizar um veneno que o afeta (esses 5 PV não restauram vida, só removem a condição). Não '
  + 'funciona em mortos-vivos nem construtos.';

const FIXES = [
  { table: 'traits', name: 'Rugido Assustador', description: ROAR_TEXT },
  { table: 'resources', name: 'Rugido Assustador (Leonin)', description: `Traço racial Leonin. ${ROAR_TEXT}` },
  { table: 'traits', name: 'Cura pelas Maos', description: LAY_ON_HANDS_TRAIT_TEXT },
  { table: 'resources', name: 'Cura pelas Maos', description: LAY_ON_HANDS_RESOURCE_TEXT },
];

function run() {
  transaction(() => {
    for (const { table, name, description } of FIXES) {
      const row = db.prepare(`SELECT id, description FROM ${table} WHERE character_id=? AND name=?`).get(BIORN_ID, name);
      if (!row) {
        console.log(`[migration] ${table} "${name}" not found, skipping.`);
        continue;
      }
      if (row.description === description) {
        console.log(`[migration] ${table} "${name}" already up to date, skipping.`);
        continue;
      }
      db.prepare(`UPDATE ${table} SET description=? WHERE id=?`).run(description, row.id);
      console.log(`[migration] ${table} "${name}": description updated.`);
    }
  });
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = { run };
