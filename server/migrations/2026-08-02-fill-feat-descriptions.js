// One-off, idempotent fix for the two feat traits created by
// 2026-08-02-backfill-real-levelup-choices.js with the generic placeholder
// description ("Talento escolhido no level-up.") instead of the feat's actual
// rules text. LevelUpWizard.jsx now looks up a full description (with a usage
// example) from a FEAT_DESCRIPTIONS table for future level-ups — this backfills
// the same text for the two traits that already exist.
//
// Run with: node server/migrations/2026-08-02-fill-feat-descriptions.js
const { db, transaction } = require('../db');

const DESCRIPTIONS = {
  'Great Weapon Master (+10 dano)': `Você luta com armas corpo a corpo pesadas com força bruta, abrindo mão de precisão em troca de dano:
- Golpe pesado: ao tirar um crítico ou reduzir uma criatura a 0 PV com uma arma corpo a corpo, você pode fazer um ataque corpo a corpo adicional como ação bônus.
- -5/+10: antes de rolar uma jogada de ataque corpo a corpo com uma arma à qual é proficiente, você pode escolher sofrer -5 nessa jogada; se acertar, o dano recebe +10.

Exemplo de uso: com machado grande e FOR alta (ataque normal +7, dano 1d12+4), ativar o -5/+10 vira +2 para acertar e 1d12+14 de dano se acertar. Compensa contra CA baixa/média ou quando já há vantagem; contra CA alta, melhor atacar normal.`,

  'Resiliente (CON)': `Escolha uma característica. Você ganha:
- +1 nessa característica (até o máximo de 20).
- Proficiência em testes de resistência com essa característica.

Exemplo de uso: escolhendo Constituição, o atributo sobe em 1 e a salvaguarda de Constituição passa a contar com o bônus de proficiência — importante para não perder a concentração em magias ao sofrer dano.`,
};

function run() {
  transaction(() => {
    for (const [name, description] of Object.entries(DESCRIPTIONS)) {
      const row = db.prepare("SELECT id, description FROM traits WHERE category='feat' AND name=?").get(name);
      if (!row) {
        console.log(`[migration] feat trait "${name}" not found, skipping.`);
        continue;
      }
      if (row.description !== 'Talento escolhido no level-up.') {
        console.log(`[migration] feat trait "${name}" already has a custom description, skipping.`);
        continue;
      }
      db.prepare('UPDATE traits SET description=? WHERE id=?').run(description, row.id);
      console.log(`[migration] feat trait "${name}": description filled in.`);
    }
  });
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = { run };
