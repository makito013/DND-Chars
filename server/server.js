// Servidor Express: API REST + serve o build do frontend (client/dist).
// Escuta em 0.0.0.0 (todas as interfaces) para ser acessivel na LAN.
const path = require('path');
const fs = require('fs');
const os = require('os');
const express = require('express');
const { db, initSchema, transaction } = require('./db');
const { listCharacters, getCharacter, getGuideMeta } = require('./repo');
const { describeLevels } = require('./rules/upcast');

const MAX_SPELL_LEVEL = 9;

initSchema();

const app = express();
app.use(express.json());

// ---- helper: responde erro ou 404 ---------------------------------------
const api = express.Router();
function sendChar(res, id) {
  const c = getCharacter(id);
  if (!c) return res.status(404).json({ error: 'Personagem nao encontrado' });
  return res.json(c);
}
function ensureChar(id, res) {
  const c = db.prepare('SELECT id FROM characters WHERE id=?').get(id);
  if (!c) { res.status(404).json({ error: 'Personagem nao encontrado' }); return false; }
  return true;
}
const clampInt = (v, def = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
};

// ---- Personagens ---------------------------------------------------------
api.get('/characters', (req, res) => res.json(listCharacters()));
api.get('/characters/:id', (req, res) => sendChar(res, +req.params.id));

api.patch('/characters/:id/alignment', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const alignment = String(req.body.alignment ?? '').trim();
  db.prepare('UPDATE characters SET alignment=? WHERE id=?').run(alignment, id);
  sendChar(res, id);
});

// PV (atual / max / temporario) - aceita subconjunto
api.patch('/characters/:id/hp', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const cur = db.prepare('SELECT hp_current, hp_max, hp_temp FROM characters WHERE id=?').get(id);
  const hp_current = req.body.hp_current != null ? clampInt(req.body.hp_current, cur.hp_current) : cur.hp_current;
  const hp_max = req.body.hp_max != null ? Math.max(1, clampInt(req.body.hp_max, cur.hp_max)) : cur.hp_max;
  const hp_temp = req.body.hp_temp != null ? Math.max(0, clampInt(req.body.hp_temp, cur.hp_temp)) : cur.hp_temp;
  db.prepare('UPDATE characters SET hp_current=?, hp_max=?, hp_temp=? WHERE id=?').run(hp_current, hp_max, hp_temp, id);
  sendChar(res, id);
});

// Testes de morte
api.patch('/characters/:id/death-saves', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const cur = db.prepare('SELECT death_success, death_fail FROM characters WHERE id=?').get(id);
  const s = req.body.success != null ? Math.max(0, Math.min(3, clampInt(req.body.success))) : cur.death_success;
  const f = req.body.fail != null ? Math.max(0, Math.min(3, clampInt(req.body.fail))) : cur.death_fail;
  db.prepare('UPDATE characters SET death_success=?, death_fail=? WHERE id=?').run(s, f, id);
  sendChar(res, id);
});

// Inspiracao
api.patch('/characters/:id/inspiration', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  db.prepare('UPDATE characters SET inspiration=? WHERE id=?').run(req.body.inspiration ? 1 : 0, id);
  sendChar(res, id);
});

// Moedas
api.patch('/characters/:id/coins', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const cur = db.prepare('SELECT cp,sp,ep,gp,pp FROM characters WHERE id=?').get(id);
  const v = {};
  for (const k of ['cp', 'sp', 'ep', 'gp', 'pp']) {
    v[k] = req.body[k] != null ? Math.max(0, clampInt(req.body[k], cur[k])) : cur[k];
  }
  db.prepare('UPDATE characters SET cp=?,sp=?,ep=?,gp=?,pp=? WHERE id=?').run(v.cp, v.sp, v.ep, v.gp, v.pp, id);
  sendChar(res, id);
});

// Atributos (score) - modifier recalculado automaticamente
api.patch('/characters/:id/abilities/:code', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const code = req.params.code.toUpperCase();
  const ab = db.prepare('SELECT id, score FROM abilities WHERE character_id=? AND code=?').get(id, code);
  if (!ab) return res.status(404).json({ error: 'Atributo nao encontrado' });
  const score = Math.max(1, clampInt(req.body.score, ab.score));
  const modifier = Math.floor((score - 10) / 2);
  db.prepare('UPDATE abilities SET score=?, modifier=? WHERE id=?').run(score, modifier, ab.id);
  sendChar(res, id);
});

// ---- Itens ---------------------------------------------------------------
api.post('/characters/:id/items', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const { name } = req.body;
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Nome do item obrigatorio' });
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0)+1 s FROM items WHERE character_id=?').get(id).s;
  db.prepare('INSERT INTO items (character_id,name,category,quantity,stats,description,sort_order) VALUES (?,?,?,?,?,?,?)')
    .run(id, String(name).trim(), req.body.category || null, clampInt(req.body.quantity, 1) || 1,
      req.body.stats || null, req.body.description || null, maxSort);
  sendChar(res, id);
});

api.patch('/characters/:id/items/:itemId', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const item = db.prepare('SELECT * FROM items WHERE id=? AND character_id=?').get(+req.params.itemId, id);
  if (!item) return res.status(404).json({ error: 'Item nao encontrado' });
  const f = (k, def) => (req.body[k] != null ? req.body[k] : def);
  db.prepare('UPDATE items SET name=?, category=?, quantity=?, stats=?, description=? WHERE id=?')
    .run(String(f('name', item.name)).trim() || item.name, f('category', item.category),
      clampInt(f('quantity', item.quantity), item.quantity), f('stats', item.stats), f('description', item.description), item.id);
  sendChar(res, id);
});

api.delete('/characters/:id/items/:itemId', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const info = db.prepare('DELETE FROM items WHERE id=? AND character_id=?').run(+req.params.itemId, id);
  if (info.changes === 0) return res.status(404).json({ error: 'Item nao encontrado' });
  sendChar(res, id);
});

// ---- Catalogo oficial de magias (referencia, independente de personagem) --
// Bloco 3: GET /api/spell-catalog?klass=Paladino  -> magias da classe (ate nivel 4).
api.get('/spell-catalog', (req, res) => {
  const klass = req.query.klass;
  let rows;
  if (klass) rows = db.prepare('SELECT * FROM spell_catalog WHERE klass=? ORDER BY level, name').all(String(klass));
  else rows = db.prepare('SELECT * FROM spell_catalog ORDER BY klass, level, name').all();
  rows.forEach((s) => {
    s.concentration = !!s.concentration;
    s.ritual = !!s.ritual;
    if (s.level >= 1) s.upcast = describeLevels(s.name, s.level, MAX_SPELL_LEVEL);
  });
  res.json(rows);
});

// ---- Magias --------------------------------------------------------------
// Bloco 4: troca de magia. Substitui uma magia da lista do personagem por outra
// do catalogo da classe, respeitando o nivel de magia ja acessivel (spell_slots).
// Magias sempre preparadas (always_prepared) NAO podem ser trocadas.
api.post('/characters/:id/spells/swap', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const removeSpellId = +req.body.removeSpellId;
  const catalogSpellId = +req.body.catalogSpellId;

  const old = db.prepare('SELECT * FROM spells WHERE id=? AND character_id=?').get(removeSpellId, id);
  if (!old) return res.status(404).json({ error: 'Magia a trocar nao encontrada' });
  if (old.always_prepared) return res.status(409).json({ error: 'Magias sempre preparadas nao podem ser trocadas.' });

  const cat = db.prepare('SELECT * FROM spell_catalog WHERE id=?').get(catalogSpellId);
  if (!cat) return res.status(404).json({ error: 'Magia do catalogo nao encontrada' });

  const ch = db.prepare('SELECT klass FROM characters WHERE id=?').get(id);
  if (cat.klass !== ch.klass) return res.status(409).json({ error: 'Magia do catalogo nao pertence a classe do personagem.' });

  // nivel de magia acessivel = maior nivel de espaco liberado (truques sempre ok)
  const maxRow = db.prepare('SELECT COALESCE(MAX(level),0) m FROM spell_slots WHERE character_id=? AND total>0').get(id);
  const maxLevel = maxRow.m || 0;
  if (cat.level > 0 && cat.level > maxLevel) {
    return res.status(409).json({ error: `Magia de nivel ${cat.level} ainda nao acessivel (maximo liberado: ${maxLevel}).` });
  }

  // evita duplicar uma magia que o personagem ja possui (exceto a que esta saindo)
  const dup = db.prepare('SELECT id FROM spells WHERE character_id=? AND name=? AND id<>?').get(id, cat.name, removeSpellId);
  if (dup) return res.status(409).json({ error: `${cat.name} ja esta na lista.` });

  // substitui in-place, preservando a posicao (sort_order) da magia antiga
  db.prepare(`UPDATE spells SET
      name=?, level=?, school=?, casting_time=?, range=?, components=?, duration=?,
      concentration=?, ritual=?, save_dc=?, description=?, known=1, prepared=1
    WHERE id=?`)
    .run(cat.name, cat.level, cat.school, cat.casting_time, cat.range, cat.components, cat.duration,
      cat.concentration ? 1 : 0, cat.ritual ? 1 : 0, cat.save_dc, cat.description, old.id);
  sendChar(res, id);
});

// Adiciona uma magia nova do catalogo sem remover nenhuma existente — para os
// casos em que a capacidade de magias preparadas aumentou (ex: level-up) sem
// que o guia tenha oferecido um passo de escolha, ou o jogador simplesmente
// quer ficha e catalogo sincronizados a qualquer momento (nao ha limite
// travado de "magias preparadas", ver CONTEXTO.md).
api.post('/characters/:id/spells', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const catalogSpellId = +req.body.catalogSpellId;

  const cat = db.prepare('SELECT * FROM spell_catalog WHERE id=?').get(catalogSpellId);
  if (!cat) return res.status(404).json({ error: 'Magia do catalogo nao encontrada' });

  const ch = db.prepare('SELECT klass FROM characters WHERE id=?').get(id);
  if (cat.klass !== ch.klass) return res.status(409).json({ error: 'Magia do catalogo nao pertence a classe do personagem.' });

  const maxRow = db.prepare('SELECT COALESCE(MAX(level),0) m FROM spell_slots WHERE character_id=? AND total>0').get(id);
  const maxLevel = maxRow.m || 0;
  if (cat.level > 0 && cat.level > maxLevel) {
    return res.status(409).json({ error: `Magia de nivel ${cat.level} ainda nao acessivel (maximo liberado: ${maxLevel}).` });
  }

  const dup = db.prepare('SELECT id FROM spells WHERE character_id=? AND name=?').get(id, cat.name);
  if (dup) return res.status(409).json({ error: `${cat.name} ja esta na lista.` });

  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM spells WHERE character_id=?').get(id).s;
  db.prepare(`INSERT INTO spells
      (character_id,name,level,school,casting_time,range,components,duration,concentration,ritual,save_dc,description,known,prepared,always_prepared,sort_order)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,1,0,?)`)
    .run(id, cat.name, cat.level, cat.school, cat.casting_time, cat.range, cat.components, cat.duration,
      cat.concentration ? 1 : 0, cat.ritual ? 1 : 0, cat.save_dc, cat.description, maxSort + 1);
  sendChar(res, id);
});

// ---- Espacos de magia ----------------------------------------------------
api.patch('/characters/:id/spell-slots/:level', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const level = +req.params.level;
  const slot = db.prepare('SELECT * FROM spell_slots WHERE character_id=? AND level=?').get(id, level);
  if (!slot) return res.status(404).json({ error: 'Nivel de espaco nao encontrado' });
  const used = Math.max(0, Math.min(slot.total, clampInt(req.body.used, slot.used)));
  db.prepare('UPDATE spell_slots SET used=? WHERE id=?').run(used, slot.id);
  sendChar(res, id);
});

// ---- Recursos de classe --------------------------------------------------
api.patch('/characters/:id/resources/:resourceId', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const r = db.prepare('SELECT * FROM resources WHERE id=? AND character_id=?').get(+req.params.resourceId, id);
  if (!r) return res.status(404).json({ error: 'Recurso nao encontrado' });
  const current = Math.max(0, Math.min(r.max, clampInt(req.body.current, r.current)));
  db.prepare('UPDATE resources SET current=? WHERE id=?').run(current, r.id);
  sendChar(res, id);
});

// ---- Lore / anotacoes ----------------------------------------------------
api.patch('/characters/:id/lore/:loreId', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const l = db.prepare('SELECT * FROM lore WHERE id=? AND character_id=?').get(+req.params.loreId, id);
  if (!l) return res.status(404).json({ error: 'Campo de lore nao encontrado' });
  db.prepare('UPDATE lore SET content=? WHERE id=?').run(req.body.content ?? '', l.id);
  sendChar(res, id);
});

// ---- Descanso longo ------------------------------------------------------
api.post('/characters/:id/rest/long', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  transaction(() => {
    const c = db.prepare('SELECT hp_max, hit_dice_total, hit_dice_used FROM characters WHERE id=?').get(id);
    // recupera metade dos dados de vida (arredondado pra cima), min 1
    const regain = Math.max(1, Math.ceil(c.hit_dice_total / 2));
    const newUsed = Math.max(0, c.hit_dice_used - regain);
    db.prepare('UPDATE characters SET hp_current=hp_max, hp_temp=0, hit_dice_used=?, death_success=0, death_fail=0 WHERE id=?').run(newUsed, id);
    db.prepare('UPDATE spell_slots SET used=0 WHERE character_id=?').run(id);          // todos os slots
    db.prepare("UPDATE resources SET current=max WHERE character_id=?").run(id);        // todos os recursos (curto/longo/ambos)
    db.prepare('DELETE FROM active_effects WHERE character_id=?').run(id);              // concentracao, formas, invocacoes
  });
  sendChar(res, id);
});

// ---- Descanso curto ------------------------------------------------------
// Restaura apenas recursos de recarga curta/ambos. NAO restaura slots de magia.
api.post('/characters/:id/rest/short', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  db.prepare("UPDATE resources SET current=max WHERE character_id=? AND recharge IN ('short','both')").run(id);
  sendChar(res, id);
});

// Gastar 1 dado de vida para curar (informar o total rolado + CON como amount)
api.post('/characters/:id/spend-hit-die', (req, res) => {
  const id = +req.params.id;
  if (!ensureChar(id, res)) return;
  const c = db.prepare('SELECT hp_current, hp_max, hit_dice_total, hit_dice_used FROM characters WHERE id=?').get(id);
  if (c.hit_dice_used >= c.hit_dice_total) return res.status(409).json({ error: 'Sem dados de vida disponiveis' });
  const heal = Math.max(0, clampInt(req.body.amount, 0));
  const hp = Math.min(c.hp_max, c.hp_current + heal);
  db.prepare('UPDATE characters SET hp_current=?, hit_dice_used=? WHERE id=?').run(hp, c.hit_dice_used + 1, id);
  sendChar(res, id);
});

// ---- Level-up (wizard data-driven) --------------------------------------
api.get('/characters/:id/levelup', (req, res) => {
  const id = +req.params.id;
  const c = db.prepare('SELECT klass, level, hit_die, con_mod, hp_max FROM characters WHERE id=?').get(id);
  if (!c) return res.status(404).json({ error: 'Personagem nao encontrado' });
  const target = c.level + 1;
  const g = db.prepare('SELECT title, steps_json FROM levelup_guide WHERE klass=? AND level=?').get(c.klass, target);
  if (g) {
    return res.json({ level: target, configured: true, title: g.title, steps: JSON.parse(g.steps_json) });
  }
  // Fallback generico para niveis nao configurados
  const avg = Math.floor(parseInt(c.hit_die.replace('d', ''), 10) / 2) + 1 + c.con_mod;
  return res.json({
    level: target, configured: false,
    title: `Nivel ${target} — Conteudo ainda nao configurado`,
    steps: [
      { type: 'info', title: 'Passo generico', body: `O conteudo detalhado do nivel ${target} para ${c.klass} ainda nao foi cadastrado. Aplique as mudancas manualmente consultando o livro de regras e edite a ficha (atributos, magias, espacos e recursos).` },
      { type: 'hp', title: 'Pontos de Vida', body: `Some ao PV maximo o resultado de ${c.hit_die} + ${c.con_mod} (CON). Media fixa: +${avg}.`, average: avg, dice: `${c.hit_die}+${c.con_mod}` },
      { type: 'checklist', title: 'Checklist', items: ['Atualizei PV', 'Atualizei espacos/recursos/magias conforme o livro'] },
    ],
  });
});

// Efetiva o level-up: sobe nivel, aplica PV, novos espacos, magias escolhidas e ajuste de recursos.
api.post('/characters/:id/levelup', (req, res) => {
  const id = +req.params.id;
  const c = db.prepare('SELECT * FROM characters WHERE id=?').get(id);
  if (!c) return res.status(404).json({ error: 'Personagem nao encontrado' });
  const target = c.level + 1;

  const body = req.body || {};
  transaction(() => {
    // nivel + bonus de proficiencia (regra 5e: (nivel-1)/4 + 2)
    const prof = Math.floor((target - 1) / 4) + 2;
    // PV maximo novo
    let hpMax = c.hp_max;
    if (body.hp_max != null) hpMax = Math.max(c.hp_max, clampInt(body.hp_max, c.hp_max));
    else if (body.hp_gain != null) hpMax = c.hp_max + Math.max(0, clampInt(body.hp_gain, 0));
    db.prepare('UPDATE characters SET level=?, prof_bonus=?, hp_max=?, hp_current=?, hit_dice_total=? WHERE id=?')
      .run(target, prof, hpMax, hpMax, target, id);

    // O bonus de proficiencia vem do nivel, entao cascateia em tudo que soma ele:
    // salvaguardas/pericias proficientes, CD e ataque de magia e passivos proficientes.
    const profDelta = prof - c.prof_bonus;
    if (profDelta !== 0) {
      db.prepare('UPDATE saves SET value=value+? WHERE character_id=? AND proficient=1').run(profDelta, id);
      db.prepare('UPDATE skills SET value=value+? WHERE character_id=? AND proficient=1').run(profDelta, id);
      db.prepare('UPDATE characters SET spell_dc=spell_dc+?, spell_attack=spell_attack+? WHERE id=?').run(profDelta, profDelta, id);
      const profSkill = (name) => !!db.prepare('SELECT 1 FROM skills WHERE character_id=? AND name=? AND proficient=1').get(id, name);
      if (profSkill('Percepcao')) db.prepare('UPDATE characters SET passive_perception=passive_perception+? WHERE id=?').run(profDelta, id);
      if (profSkill('Investigacao')) db.prepare('UPDATE characters SET passive_investigation=passive_investigation+? WHERE id=?').run(profDelta, id);
    }

    // Novos totais de espacos de magia (array [{level,total}])
    if (Array.isArray(body.slots)) {
      for (const s of body.slots) {
        const lvl = clampInt(s.level);
        const total = Math.max(0, clampInt(s.total));
        const existing = db.prepare('SELECT id FROM spell_slots WHERE character_id=? AND level=?').get(id, lvl);
        if (existing) db.prepare('UPDATE spell_slots SET total=? WHERE id=?').run(total, existing.id);
        else db.prepare('INSERT INTO spell_slots (character_id,level,total,used) VALUES (?,?,?,0)').run(id, lvl, total);
      }
    }

    // Magias escolhidas para adicionar (array de objetos completos)
    if (Array.isArray(body.spells)) {
      const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM spells WHERE character_id=?').get(id).s;
      let i = maxSort + 1;
      const insSpell = db.prepare(`INSERT INTO spells
        (character_id,name,level,school,casting_time,range,components,duration,concentration,ritual,save_dc,description,known,prepared,always_prepared,sort_order)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
      for (const s of body.spells) {
        if (!s || !s.name) continue;
        const exists = db.prepare('SELECT id FROM spells WHERE character_id=? AND name=?').get(id, s.name);
        if (exists) continue;
        // no novo modelo (sem toggle) toda magia adicionada ja entra "na lista": prepared=1
        insSpell.run(id, s.name, clampInt(s.level), s.school || null, s.casting_time || null, s.range || null,
          s.components || null, s.duration || null, s.concentration ? 1 : 0, s.ritual ? 1 : 0, s.save_dc || null,
          s.description || null, 1, 1, s.always_prepared ? 1 : 0, i++);
      }
    }

    // Ajustes de recursos (array [{name, max}])
    if (Array.isArray(body.resources)) {
      for (const r of body.resources) {
        if (!r || !r.name) continue;
        const existing = db.prepare('SELECT id FROM resources WHERE character_id=? AND name=?').get(id, r.name);
        if (existing && r.max != null) {
          const mx = Math.max(0, clampInt(r.max));
          db.prepare('UPDATE resources SET max=?, current=? WHERE id=?').run(mx, mx, existing.id);
        }
      }
    }

    // Registro no campo de anotacoes (auditoria simples das escolhas)
    if (body.log) {
      const note = db.prepare("SELECT id, content FROM lore WHERE character_id=? AND field='notes'").get(id);
      if (note) {
        const stamp = `[Nivel ${target}] ${body.log}`;
        const content = note.content ? `${note.content}\n${stamp}` : stamp;
        db.prepare('UPDATE lore SET content=? WHERE id=?').run(content, note.id);
      }
    }

    // Talento escolhido (distinto de ASI puro): alem da nota de auditoria acima,
    // vira uma entrada em Tracos & Caracteristicas (categoria feat) para nao
    // ficar so enterrado no texto livre das anotacoes.
    if (body.feat && body.feat.name) {
      const already = db.prepare("SELECT id FROM traits WHERE character_id=? AND category='feat' AND name=?").get(id, body.feat.name);
      if (!already) {
        const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM traits WHERE character_id=?').get(id).s;
        db.prepare("INSERT INTO traits (character_id,category,name,description,sort_order) VALUES (?,'feat',?,?,?)")
          .run(id, body.feat.name, body.feat.description || null, maxSort + 1);
      }
    }

    // Caracteristicas de classe/subclasse ganhas no nivel (campo `trait` dos passos
    // do guia, ex.: Ataque Extra): viram entrada em Tracos & Caracteristicas.
    if (Array.isArray(body.traits)) {
      const allowed = ['race', 'class', 'subclass', 'feat', 'homebrew'];
      for (const t of body.traits) {
        if (!t || !t.name) continue;
        const already = db.prepare('SELECT id FROM traits WHERE character_id=? AND name=?').get(id, t.name);
        if (already) continue;
        const category = allowed.includes(t.category) ? t.category : 'class';
        const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order),0) s FROM traits WHERE character_id=?').get(id).s;
        db.prepare('INSERT INTO traits (character_id,category,name,description,sort_order) VALUES (?,?,?,?,?)')
          .run(id, category, t.name, t.description || null, maxSort + 1);
      }
    }
  });
  sendChar(res, id);
});

require('./effects')(api, { sendChar, ensureChar, clampInt });
app.use('/api', api);

// ---- Frontend (build) ----------------------------------------------------
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback (rotas do react-router)
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (req, res) => res.status(200).send(
    'API rodando. O build do frontend nao foi encontrado (client/dist). Rode: npm run build.'));
}

// ---- Erro global ---------------------------------------------------------
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erro interno', detail: String(err && err.message || err) });
});

// ---- Listen 0.0.0.0 ------------------------------------------------------
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
if (require.main === module) {
  app.listen(PORT, HOST, () => {
    const nets = os.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
      }
    }
    console.log(`\n  D&D Compact rodando em http://localhost:${PORT}`);
    if (ips.length) {
      console.log('  Acesse de outro dispositivo na mesma rede (tablet):');
      ips.forEach((ip) => console.log(`    http://${ip}:${PORT}`));
    }
    console.log('');
  });
}

module.exports = { app };
