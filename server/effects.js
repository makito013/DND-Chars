// Routes for a character's active effects and the "Usar" (cast) button:
//   POST   /characters/:id/cast           spend a slot / ritual / free use, start concentration and summons
//   POST   /characters/:id/wild-shape     transform (spends a Wild Shape use)
//   POST   /characters/:id/familiar       summon the Wild Companion familiar (spends a Wild Shape use)
//   PATCH  /characters/:id/effects/:eid   set the HP list of a beast effect (clamped to the beast max)
//   DELETE /characters/:id/effects/:eid   end an effect (ending concentration drops tied summons)
//   GET    /characters/:id/beast-options  beasts allowed for wild_shape | summon | familiar, each flagged `seen`
//   POST   /characters/:id/seen-beasts    mark a beast as seen (only seen beasts can be chosen)
// Every mutation runs in a transaction; a Fail becomes a 400 and rolls everything back.
const { db, transaction } = require('./db');
const { BEASTS, findBeast } = require('./beast_data');
const { parseCr, wildShapeLimits, canWildShape, conjureAnimalsOptions, SUMMON_SPELLS } = require('./rules/beasts');
const { SLOT_ACTIONS } = require('./rules/upcast');

const BEAST_MODES = ['wild_shape', 'summon', 'familiar'];

function byCrThenName(a, b) {
  return parseCr(a.cr) - parseCr(b.cr) || a.name.localeCompare(b.name, 'pt-BR');
}

// Wild Shape lists the strongest (combat) forms first.
function byCrDescThenName(a, b) {
  return parseCr(b.cr) - parseCr(a.cr) || a.name.localeCompare(b.name, 'pt-BR');
}

// Throwing a Fail aborts the surrounding transaction and becomes a 400 response.
class Fail extends Error {}
const fail = (msg) => { throw new Fail(msg); };

function insertEffect(charId, kind, source, beastKey, hp, tied) {
  db.prepare(`INSERT INTO active_effects (character_id, kind, source, beast_key, hp_json, tied_to_concentration)
    VALUES (?, ?, ?, ?, ?, ?)`).run(charId, kind, source, beastKey, hp ? JSON.stringify(hp) : null, tied ? 1 : 0);
}

function spendSlot(charId, level) {
  const row = db.prepare('SELECT id, total, used FROM spell_slots WHERE character_id=? AND level=?').get(charId, level);
  if (!row || row.used >= row.total) fail(`Sem espaço de magia de nível ${level} disponível.`);
  db.prepare('UPDATE spell_slots SET used=used+1 WHERE id=?').run(row.id);
}

function spendResource(charId, matcher, errMsg) {
  const res = db.prepare('SELECT id, name, current FROM resources WHERE character_id=?').all(charId)
    .find((r) => matcher(r.name) && r.current > 0);
  if (!res) fail(errMsg);
  db.prepare('UPDATE resources SET current=current-1 WHERE id=?').run(res.id);
}

function seenKeys(charId) {
  return new Set(db.prepare('SELECT beast_key FROM seen_beasts WHERE character_id=?').all(charId).map((r) => r.beast_key));
}

function requireSeen(charId, beast) {
  if (!seenKeys(charId).has(beast.key)) fail(`O personagem ainda não viu ${beast.name}. Marque "Já vi" na lista primeiro.`);
}

function dropConcentration(charId) {
  db.prepare("DELETE FROM active_effects WHERE character_id=? AND (kind='concentration' OR tied_to_concentration=1)").run(charId);
}

// Runs fn in a transaction; a Fail becomes a 400 with its message, then the full character is sent.
function mutate(res, id, sendChar, fn) {
  try {
    transaction(fn);
  } catch (e) {
    if (e instanceof Fail) return res.status(400).json({ error: e.message });
    throw e;
  }
  return sendChar(res, id);
}

function castSpell(id, body) {
  const ch = db.prepare('SELECT klass FROM characters WHERE id=?').get(id);
  const mode = body.mode || 'slot';
  if (!['slot', 'ritual', 'free'].includes(mode)) fail('Modo de conjuração inválido.');
  const slotLevel = Number.isInteger(body.slotLevel) ? body.slotLevel : null;

  if (body.action) {
    const action = (SLOT_ACTIONS[ch.klass] || []).find((a) => a.key === body.action);
    if (!action) fail('Este personagem não possui essa habilidade.');
    if (slotLevel == null || slotLevel < action.minLevel) fail('Informe um nível de espaço válido.');
    spendSlot(id, slotLevel);
    return;
  }

  const spell = db.prepare('SELECT * FROM spells WHERE id=? AND character_id=?').get(+body.spellId, id);
  if (!spell) fail('Magia não encontrada.');
  if (spell.level === 0) fail('Truques não gastam espaço');

  const effectiveLevel = mode === 'slot' ? slotLevel : spell.level;
  if (mode === 'slot') {
    if (slotLevel == null || slotLevel < spell.level) fail('Escolha um espaço de nível igual ou maior que o da magia.');
    spendSlot(id, slotLevel);
  } else if (mode === 'ritual') {
    if (!spell.ritual) fail('Esta magia não pode ser conjurada como ritual.');
  } else {
    spendResource(id, (n) => n.startsWith(`${spell.name} (`), 'Sem usos gratuitos desta magia.');
  }

  let summon = null;
  if (SUMMON_SPELLS[spell.name]) {
    const sm = body.summon || {};
    const beast = findBeast(sm.beastKey);
    if (!beast || beast.type !== 'besta' || beast.familiar) fail('Escolha uma fera válida para invocar.');
    const ok = conjureAnimalsOptions(effectiveLevel).some((o) => o.cr === beast.cr && o.count === sm.count);
    if (!ok) fail('Quantidade de feras inválida para o nível do espaço.');
    requireSeen(id, beast);
    summon = { beast, count: sm.count };
  }

  if (spell.concentration) {
    dropConcentration(id);
    insertEffect(id, 'concentration', spell.name, null, null, false);
  }
  if (summon) {
    insertEffect(id, 'summon', spell.name, summon.beast.key, Array(summon.count).fill(summon.beast.hp), true);
  }
}

module.exports = function registerEffects(api, { sendChar, ensureChar }) {
  api.post('/characters/:id/cast', (req, res) => {
    const id = +req.params.id;
    if (!ensureChar(id, res)) return;
    mutate(res, id, sendChar, () => castSpell(id, req.body || {}));
  });

  api.post('/characters/:id/wild-shape', (req, res) => {
    const id = +req.params.id;
    if (!ensureChar(id, res)) return;
    mutate(res, id, sendChar, () => {
      const ch = db.prepare('SELECT klass, level, subclass FROM characters WHERE id=?').get(id);
      if (ch.klass !== 'Druida' || ch.level < 2) fail('Só druidas a partir do nível 2 podem usar Forma Selvagem.');
      const beast = findBeast((req.body || {}).beastKey);
      if (!beast) fail('Fera não encontrada.');
      if (!canWildShape(beast, wildShapeLimits(ch.level, ch.subclass))) fail('Esta fera está acima do limite da sua Forma Selvagem.');
      requireSeen(id, beast);
      spendResource(id, (n) => n === 'Forma Selvagem', 'Sem usos de Forma Selvagem.');
      db.prepare("DELETE FROM active_effects WHERE character_id=? AND kind='wild_shape'").run(id);
      insertEffect(id, 'wild_shape', 'Forma Selvagem', beast.key, [beast.hp], false);
    });
  });

  api.post('/characters/:id/familiar', (req, res) => {
    const id = +req.params.id;
    if (!ensureChar(id, res)) return;
    mutate(res, id, sendChar, () => {
      const hasTrait = db.prepare('SELECT name FROM traits WHERE character_id=?').all(id)
        .some((t) => t.name.startsWith('Companheiro Selvagem'));
      if (!hasTrait) fail('Este personagem não possui Companheiro Selvagem.');
      const beast = findBeast((req.body || {}).beastKey);
      if (!beast || !beast.familiar) fail('Esta fera não pode ser familiar.');
      requireSeen(id, beast);
      spendResource(id, (n) => n === 'Forma Selvagem', 'Sem usos de Forma Selvagem.');
      db.prepare("DELETE FROM active_effects WHERE character_id=? AND kind='familiar'").run(id);
      insertEffect(id, 'familiar', 'Companheiro Selvagem', beast.key, [beast.hp], false);
    });
  });

  api.patch('/characters/:id/effects/:effectId', (req, res) => {
    const id = +req.params.id;
    if (!ensureChar(id, res)) return;
    const eff = db.prepare('SELECT * FROM active_effects WHERE id=? AND character_id=?').get(+req.params.effectId, id);
    if (!eff) return res.status(404).json({ error: 'Efeito não encontrado' });
    mutate(res, id, sendChar, () => {
      const beast = eff.beast_key && findBeast(eff.beast_key);
      const saved = eff.hp_json ? JSON.parse(eff.hp_json) : null;
      const hp = (req.body || {}).hp;
      if (!beast || !saved) fail('Este efeito não tem vida para ajustar.');
      if (!Array.isArray(hp) || hp.length !== saved.length || !hp.every((v) => Number.isInteger(v))) {
        fail('Lista de PV inválida.');
      }
      const clamped = hp.map((v) => Math.max(0, Math.min(beast.hp, v)));
      db.prepare('UPDATE active_effects SET hp_json=? WHERE id=?').run(JSON.stringify(clamped), eff.id);
    });
  });

  api.delete('/characters/:id/effects/:effectId', (req, res) => {
    const id = +req.params.id;
    if (!ensureChar(id, res)) return;
    const eff = db.prepare('SELECT * FROM active_effects WHERE id=? AND character_id=?').get(+req.params.effectId, id);
    if (!eff) return res.status(404).json({ error: 'Efeito não encontrado' });
    mutate(res, id, sendChar, () => {
      if (eff.kind === 'concentration' || (eff.kind === 'summon' && eff.tied_to_concentration)) {
        dropConcentration(id);
      } else {
        db.prepare('DELETE FROM active_effects WHERE id=?').run(eff.id);
      }
    });
  });

  // GET /api/characters/:id/beast-options?mode=wild_shape|summon|familiar&cr=<cr>
  api.get('/characters/:id/beast-options', (req, res) => {
    const id = +req.params.id;
    const mode = String(req.query.mode || '');
    if (!BEAST_MODES.includes(mode)) {
      return res.status(400).json({ error: 'Modo inválido. Use wild_shape, summon ou familiar.' });
    }
    if (!ensureChar(id, res)) return;
    const ch = db.prepare('SELECT klass, level, subclass FROM characters WHERE id=?').get(id);

    let list;
    if (mode === 'wild_shape') {
      if (ch.klass !== 'Druida') {
        return res.status(400).json({ error: 'Só druidas podem usar Forma Selvagem.' });
      }
      const limits = wildShapeLimits(ch.level, ch.subclass);
      list = BEASTS.filter((b) => canWildShape(b, limits));
    } else if (mode === 'summon') {
      const cr = req.query.cr != null ? String(req.query.cr) : '';
      if (!cr) return res.status(400).json({ error: 'Informe o ND (cr) das feras a invocar.' });
      list = BEASTS.filter((b) => b.type === 'besta' && b.cr === cr && b.familiar === false);
    } else {
      list = BEASTS.filter((b) => b.familiar === true);
    }
    const seen = seenKeys(id);
    res.json([...list].sort(mode === 'wild_shape' ? byCrDescThenName : byCrThenName)
      .map((b) => ({ ...b, seen: seen.has(b.key) })));
  });

  api.post('/characters/:id/seen-beasts', (req, res) => {
    const id = +req.params.id;
    if (!ensureChar(id, res)) return;
    mutate(res, id, sendChar, () => {
      const beast = findBeast((req.body || {}).beastKey);
      if (!beast) fail('Fera não encontrada.');
      db.prepare('INSERT OR IGNORE INTO seen_beasts (character_id, beast_key) VALUES (?, ?)').run(id, beast.key);
    });
  });
};
