// Manual, idempotent migration.
// Run with: node --experimental-sqlite server/migrations/2026-10-25-druid-level6-guide-and-chain-mail.js
// (DB_PATH is honored by server/db.js, so it can be tested on a scratch copy first)
//
// WHY / WHAT:
//   1) The Druida level 6 guide was wrong: it offered an ASI/feat (druids get those at
//      4, 8, 12...), said flying forms unlock at 6 (swim unlocks at 4, fly only at 8),
//      suggested Giant Eagle, missed the extra 3rd-level slot, the extra prepared spell
//      and the Circle of the Moon "Primal Strike" feature. The whole row is replaced.
//   2) Biorn's armor item was "Cota de Aneis (Ring Mail), CA 14" while his AC (16) and
//      ac_source come from Chain Mail, which is what he really wears.
//   3) Kael's "Forma Selvagem (Circulo da Lua)" trait hard-coded "ND <= 1" (stale at
//      level 6) and said he returns "ileso" at 0 HP (excess damage carries over).
const { db, transaction } = require('../db');

const DRUIDA_6_TITLE = 'Nivel 6 — Ataque Primitivo e Formas de ND 2';

const PRIMAL_STRIKE = {
  category: 'subclass',
  name: 'Ataque Primitivo (Círculo da Lua)',
  description: `Seus ataques em forma de fera contam como mágicos para superar resistência e imunidade a ataques e dano não mágicos. O dano rolado não muda: o inimigo só deixa de cortar o dano pela metade (ou ignorá-lo) por ele ser "não mágico".

Exemplo de uso: lobisomens resistem a dano de armas comuns. Em forma de urso, suas garras agora causam dano cheio neles.`,
};

const DRUIDA_6_STEPS = [
  { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d8 + 2 (media +7).', average: 7, dice: '1d8+2' },
  { type: 'info', title: 'Formas Selvagens de ND 2', body: 'No Circulo da Lua, a partir do nivel 6 o ND maximo da Forma Selvagem passa a ser nivel de druida / 3 (arredondado para baixo), o que libera feras de ND 2. As outras restricoes continuam: formas que nadam ja estao liberadas desde o nivel 4, mas formas que voam so no nivel 8. Este nivel NAO tem Aumento de Atributo para druida (o proximo e no nivel 8).\n\nExemplo: em vez do Urso Pardo (ND 1), voce pode virar Urso Polar ou Tigre-dentes-de-sabre, com mais PV e dano. Na agua, o Plesiossauro e a melhor opcao.' },
  { type: 'info', title: 'Novas formas na lista', body: 'As feras de ND 2 passam a aparecer sozinhas na lista do botao Virar da Forma Selvagem, filtradas pelo seu nivel. O Urso Polar e o tanque, o Tigre-dentes-de-sabre causa mais dano quando consegue correr ate o alvo, e o Plesiossauro so vale a pena dentro da agua.\n\nExemplo: o combate comeca com o inimigo a uns 8 metros. Vire Tigre-dentes-de-sabre como acao bonus no turno seguinte, corra em linha reta e use o Bote para derruba-lo e morder de novo.' },
  { type: 'info', title: 'Ataque Primitivo', body: 'Seus ataques em forma de fera passam a contar como magicos para superar resistencia e imunidade a ataques e dano nao magicos. O dano rolado nao muda: so impede que o inimigo corte o dano pela metade (ou ignore) por ele ser "nao magico".\n\nExemplo: lobisomens resistem a dano de armas comuns. Em forma de urso, suas garras agora causam dano cheio neles.', trait: PRIMAL_STRIKE },
  { type: 'slots', title: 'Espacos de Magia', body: 'Ganha mais um espaco de 3o nivel.', slots: [{ level: 1, total: 4 }, { level: 2, total: 3 }, { level: 3, total: 3 }] },
  { type: 'spells', title: 'Nova Magia Preparada', body: 'Voce prepara mod. de Sabedoria + nivel de druida magias por dia, entao cabe uma magia a mais a partir de agora. Escolha uma da lista de druida, de qualquer nivel que voce ja consiga lancar.\n\nExemplo: Dissipar Magia acaba com uma magia inimiga ativa; Respirar na Agua deixa o grupo inteiro explorar debaixo d\'agua por 24 horas.', suggested: ['Dissipar Magia', 'Protecao contra Energia', 'Respirar na Agua'] },
  { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Anotei Ataque Primitivo', 'Formas de ND 2 na lista (sem voo ate o nivel 8)', 'Espacos: 4 de Nv1, 3 de Nv2 e 3 de Nv3', 'Escolhi a magia preparada extra'] },
];

const CHAIN_MAIL = {
  name: 'Cota de Malha (Chain Mail)',
  category: 'Armadura Pesada',
  stats: 'CA 16',
  description: 'Armadura pesada: CA 16 fixa, não soma Destreza. Exige FOR 13; abaixo disso perde 3m de deslocamento. Desvantagem em testes de Furtividade. Vestir leva 10 minutos e tirar leva 5, então não dá para colocar às pressas numa emboscada durante o descanso.',
};

const MOON_WILD_SHAPE_TRAIT = 'Vira fera como ação bônus, 2x por descanso curto ou longo. ND máximo: 1 até o nível 5 e nível de druida / 3 a partir do 6. Formas que nadam desde o nível 4, que voam só a partir do 8. Usa os PV da fera; ao chegar a 0 volta à forma normal e o dano que sobrar passa para você.';

function rewriteDruida6Guide() {
  const row = db.prepare("SELECT id, title, steps_json FROM levelup_guide WHERE klass='Druida' AND level=6").get();
  const json = JSON.stringify(DRUIDA_6_STEPS);
  if (!row) {
    db.prepare("INSERT INTO levelup_guide (klass,level,title,steps_json) VALUES ('Druida',6,?,?)").run(DRUIDA_6_TITLE, json);
    console.log('[migration] guide Druida/6 inserted');
    return;
  }
  if (row.steps_json === json && row.title === DRUIDA_6_TITLE) return;
  db.prepare('UPDATE levelup_guide SET title=?, steps_json=? WHERE id=?').run(DRUIDA_6_TITLE, json, row.id);
  console.log('[migration] guide Druida/6 rewritten');
}

function fixBiornArmor() {
  const c = db.prepare("SELECT id FROM characters WHERE name='Biorn Dorflex'").get();
  if (!c) return;
  const item = db.prepare("SELECT id FROM items WHERE character_id=? AND name='Cota de Aneis (Ring Mail)'").get(c.id);
  if (!item) return;
  db.prepare('UPDATE items SET name=?, category=?, stats=?, description=? WHERE id=?')
    .run(CHAIN_MAIL.name, CHAIN_MAIL.category, CHAIN_MAIL.stats, CHAIN_MAIL.description, item.id);
  console.log('[migration] Biorn: armor item is now Chain Mail');
}

function fixKaelWildShapeTrait() {
  const c = db.prepare("SELECT id FROM characters WHERE name='Mato Verde'").get();
  if (!c) return;
  const t = db.prepare("SELECT id, description FROM traits WHERE character_id=? AND name='Forma Selvagem (Circulo da Lua)'").get(c.id);
  if (!t || !t.description || !t.description.includes('ND <= 1')) return;
  db.prepare('UPDATE traits SET description=? WHERE id=?').run(MOON_WILD_SHAPE_TRAIT, t.id);
  console.log('[migration] Mato Verde: Wild Shape trait description fixed');
}

function run() {
  transaction(() => {
    rewriteDruida6Guide();
    fixBiornArmor();
    fixKaelWildShapeTrait();
  });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = { run, DRUIDA_6_TITLE, DRUIDA_6_STEPS, CHAIN_MAIL, MOON_WILD_SHAPE_TRAIT };
