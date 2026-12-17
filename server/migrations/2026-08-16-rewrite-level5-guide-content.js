// Manual, idempotent migration for the `levelup_guide` table (level 5 rows).
// Run with: node --experimental-sqlite server/migrations/2026-08-16-rewrite-level5-guide-content.js
// (optionally set DB_PATH — already supported by server/db.js — to point at a
// different .db file, e.g. a scratch copy, before touching the real game DB)
//
// WHAT: rewrites the prose (`body`) of the level 5 guide steps for Paladino and
// Druida, plus the `name`/`description` of the four Druida level 3 spell options.
//
// WHY:
//   1) The old texts were written as terse reminders for someone who already
//      knows 5e. Bruno is learning the rules through this guide, so every step
//      now gets 2-4 plain sentences followed by a concrete "Exemplo: " block
//      (separated by a blank line; the UI renders with `white-space: pre-wrap`,
//      see client/src/styles.css).
//
//   2) The old texts hard-coded DERIVED numbers ("CD de magia (agora 13+)",
//      "Cura pelas Maos passa a 25 PV"). Those silently go stale whenever an
//      ability score or the class level changes. Every derived value is now
//      written as a spelled-out formula instead (e.g. "8 + bonus de
//      proficiencia + mod. de Carisma", "nivel de paladino x 5").
//
//   3) Two of the four Druida level 3 spell options had names that do NOT exist
//      in `spell_catalog` ("Raio de Trovao (Call Lightning)" and "Ventos
//      Protetores"). spellStepSuggestedNames() in
//      client/src/components/LevelUpWizard.jsx matches by EXACT string against
//      spell_catalog.name to highlight the suggested spell, so those two failed
//      silently. Renamed to the catalog names "Relampago Convocado (Call
//      Lightning)" and "Muralha de Vento". Two descriptions were also plain
//      wrong versus the catalog data (Crescimento de Vegetacao: area/duration;
//      Ventos Protetores: described an effect that is not the real spell).
//
// SCOPE (deliberately narrow):
//   - Only `body` of `info`/`spells`/`resource` steps, and `name`/`description`
//     of the Druida spell entries.
//   - `checklist.items` are NOT touched: they are string anchors matched by
//     other code/migrations. This leaves a known, intentional inconsistency —
//     the Paladino resource body now states the formula while the checklist
//     still reads "Cura pelas Maos = 25". Data over prose: the checklist is a
//     match anchor, not explanatory text.
//   - `hp`, `slots` and `resource.max` are data, not prose, and are untouched.
//   - Step `title`s are untouched ("Bonus de Proficiencia sobe (+2 -> +3)" is a
//     progression fact, not a derived value).
//
// IDEMPOTENCY: the usual "does the step exist?" guard used by the 2026-08-02
// migration does NOT work here — these steps always exist, so such a check
// would always be true and the migration would be a permanent no-op. Instead
// each fix uses a sentinel taken from the NEW text:
//   - Paladino: PER STEP, whether that step's own body already contains the
//     literal "Exemplo: " marker (only the new prose has it). It is deliberately
//     per step and not a single early return for the whole row: a row-wide guard
//     made the migration blind to a step that was missed on the first pass (the
//     "Novas Magias do Juramento (automaticas)" spells step), because the two
//     already-rewritten `info` steps kept the guard permanently true.
//   - Druida: the corrected catalog spell name 'Muralha de Vento' present in
//     the spells step (the old data had 'Ventos Protetores').
// On top of that, both fixes also short-circuit when the re-serialized array is
// byte-identical to the stored one, so a second run is a no-op by construction
// even if a sentinel is ever mis-chosen.
const { db, transaction } = require('../db');

// ---------------------------------------------------------------------------
// Paladino level 5
// ---------------------------------------------------------------------------
const PALADINO_PROFICIENCY_BODY = [
  'Seu bonus de proficiencia subiu de +2 para +3. Ele entra em TUDO em que voce e proficiente: ataques corpo a corpo, ataques a distancia, ataque com magia, salvaguardas proficientes e pericias proficientes. A CD das suas magias usa a mesma conta: 8 + bonus de proficiencia + mod. de Carisma.',
  '',
  'Exemplo: um ataque de espada que antes somava +2 de proficiencia agora soma +3, e o mesmo vale para cada pericia marcada como proficiente na ficha. Refaca essas contas linha por linha antes de seguir para o proximo passo.',
].join('\n');

const PALADINO_EXTRA_ATTACK_BODY = [
  'Quando voce usa a acao Atacar no seu turno, agora faz DOIS ataques em vez de um. Isso vale so para a acao Atacar: nao multiplica ataques de oportunidade nem ataques bonus vindos de outras fontes. Destruicao Divina pode ser aplicada em qualquer acerto com arma que cause dano, e cada uso gasta 1 espaco de magia — o limite real e quantos espacos voce ainda tem, nao quantos ataques fez.',
  '',
  'Exemplo: voce ataca duas vezes e acerta as duas. Pode gastar 1 espaco para aplicar Destruicao Divina no primeiro acerto e mais 1 no segundo, mas ai ja foram dois dos seus espacos do dia.',
].join('\n');

// The `spells` array of this step is NOT touched: it carries `always_prepared`
// / `prepared` flags that POST /levelup acts on. Prose only.
const PALADINO_OATH_SPELLS_BODY = [
  'Estas magias sao sempre preparadas: elas nao ocupam vaga no seu limite diario de magias preparadas. Diferente das magias normais, que voce escolhe e troca a cada descanso longo, estas ficam fixas na ficha por causa do Juramento da Vinganca. Para lancar basta ter um espaco de magia livre do nivel delas ou maior.',
  '',
  'Exemplo: o alvo principal e um humanoide — voce gasta um espaco de 2o nivel em Imobilizar Pessoa sem ter usado nenhuma escolha de magia preparada nela, e guarda Passo Nebuloso para escapar de um cerco com a acao bonus.',
].join('\n');

const PALADINO_LAY_ON_HANDS_BODY = [
  'A reserva de Cura pelas Maos vale sempre nivel de paladino x 5 pontos de vida, e ela so recarrega em um descanso longo. Voce gasta pontos dessa reserva tocando um alvo, na quantidade que quiser, ate zerar.',
  '',
  'Exemplo: refaca a conta com o seu nivel novo e anote o total. Se voce curar 12 pontos numa luta, o que sobrar continua disponivel ate o proximo descanso longo.',
].join('\n');

function rewriteLevel5Paladino() {
  const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get('Paladino', 5);
  if (!row) {
    console.log('[migration] Paladino/5 row not found, skipping.');
    return;
  }
  const steps = JSON.parse(row.steps_json);

  // Sentinel from the NEW text, checked PER STEP (see IDEMPOTENCY note in the
  // header): a step is left alone once its own body carries the "Exemplo: " marker.
  const pending = (s) => typeof s.body === 'string' && !s.body.includes('Exemplo: ');

  const updated = steps.map((s) => {
    if (s.type === 'info' && s.title === 'Bonus de Proficiencia sobe (+2 -> +3)' && pending(s)) {
      return { ...s, body: PALADINO_PROFICIENCY_BODY };
    }
    if (s.type === 'info' && s.title === 'Ataque Extra' && pending(s)) {
      return { ...s, body: PALADINO_EXTRA_ATTACK_BODY };
    }
    if (s.type === 'spells' && s.title === 'Novas Magias do Juramento (automaticas)' && pending(s)) {
      // `spells` intentionally untouched — prose only.
      return { ...s, body: PALADINO_OATH_SPELLS_BODY };
    }
    if (s.type === 'resource' && s.resourceName === 'Cura pelas Maos' && pending(s)) {
      return { ...s, body: PALADINO_LAY_ON_HANDS_BODY };
    }
    return s;
  });

  const json = JSON.stringify(updated);
  if (json === row.steps_json) {
    console.log('[migration] Paladino/5 content unchanged, skipping.');
    return;
  }
  db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(json, row.id);
  console.log('[migration] Paladino/5 prose rewritten (proficiency, extra attack, oath spells, lay on hands).');
}

// ---------------------------------------------------------------------------
// Druida level 5
// ---------------------------------------------------------------------------
const DRUIDA_PROFICIENCY_BODY = [
  'Seu bonus de proficiencia subiu de +2 para +3 e entra em TUDO em que voce e proficiente: ataques, salvaguardas proficientes e pericias proficientes. A CD das suas magias usa a conta 8 + bonus de proficiencia + mod. de Sabedoria, e o bonus de ataque com magia e bonus de proficiencia + mod. de Sabedoria.',
  '',
  'Exemplo: uma pericia proficiente que somava +2 de proficiencia agora soma +3. Refaca a CD e o ataque magico da ficha usando as formulas acima, em vez de copiar o numero antigo.',
].join('\n');

const DRUIDA_LEVEL3_SPELLS_BODY = [
  'Voce desbloqueou magias de 3o nivel. O druida nao "aprende" uma lista fixa: ele prepara magias a cada descanso longo, na quantidade mod. de Sabedoria + nivel de druida, escolhendo da lista inteira da classe. Marque abaixo as que quiser deixar anotadas na ficha como suas opcoes de 3o nivel — o recomendado e comecar com pelo menos 2.',
  '',
  'Exemplo: voce prepara Relampago Convocado hoje e a sessao vira uma exploracao sem combate. No proximo descanso longo voce troca por Crescimento de Vegetacao sem perder nada — as duas continuam disponiveis para preparar.',
].join('\n');

// Names and descriptions checked against server/spell_catalog_data.js so that
// spellStepSuggestedNames() in the wizard matches spell_catalog.name exactly.
const DRUIDA_LEVEL3_SPELLS = [
  {
    name: 'Relampago Convocado (Call Lightning)',
    level: 3,
    school: 'Conjuracao',
    concentration: true,
    description: 'Cria uma nuvem de tempestade; como acao, invoca um raio de 3d10 Eletrico numa coluna (teste de Destreza reduz a metade), repetivel a cada turno. Concentracao, ate 10 minutos.',
  },
  {
    name: 'Invocar Animais',
    level: 3,
    school: 'Conjuracao',
    concentration: true,
    description: 'Convoca feras feericas que obedecem seus comandos: 8 de ND 1/4, 4 de ND 1/2, 2 de ND 1 ou 1 de ND 2. Concentracao, ate 1 hora.',
  },
  {
    name: 'Crescimento de Vegetacao',
    level: 3,
    school: 'Transmutacao',
    description: 'Instantanea, sem concentracao: faz plantas crescerem numa area de 30m, que vira terreno dificil, ou enriquece meio quilometro de terra por 1 ano.',
  },
  {
    name: 'Muralha de Vento',
    level: 3,
    school: 'Evocacao',
    concentration: true,
    description: 'Parede de vento forte de ate 15m: quem atravessa faz teste de Forca ou sofre 3d8 Concussao, e projeteis pequenos disparados a distancia sao desviados. Concentracao, ate 1 minuto.',
  },
];

function rewriteLevel5Druida() {
  const row = db.prepare('SELECT id, steps_json FROM levelup_guide WHERE klass=? AND level=?').get('Druida', 5);
  if (!row) {
    console.log('[migration] Druida/5 row not found, skipping.');
    return;
  }
  const steps = JSON.parse(row.steps_json);

  // Sentinel from the NEW data: the corrected catalog spell name.
  const alreadyRewritten = steps.some(
    (s) => Array.isArray(s.spells) && s.spells.some((sp) => sp.name === 'Muralha de Vento'),
  );
  if (alreadyRewritten) {
    console.log('[migration] Druida/5 already rewritten, skipping.');
    return;
  }

  const updated = steps.map((s) => {
    if (s.type === 'info' && s.title === 'Bonus de Proficiencia +3') {
      return { ...s, body: DRUIDA_PROFICIENCY_BODY };
    }
    if (s.type === 'spells' && s.title === 'Magias de Nivel 3 desbloqueadas') {
      return { ...s, body: DRUIDA_LEVEL3_SPELLS_BODY, spells: DRUIDA_LEVEL3_SPELLS };
    }
    return s;
  });

  const json = JSON.stringify(updated);
  if (json === row.steps_json) {
    console.log('[migration] Druida/5 content unchanged, skipping.');
    return;
  }
  db.prepare('UPDATE levelup_guide SET steps_json=? WHERE id=?').run(json, row.id);
  console.log('[migration] Druida/5 prose + level 3 spell names/descriptions rewritten.');
}

function run() {
  transaction(() => {
    rewriteLevel5Paladino();
    rewriteLevel5Druida();
  });
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = {
  run,
  rewriteLevel5Paladino,
  rewriteLevel5Druida,
  PALADINO_OATH_SPELLS_BODY,
};
