import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import SpellModal from '../components/SpellModal.jsx';
import SpellCatalogModal from '../components/SpellCatalogModal.jsx';
import LevelUpWizard from '../components/LevelUpWizard.jsx';
import Modal from '../components/Modal.jsx';
import CastModal, { buildCastOptions, castBody } from '../components/CastModal.jsx';
import NotesDrawer from '../components/NotesDrawer.jsx';
import BeastPicker from '../components/BeastPicker.jsx';
import EffectsDock from '../components/EffectsDock.jsx';
import { formatCr } from '../components/BeastCard.jsx';
import useConfirmTap from '../useConfirmTap.js';

const sign = (v) => (v >= 0 ? `+${v}` : `${v}`);
const LEVEL_LABEL = (l) => (l === 0 ? 'Truques' : `Nível ${l}`);

export default function Character() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [char, setChar] = useState(null);
  const [err, setErr] = useState(null);
  const [spell, setSpell] = useState(null);          // detalhe de magia (leitura)
  const [swapSpell, setSwapSpell] = useState(null);  // magia sendo trocada (Bloco 4)
  const [addingSpell, setAddingSpell] = useState(false); // catalogo aberto p/ adicionar magia nova (sem trocar)
  const [resource, setResource] = useState(null);    // recurso em detalhe (Bloco 6)
  const [notesOpen, setNotesOpen] = useState(false); // drawer de anotacoes (Bloco 7)
  const [showLevelup, setShowLevelup] = useState(false);
  const [casting, setCasting] = useState(null);      // { spell } or { action } shown in CastModal
  const [castBusy, setCastBusy] = useState(false);
  const castLock = useRef(false);
  const [picker, setPicker] = useState(null);        // BeastPicker config: { kind, title, actionLabel, beasts, ... }

  useEffect(() => {
    api.getCharacter(id).then(setChar).catch((e) => setErr(e.message));
  }, [id]);

  // wrapper: aplica resultado + captura erros de acao
  const act = (p) => p.then(setChar).catch((e) => setErr(e.message));

  // Sends a cast request; the lock blocks double clicks before React re-renders.
  async function runLocked(fn) {
    if (castLock.current) return;
    castLock.current = true;
    setCastBusy(true);
    try { await fn(); } finally { castLock.current = false; setCastBusy(false); }
  }
  async function doCast(body) {
    await runLocked(() => act(api.cast(char.id, body)));
    setCasting(null);
  }

  // One enabled option and no warning: cast right away, otherwise ask in the modal.
  function startCast(subject) {
    if (castLock.current) return;
    const { options, warnings } = buildCastOptions(char, subject);
    const enabled = options.filter((o) => o.enabled);
    if (enabled.length === 1 && warnings.length === 0 && !(subject.spell && subject.spell.summon)) {
      doCast(castBody(subject, enabled[0]));
    } else {
      setCasting(subject);
    }
  }

  // Opens the beast list right away (loading) and fills it when the options arrive.
  function openPicker(config, mode, cr) {
    setPicker({ ...config, beasts: null });
    api.getBeastOptions(char.id, mode, cr)
      .then((beasts) => setPicker((p) => (p && p.kind === config.kind ? { ...p, beasts } : p)))
      .catch((e) => { setPicker(null); setErr(e.message); });
  }
  function activeEffect(kind) {
    const e = (char.effects || []).find((x) => x.kind === kind && x.beast);
    return e ? e.beast.name : null;
  }
  function startWildShape() {
    const current = activeEffect('wild_shape');
    openPicker({ kind: 'wild_shape', title: 'Forma Selvagem', actionLabel: 'Virar',
      notice: current ? `Virar outro bicho substitui ${current} e gasta mais 1 uso` : null }, 'wild_shape');
  }
  function startFamiliar() {
    const current = activeEffect('familiar');
    openPicker({ kind: 'familiar', title: 'Invocar familiar', actionLabel: 'Invocar', noAttack: true,
      notice: current ? `Invocar outro substitui ${current}` : null }, 'familiar');
  }
  // Called by CastModal after choosing a Conjure Animals option.
  function startSummon(cr, count, slotLevel, mode) {
    const spellId = casting.spell.id;
    setCasting(null);
    openPicker({ kind: 'summon', title: `Invocar Animais: ${count} × ND ${formatCr(cr)}`, actionLabel: 'Invocar',
      spellId, count, slotLevel, mode }, 'summon', cr);
  }
  async function pickBeast(beast) {
    const p = picker;
    let request;
    if (p.kind === 'wild_shape') request = () => api.wildShape(char.id, beast.key);
    else if (p.kind === 'familiar') request = () => api.summonFamiliar(char.id, beast.key);
    else {
      const body = { spellId: p.spellId, summon: { beastKey: beast.key, count: p.count } };
      if (p.mode === 'slot') body.slotLevel = p.slotLevel; else body.mode = p.mode;
      request = () => api.cast(char.id, body);
    }
    await runLocked(() => act(request()));
    setPicker(null);
  }
  // "Já vi": the beast moves to the choosable part of the open list.
  async function markSeen(beast) {
    await runLocked(async () => {
      try {
        setChar(await api.markBeastSeen(char.id, beast.key));
        setPicker((p) => (p && p.beasts
          ? { ...p, beasts: p.beasts.map((b) => (b.key === beast.key ? { ...b, seen: true } : b)) } : p));
      } catch (e) { setErr(e.message); }
    });
  }

  if (err && !char) return <div className="wrap"><div className="err-banner">Falha: {err}</div>
    <button className="btn" onClick={() => navigate('/')}>← Voltar</button></div>;
  if (!char) return <div className="center">Carregando...</div>;

  const accent = char.color || '#c0803a';
  const notesLore = char.lore.find((l) => l.field === 'notes');
  // nivel de magia acessivel = maior nivel de espaco liberado (truques sempre ok)
  const maxSpellLevel = char.spellSlots.reduce((m, s) => (s.total > 0 ? Math.max(m, s.level) : m), 0);

  return (
    <div style={{ '--accent': accent }}>
      <div className="topbar">
        <button className="back" onClick={() => navigate('/')}>←</button>
        <div className="htitle">
          {char.icon} {char.nickname || char.name} · {char.race} · Nível {char.level}
        </div>
        <div className="rest-btns">
          {notesLore && (
            <button className="btn notebook" title="Anotações de sessão" aria-label="Anotações de sessão"
              onClick={() => setNotesOpen(true)}>📓</button>
          )}
          <button className="btn short" title="Descanso Curto" onClick={() => act(api.shortRest(char.id))}>DC</button>
          <button className="btn long" title="Descanso Longo" onClick={() => act(api.longRest(char.id))}>DL</button>
          <button className="btn lvl" title="Subir de Nível" onClick={() => setShowLevelup(true)}>UP</button>
        </div>
      </div>

      <div className="wrap">
        {err && <div className="err-banner" onClick={() => setErr(null)}>{err} (toque para fechar)</div>}

        <div className="grid side">
          {/* ----- coluna lateral ----- */}
          <div className="grid">
            <CombatPanel char={char} act={act} />
            <AbilitiesPanel char={char} act={act} />
            <SavesSkillsPanel char={char} />
          </div>

          {/* ----- coluna principal ----- */}
          <div className="grid">
            <SpellsPanel char={char} act={act} runLocked={runLocked} castBusy={castBusy} onUse={startCast} openSpell={setSpell} onSwap={setSwapSpell} onAdd={() => setAddingSpell(true)} />
            <ResourcesPanel char={char} act={act} openResource={setResource} castBusy={castBusy}
              onWildShape={startWildShape} onFamiliar={startFamiliar} />
            <InventoryPanel char={char} act={act} />
            <CoinsPanel char={char} act={act} />
            <TraitsPanel char={char} />
            <LorePanel char={char} act={act} />
          </div>
        </div>
        <p className="footer-note">Alterações são salvas automaticamente no servidor.</p>
      </div>

      <EffectsDock char={char} act={act} />

      {casting && (
        <CastModal char={char} spell={casting.spell} action={casting.action}
          onCast={doCast} onClose={() => setCasting(null)} onPickBeasts={startSummon} />
      )}
      {picker && (
        <BeastPicker title={picker.title} beasts={picker.beasts} actionLabel={picker.actionLabel}
          notice={picker.notice} noAttack={picker.noAttack} busy={castBusy}
          onPick={pickBeast} onMarkSeen={markSeen} onClose={() => setPicker(null)} />
      )}
      {spell && <SpellModal spell={spell} onClose={() => setSpell(null)} />}
      {resource && <ResourceModal resource={resource} onClose={() => setResource(null)} />}
      {swapSpell && (
        <SpellCatalogModal
          klass={char.klass}
          maxLevel={maxSpellLevel}
          excludeNames={char.spells.map((s) => s.name)}
          title={`Trocar “${swapSpell.name}” por...`}
          onClose={() => setSwapSpell(null)}
          onPick={(picked) => {
            act(api.swapSpell(char.id, swapSpell.id, picked.id));
            setSwapSpell(null);
          }}
        />
      )}
      {addingSpell && (
        <SpellCatalogModal
          klass={char.klass}
          maxLevel={maxSpellLevel}
          excludeNames={char.spells.map((s) => s.name)}
          title="Adicionar magia nova"
          onClose={() => setAddingSpell(false)}
          onPick={(picked) => {
            act(api.addSpell(char.id, picked.id));
            setAddingSpell(false);
          }}
        />
      )}
      {notesOpen && notesLore && (
        <NotesDrawer charId={char.id} lore={notesLore} act={act} onClose={() => setNotesOpen(false)} />
      )}
      {showLevelup && (
        <LevelUpWizard character={char} onClose={() => setShowLevelup(false)}
          onApplied={(c) => { setChar(c); setShowLevelup(false); }} />
      )}
    </div>
  );
}

// Modal de leitura de um recurso de classe (Bloco 6): nome + descricao completa.
function ResourceModal({ resource, onClose }) {
  const RECHARGE = { short: 'Recarrega em descanso curto', long: 'Recarrega em descanso longo', both: 'Recarrega em descanso curto ou longo' };
  return (
    <Modal title={resource.name} onClose={onClose}>
      <div className="kv">
        <span className="k">Usos</span><span>{resource.current}/{resource.max} {resource.unit || ''}</span>
        <span className="k">Recarga</span><span>{RECHARGE[resource.recharge] || resource.recharge}</span>
      </div>
      {resource.description && <p className="desc">{resource.description}</p>}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
function CombatPanel({ char, act }) {
  const [dmg, setDmg] = useState('');

  function applyDelta(kind) {
    const n = parseInt(dmg, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    if (kind === 'heal') {
      act(api.setHp(char.id, { hp_current: Math.min(char.hp_max, char.hp_current + n) }));
    } else {
      // dano consome PV temporario primeiro
      let temp = char.hp_temp, rem = n;
      const absorbed = Math.min(temp, rem);
      temp -= absorbed; rem -= absorbed;
      act(api.setHp(char.id, { hp_current: char.hp_current - rem, hp_temp: temp }));
    }
    setDmg('');
  }

  return (
    <div className="panel">
      <h3>Combate</h3>
      <div className="body">
        <div className="combat-row">
          <div className="stat-box"><div className="v">{char.ac}</div><div className="l">CA</div></div>
          <div className="stat-box"><div className="v">{sign(char.initiative)}</div><div className="l">Iniciativa</div></div>
          <div className="stat-box"><div className="v">{char.speed}</div><div className="l">Desloc.</div></div>
          <div className="stat-box"><div className="v">{sign(char.prof_bonus)}</div><div className="l">Prof.</div></div>
          <div className="stat-box"><div className="v">{char.passive_perception}</div><div className="l">Perc. Pass.</div></div>
        </div>

        <div className="hp-edit">
          <div className="hp-field">
            <label>PV Atual</label>
            <input type="number" value={char.hp_current}
              onChange={(e) => act(api.setHp(char.id, { hp_current: parseInt(e.target.value, 10) || 0 }))} />
          </div>
          <div className="hp-field">
            <label>PV Máx</label>
            <input type="number" value={char.hp_max}
              onChange={(e) => act(api.setHp(char.id, { hp_max: parseInt(e.target.value, 10) || 1 }))} />
          </div>
          <div className="hp-field">
            <label>PV Temp</label>
            <input type="number" value={char.hp_temp}
              onChange={(e) => act(api.setHp(char.id, { hp_temp: parseInt(e.target.value, 10) || 0 }))} />
          </div>
        </div>

        <div className="hp-quick">
          <input type="number" placeholder="0" value={dmg} onChange={(e) => setDmg(e.target.value)} />
          <button className="btn" style={{ background: '#5a2a20', borderColor: '#5a2a20', color: '#ffd7cc' }}
            onClick={() => applyDelta('dmg')}>− Dano</button>
          <button className="btn" style={{ background: '#204a2a', borderColor: '#204a2a', color: '#ccffd7' }}
            onClick={() => applyDelta('heal')}>+ Curar</button>
        </div>

        <div className="hp-quick" style={{ marginTop: 12, justifyContent: 'space-between' }}>
          <HitDice char={char} act={act} />
          <DeathSaves char={char} act={act} />
        </div>
      </div>
    </div>
  );
}

function HitDice({ char, act }) {
  const [amt, setAmt] = useState('');
  const available = char.hit_dice_total - char.hit_dice_used;
  return (
    <div>
      <div className="tagline">Dados de Vida ({available}/{char.hit_dice_total} {char.hit_die})</div>
      <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
        <input type="number" placeholder="cura" value={amt} onChange={(e) => setAmt(e.target.value)}
          style={{ width: 60, background: 'var(--panel2)', border: '1px solid var(--line)', color: 'var(--txt)', borderRadius: 8, padding: 6, textAlign: 'center' }} />
        <button className="btn" disabled={available <= 0}
          onClick={() => { const n = parseInt(amt, 10) || 0; act(api.spendHitDie(char.id, n)); setAmt(''); }}>
          Gastar 1
        </button>
      </div>
    </div>
  );
}

function DeathSaves({ char, act }) {
  const Pips = ({ n, kind, color }) => (
    <div style={{ display: 'flex', gap: 4 }}>
      {[1, 2, 3].map((i) => (
        <button key={i} className={`pip ${i <= n ? 'on' : ''}`} style={i <= n ? { background: color, borderColor: color } : {}}
          onClick={() => act(api.setDeathSaves(char.id, { [kind]: i === n ? i - 1 : i }))} />
      ))}
    </div>
  );
  return (
    <div>
      <div className="tagline">Testes de Morte</div>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 4 }}><span className="dim" style={{ fontSize: '.7rem', width: 44 }}>Sucesso</span><Pips n={char.death_success} kind="success" color="var(--good)" /></div>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 4 }}><span className="dim" style={{ fontSize: '.7rem', width: 44 }}>Falha</span><Pips n={char.death_fail} kind="fail" color="var(--bad)" /></div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function AbilitiesPanel({ char, act }) {
  function edit(a) {
    const v = window.prompt(`Novo valor de ${a.code} (atributo)`, a.score);
    if (v == null) return;
    const score = parseInt(v, 10);
    if (Number.isFinite(score)) act(api.setAbility(char.id, a.code, score));
  }
  return (
    <div className="panel">
      <h3>Atributos <span className="tagline">toque p/ editar</span></h3>
      <div className="body">
        <div className="abils">
          {char.abilities.map((a) => (
            <button key={a.code} className="abil" onClick={() => edit(a)} style={{ cursor: 'pointer' }}>
              <div className="code">{a.code}</div>
              <div className="mod">{sign(a.modifier)}</div>
              <div className="score">{a.score}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SavesSkillsPanel({ char }) {
  const ABBR = { FOR: 'Força', DES: 'Destreza', CON: 'Constituição', INT: 'Inteligência', SAB: 'Sabedoria', CAR: 'Carisma' };
  return (
    <div className="panel">
      <h3>Salvaguardas &amp; Perícias</h3>
      <div className="body">
        <div className="tagline" style={{ marginBottom: 4 }}>Salvaguardas</div>
        {char.saves.map((s) => (
          <div className="line-item" key={s.ability_code}>
            <span className={`pip ${s.proficient ? 'on' : ''}`} />
            <span className="grow">{ABBR[s.ability_code] || s.ability_code}</span>
            <span className="val">{sign(s.value)}</span>
          </div>
        ))}
        <div className="tagline" style={{ margin: '12px 0 4px' }}>Perícias</div>
        <div className="skill-cols">
          {char.skills.map((s) => (
            <div className="line-item" key={s.id} title={s.note || ''}>
              <span className={`pip ${s.proficient ? 'on' : ''}`} />
              <span className="grow">{s.name}{s.note ? ' ⚠' : ''}</span>
              <span className="val">{sign(s.value)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ending concentration is one tap, unless a summon is tied to it (that loses the creatures' HP): then it needs a second tap.
function ConcChip({ char, act, runLocked, castBusy }) {
  const tiedSummon = (char.effects || []).some((e) => e.tiedToConcentration);
  const end = () => runLocked(() => act(api.endEffect(char.id, char.concentration.id)));
  const confirm = useConfirmTap(end);
  const armed = tiedSummon && confirm.armed;
  return (
    <button className="conc-chip" disabled={castBusy} onClick={tiedSummon ? confirm.tap : end}>
      {armed ? 'Tocar de novo para encerrar' : `Concentrado em ${char.concentration.source} ✕`}
    </button>
  );
}

function SpellsPanel({ char, act, runLocked, castBusy, onUse, openSpell, onSwap, onAdd }) {
  if (char.spells.length === 0 && char.spellSlots.length === 0) return null;
  const byLevel = {};
  char.spells.forEach((s) => { (byLevel[s.level] = byLevel[s.level] || []).push(s); });
  const levels = Object.keys(byLevel).map(Number).sort((a, b) => a - b);

  return (
    <div className="panel">
      <h3>
        <span>Conjuração <span className="tagline">{char.spell_ability} · CD {char.spell_dc} · Atq {sign(char.spell_attack)}</span>
          {char.concentration && <ConcChip char={char} act={act} runLocked={runLocked} castBusy={castBusy} />}
        </span>
        <button className="btn ghost sm" onClick={onAdd}>+ Adicionar magia</button>
      </h3>
      <div className="body">
        {char.spellSlots.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            {char.spellSlots.map((sl) => (
              <div className="slot-block" key={sl.level}>
                <div className="lbl">Espaços de {LEVEL_LABEL(sl.level)} ({sl.total - sl.used}/{sl.total})</div>
                <div className="slot-pips">
                  {Array.from({ length: sl.total }).map((_, i) => {
                    const used = i < sl.used;
                    return (
                      <button key={i} className={`slot-pip ${used ? 'used' : ''}`}
                        onClick={() => act(api.setSlot(char.id, sl.level, used ? i : i + 1))}>
                        {used ? '✕' : '◆'}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="tagline" style={{ marginBottom: 4 }}>
          Total: {char.spells.length} magias
          <span className="dim"> (toque na magia p/ detalhes · Trocar p/ substituir por outra da classe)</span>
        </div>

        {levels.map((lvl) => (
          <div key={lvl}>
            <div className="level-head">{LEVEL_LABEL(lvl)}</div>
            {byLevel[lvl].map((s) => (
              <div className="spell-row" key={s.id}>
                <div className="name">
                  <b>{s.name} {s.concentration ? <span className="tag">C</span> : null} {s.always_prepared ? <span className="badge">sempre</span> : null}</b>
                  <span className="sub">{s.school}{s.casting_time ? ` · ${s.casting_time}` : ''}</span>
                </div>
                <button className="spell-open" onClick={() => openSpell(s)} aria-label="Detalhes">ⓘ</button>
                {s.level >= 1 && buildCastOptions(char, { spell: s }).options.length > 0 && (
                  <button className="btn accent sm" disabled={castBusy} onClick={() => onUse({ spell: s })}>Usar</button>
                )}
                {/* magias sempre preparadas (juramento/talento) ficam fora da troca */}
                {!s.always_prepared && (
                  <button className="btn ghost sm" onClick={() => onSwap(s)}>Trocar</button>
                )}
              </div>
            ))}
          </div>
        ))}

        {(char.slotActions || []).length > 0 && (
          <div>
            <div className="level-head">Recursos que gastam espaço</div>
            {char.slotActions.map((a) => (
              <div className="spell-row" key={a.key}>
                <div className="name"><b>{a.name}</b></div>
                {a.upcast.length > 0 && (
                  <button className="btn accent sm" disabled={castBusy} onClick={() => onUse({ action: a })}>Usar</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function ResourcesPanel({ char, act, openResource, castBusy, onWildShape, onFamiliar }) {
  if (char.resources.length === 0) return null;
  const hasFamiliar = char.traits.some((t) => t.name.startsWith('Companheiro Selvagem'));
  const RECHARGE = { short: 'desc. curto', long: 'desc. longo', both: 'curto/longo' };
  return (
    <div className="panel">
      <h3>Recursos de Classe <span className="tagline">toque no nome p/ descrição</span></h3>
      <div className="body">
        {char.resources.map((r) => (
          <div className={`res ${r.name === 'Forma Selvagem' ? 'with-actions' : ''}`} key={r.id}>
            {/* Bloco 6: toque no nome abre a descricao completa (igual as magias) */}
            <button className="info res-open" onClick={() => openResource(r)}>
              <b>{r.name} <span className="info-mark">ⓘ</span></b> <span className="dim" style={{ fontSize: '.7rem' }}>({RECHARGE[r.recharge]})</span>
            </button>
            <div className="stepper">
              <button onClick={() => act(api.setResource(char.id, r.id, r.current - 1))} disabled={r.current <= 0}>−</button>
              <span className="count">{r.current}/{r.max} {r.unit || ''}</span>
              <button onClick={() => act(api.setResource(char.id, r.id, r.current + 1))} disabled={r.current >= r.max}>+</button>
            </div>
            {r.name === 'Forma Selvagem' && (
              <div className="res-actions">
                <button className="btn accent sm" disabled={castBusy || r.current === 0} onClick={onWildShape}>Virar</button>
                {hasFamiliar && (
                  <button className="btn ghost sm" disabled={castBusy || r.current === 0} onClick={onFamiliar}>Familiar</button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function InventoryPanel({ char, act }) {
  const [form, setForm] = useState({ name: '', category: '', stats: '', description: '' });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const canAdd = form.name.trim().length > 0;
  function add() {
    if (!canAdd) return;
    act(api.addItem(char.id, form));
    setForm({ name: '', category: '', stats: '', description: '' });
  }
  function startEdit(it) {
    setEditingId(it.id);
    setEditForm({ name: it.name, category: it.category || '', stats: it.stats || '', description: it.description || '' });
  }
  function cancelEdit() {
    setEditingId(null);
    setEditForm(null);
  }
  function saveEdit(itemId) {
    if (!editForm.name.trim()) return;
    act(api.updateItem(char.id, itemId, editForm));
    cancelEdit();
  }
  return (
    <div className="panel">
      <h3>Inventário</h3>
      <div className="body">
        {char.items.map((it) => (
          editingId === it.id ? (
            <div className="item-row edit" key={it.id}>
              <div className="add-item cols" style={{ flex: 1, marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
                <input placeholder="Nome do item*" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                <input placeholder="Categoria" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} />
                <input placeholder="Dano / Defesa" value={editForm.stats} onChange={(e) => setEditForm({ ...editForm, stats: e.target.value })} />
                <input placeholder="Descrição" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn accent sm" onClick={() => saveEdit(it.id)} disabled={!editForm.name.trim()}>Salvar</button>
                  <button className="btn ghost sm" onClick={cancelEdit}>Cancelar</button>
                </div>
              </div>
            </div>
          ) : (
            <div className="item-row" key={it.id}>
              <div className="info">
                <b>{it.name}</b>
                {it.stats ? <span className="dim" style={{ fontSize: '.78rem' }}> — {it.stats}</span> : null}
                {it.category ? <div className="d">{it.category}</div> : null}
                {it.description ? <div className="d">{it.description}</div> : null}
              </div>
              {/* Bloco 1: quantidade com −/+ (só envia { quantity }, nao sobrescreve os outros campos) */}
              <div className="item-actions">
                <div className="stepper qty">
                  <button onClick={() => act(api.updateItem(char.id, it.id, { quantity: it.quantity - 1 }))}
                    disabled={it.quantity <= 1} aria-label="Diminuir quantidade">−</button>
                  <span className="count">{it.quantity}</span>
                  <button onClick={() => act(api.updateItem(char.id, it.id, { quantity: it.quantity + 1 }))}
                    aria-label="Aumentar quantidade">+</button>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn ghost sm" onClick={() => startEdit(it)} title="Editar item" aria-label="Editar item">✎</button>
                  <button className="btn ghost danger sm" onClick={() => act(api.deleteItem(char.id, it.id))}>Remover</button>
                </div>
              </div>
            </div>
          )
        ))}
        <div className="add-item cols">
          <input placeholder="Nome do item*" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input placeholder="Dano / Defesa" value={form.stats} onChange={(e) => setForm({ ...form, stats: e.target.value })} />
          <input placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div style={{ marginTop: 10 }}>
          <button className="btn accent" onClick={add} disabled={!canAdd}>+ Adicionar item</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function CoinsPanel({ char, act }) {
  const LABELS = { cp: 'PC', sp: 'PP', ep: 'PE', gp: 'PO', pp: 'PL' };
  return (
    <div className="panel">
      <h3>Moedas</h3>
      <div className="body">
        <div className="coins">
          {['cp', 'sp', 'ep', 'gp', 'pp'].map((k) => (
            <div className="coin" key={k}>
              <label>{LABELS[k]}</label>
              <input type="number" value={char.coins[k]}
                onChange={(e) => act(api.setCoins(char.id, { [k]: parseInt(e.target.value, 10) || 0 }))} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function TraitsPanel({ char }) {
  const CAT = { race: 'Espécie', class: 'Classe', subclass: 'Subclasse', feat: 'Talento', homebrew: 'Homebrew' };
  const cats = [...new Set(char.traits.map((t) => t.category))];
  return (
    <div className="panel">
      <h3>Traços &amp; Características</h3>
      <div className="body">
        {cats.map((cat) => (
          <div key={cat}>
            <div className="tagline" style={{ margin: '8px 0 4px' }}>{CAT[cat] || cat}</div>
            {char.traits.filter((t) => t.category === cat).map((t) => (
              <div className="item-row" key={t.id}>
                <div className="info"><b style={{ color: 'var(--accent)' }}>{t.name}</b><div className="d">{t.description}</div></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const ALIGNMENTS = [
  'Leal e Bom', 'Neutro e Bom', 'Caótico e Bom',
  'Leal e Neutro', 'Neutro', 'Caótico e Neutro',
  'Leal e Mau', 'Neutro e Mau', 'Caótico e Mau',
];

function AlignmentField({ charId, value, act }) {
  const options = !value || ALIGNMENTS.includes(value) ? ALIGNMENTS : [value, ...ALIGNMENTS];
  return (
    <div className="lore-field">
      <label>Alinhamento</label>
      <select value={value || ''} onChange={(e) => act(api.setAlignment(charId, e.target.value))}>
        {!value && <option value="">Selecione...</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------------------
function LorePanel({ char, act }) {
  // Bloco 7: "Anotações de sessão" (field=notes) saiu daqui e virou o drawer do caderninho
  // no topo. Evita dado duplicado — a lore agora e so o "sobre o personagem".
  const fields = char.lore.filter((l) => l.field !== 'notes');
  return (
    <div className="panel">
      <h3>Lore</h3>
      <div className="body">
        <AlignmentField charId={char.id} value={char.alignment} act={act} />
        {fields.map((l) => <LoreField key={l.id} charId={char.id} lore={l} act={act} />)}
      </div>
    </div>
  );
}

function LoreField({ charId, lore, act }) {
  const [val, setVal] = useState(lore.content || '');
  const [saved, setSaved] = useState(false);
  // salva ao sair do campo (onBlur) — simples e confiavel
  function save() {
    if (val === (lore.content || '')) return;
    act(api.setLore(charId, lore.id, val));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }
  return (
    <div className="lore-field">
      <label>{lore.label}{saved && <span className="saved-hint">salvo ✓</span>}</label>
      <textarea value={val} onChange={(e) => setVal(e.target.value)} onBlur={save}
        rows={lore.field === 'history' ? 5 : 3} />
    </div>
  );
}
