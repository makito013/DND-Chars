// Manual, idempotent migration for the `levelup_guide` table.
// Run with: node server/migrations/2026-08-02-levelup-guide-fixes.js
// (optionally set DB_PATH to point at a different .db file, e.g. a scratch copy)
//
// Fixes three content bugs found while reviewing the level-up guide data:
//
//   1) Paladino level 4 was missing the Oath spell suggestions and the
//      "Cura pelas Maos" resource bump that every later Paladino level step
//      (5, 6, 7, 8) already applies. Adds both steps, preserving everything
//      already on the row.
//
//   2) Paladino level 4's checklist step still had generic wording
//      ("Atualizei magias preparadas") even after fix (1) above added real
//      spells/resource steps. Every level 5-8 checklist spells out the exact
//      expected resource value (e.g. "Cura pelas Maos = 25") — level 4 now
//      does the same ("Cura pelas Maos = 20") plus a line about the Oath
//      spell choice. Reviewer follow-up from the Fase 1 review.
//
//   3) Druida level 4 had two steps quoting contradictory prepared-spell
//      counts (6 vs 7 magias/dia). Confirmed correct value is 8
//      (Sabedoria mod +4 + full druid level 4, not half-level). Fixes just
//      the two sentences that state the wrong number; everything else on
//      the row is untouched.
//
// All fixes are safe to re-run: each one checks whether it was already
// applied before mutating steps_json, so running this script twice (or
// against a DB that already has the fix) is a no-op. Fix (2) checks the
// checklist content independently of fix (1)'s spells/resource-step check,
// since a DB can have (1) applied while still missing (2).
const { db, transaction } = require('../db');

function fixPaladinoLevel4() {
  const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get('Paladino', 4);
  if (!row) {
    console.log('[migration] Paladino/4 row not found, skipping.');
    return;
  }
  const steps = JSON.parse(row.steps_json);

  const hasSpellsStep = steps.some(s => s.type === 'spells' && s.title === 'Novas Magias do Juramento');
  const hasResourceStep = steps.some(s => s.type === 'resource' && s.resourceName === 'Cura pelas Maos' && s.max === 20);

  if (hasSpellsStep && hasResourceStep) {
    console.log('[migration] Paladino/4 already fixed, skipping.');
    return;
  }

  const newSteps = [];
  if (!hasSpellsStep) {
    newSteps.push({
      type: 'spells',
      title: 'Novas Magias do Juramento',
      body: 'Seu Juramento da Vinganca abre novas opcoes de magia neste nivel. Escolha as que fizerem mais sentido para a sua mesa:',
      suggested: ['Bencao', 'Escudo da Fe', 'Favor Divino'],
    });
  }
  if (!hasResourceStep) {
    newSteps.push({
      type: 'resource',
      title: 'Cura pelas Maos',
      body: 'Atualiza a reserva para 20 PV (Nivel x 5).',
      resourceName: 'Cura pelas Maos',
      max: 20,
    });
  }

  // Insert right before the checklist step (or at the end if there is none),
  // matching where these step types sit on every other configured level.
  const checklistIdx = steps.findIndex(s => s.type === 'checklist');
  const insertAt = checklistIdx === -1 ? steps.length : checklistIdx;
  const updated = [...steps.slice(0, insertAt), ...newSteps, ...steps.slice(insertAt)];

  db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(JSON.stringify(updated), row.id);
  console.log(`[migration] Paladino/4 updated (+${newSteps.length} step(s)).`);
}

// Reviewer follow-up: the level 5-8 Paladino checklist steps all spell out the
// exact resource value they expect (e.g. "Cura pelas Maos = 25"), but level 4's
// checklist kept the generic "Atualizei magias preparadas" line even after
// fixPaladinoLevel4() above added the spells/resource steps. This adds the
// missing explicit items to the checklist.
//
// Idempotency note: this checks the CHECKLIST content specifically, not the
// presence of the spells/resource steps (fixPaladinoLevel4's check above would
// already report "no-op" for a DB that has those steps but still has the old
// generic checklist wording) — so this needs its own independent check.
function fixPaladinoLevel4Checklist() {
  const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get('Paladino', 4);
  if (!row) {
    console.log('[migration] Paladino/4 row not found (checklist fix), skipping.');
    return;
  }
  const steps = JSON.parse(row.steps_json);
  const checklistIdx = steps.findIndex(s => s.type === 'checklist');
  if (checklistIdx === -1) {
    console.log('[migration] Paladino/4 has no checklist step, skipping checklist fix.');
    return;
  }

  const checklist = steps[checklistIdx];
  const RESOURCE_ITEM = 'Cura pelas Maos = 20';
  if (checklist.items.includes(RESOURCE_ITEM)) {
    console.log('[migration] Paladino/4 checklist already mentions Cura pelas Maos = 20, skipping.');
    return;
  }

  const GENERIC_ITEM = 'Atualizei magias preparadas';
  const SPELL_CHOICE_ITEM = 'Escolhi nova magia do Juramento (Bencao / Escudo da Fe / Favor Divino)';
  const extraItems = [SPELL_CHOICE_ITEM, RESOURCE_ITEM];

  const newItems = checklist.items.includes(GENERIC_ITEM)
    ? checklist.items.flatMap(it => (it === GENERIC_ITEM ? [GENERIC_ITEM, ...extraItems] : [it]))
    : [...checklist.items, ...extraItems];

  const updatedSteps = steps.map((s, i) => (i === checklistIdx ? { ...s, items: newItems } : s));
  db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(JSON.stringify(updatedSteps), row.id);
  console.log('[migration] Paladino/4 checklist updated with spell choice + Cura pelas Maos = 20.');
}

function fixDruidaLevel4() {
  const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get('Druida', 4);
  if (!row) {
    console.log('[migration] Druida/4 row not found, skipping.');
    return;
  }
  const steps = JSON.parse(row.steps_json);

  const OLD_CHOICE_FRAGMENT = 'prepara 7 magias/dia';
  const NEW_CHOICE_FRAGMENT = 'prepara 8 magias/dia';
  const OLD_INFO_BODY = 'Se SAB subiu para +4: prepara SAB(4) + metade do nivel (2) = 6... na verdade ate 7 magias/dia (guia usa SAB + nivel). Espacos: 4 de Nv1, 3 de Nv2.';
  const NEW_INFO_BODY = 'Se SAB subiu para +4: prepara SAB(4) + nivel (4) = 8 magias/dia. Espacos: 4 de Nv1, 3 de Nv2.';

  let changed = false;
  const updated = steps.map((s) => {
    if (s.type === 'choice' && typeof s.body === 'string' && s.body.includes(OLD_CHOICE_FRAGMENT)) {
      changed = true;
      return { ...s, body: s.body.replace(OLD_CHOICE_FRAGMENT, NEW_CHOICE_FRAGMENT) };
    }
    if (s.type === 'info' && s.title === 'Magias Preparadas' && s.body === OLD_INFO_BODY) {
      changed = true;
      return { ...s, body: NEW_INFO_BODY };
    }
    return s;
  });

  if (!changed) {
    console.log('[migration] Druida/4 already fixed, skipping.');
    return;
  }

  db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(JSON.stringify(updated), row.id);
  console.log('[migration] Druida/4 updated.');
}

// Bruno feedback (2026-08-02, apos rodar o level-up de verdade): o guia do
// Druida/4 so tinha um passo de "Truque Extra" (1 cantrip a mais). A conta do
// passo `info` ja dizia "prepara SAB(4)+nivel(4)=8 magias/dia" (subiu de 7 em
// nivel 3 para 8), mas nao havia NENHUM passo pra escolher essa magia de
// nivel a mais — o jogador so tinha o botao "Trocar" (troca 1 por 1) fora do
// wizard, sem jeito de ADICIONAR. Corrige adicionando um segundo passo
// `spells` (escolha livre, mesmo padrao do Paladino/4) logo apos o truque
// extra, para a magia "de nivel" que a capacidade nova libera.
function fixDruidaLevel4MissingSpellStep() {
  const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get('Druida', 4);
  if (!row) {
    console.log('[migration] Druida/4 row not found (missing spell step fix), skipping.');
    return;
  }
  const steps = JSON.parse(row.steps_json);
  const NEW_STEP_TITLE = 'Nova Magia Preparada';

  if (steps.some(s => s.type === 'spells' && s.title === NEW_STEP_TITLE)) {
    console.log('[migration] Druida/4 already has the extra spell step, skipping.');
    return;
  }

  const newStep = {
    type: 'spells',
    title: NEW_STEP_TITLE,
    body: 'Sua capacidade de magias preparadas subiu para 8. Escolha uma magia nova de nivel 1 ou 2 da lista de druida:',
    suggested: ['Raio Lunar', 'Restauracao Menor', 'Esfera Flamejante'],
  };

  // Insere logo apos o passo de truque extra (ou apos o primeiro passo
  // `spells` encontrado, se a ordem mudar no futuro); no fallback, antes do
  // checklist — mesma logica de posicionamento usada no fix do Paladino/4.
  const trickIdx = steps.findIndex(s => s.type === 'spells');
  let insertAt;
  if (trickIdx !== -1) insertAt = trickIdx + 1;
  else {
    const checklistIdx = steps.findIndex(s => s.type === 'checklist');
    insertAt = checklistIdx === -1 ? steps.length : checklistIdx;
  }
  const updated = [...steps.slice(0, insertAt), newStep, ...steps.slice(insertAt)];

  const checklistIdx2 = updated.findIndex(s => s.type === 'checklist');
  const CHECKLIST_ITEM = 'Escolhi nova magia preparada';
  if (checklistIdx2 !== -1 && !updated[checklistIdx2].items.includes(CHECKLIST_ITEM)) {
    updated[checklistIdx2] = { ...updated[checklistIdx2], items: [...updated[checklistIdx2].items, CHECKLIST_ITEM] };
  }

  db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(JSON.stringify(updated), row.id);
  console.log('[migration] Druida/4 updated (+1 spell step for the prepared-count increase).');
}

function run() {
  transaction(() => {
    fixPaladinoLevel4();
    fixPaladinoLevel4Checklist();
    fixDruidaLevel4();
    fixDruidaLevel4MissingSpellStep();
  });
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = {
  run,
  fixPaladinoLevel4,
  fixPaladinoLevel4Checklist,
  fixDruidaLevel4,
  fixDruidaLevel4MissingSpellStep,
};
