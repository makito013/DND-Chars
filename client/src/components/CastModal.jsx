import { useRef, useState } from 'react';
import Modal from './Modal.jsx';

// Builds the list of ways to use a spell (or a slot-spending action) and the
// warnings that must be shown before using it. Shared with Character.jsx so the
// "cast directly when there is only one choice" rule uses the same data.
export function buildCastOptions(char, { spell, action }) {
  const subject = spell || action;
  const options = [];
  // Free use first, then ritual, then slot levels, so the default tap never burns a slot.
  if (spell) {
    const free = (char.resources || []).find((r) => r.name.startsWith(`${spell.name} (`) && r.current > 0);
    if (free) {
      const source = free.name.slice(spell.name.length + 1).trim(); // "(Fey Touched)"
      options.push({ key: 'free', mode: 'free', label: `Uso gratuito ${source}`, enabled: true });
    }
    if (spell.ritual) options.push({ key: 'ritual', mode: 'ritual', label: 'Como ritual (sem gastar espaço, +10 minutos)', enabled: true });
  }
  for (const u of subject.upcast || []) {
    const slot = char.spellSlots.find((s) => s.level === u.level);
    const total = slot ? slot.total : 0;
    const left = slot ? slot.total - slot.used : 0;
    options.push({ key: `slot-${u.level}`, mode: 'slot', slotLevel: u.level, text: u.text, delta: u.delta, total, left, enabled: left > 0 });
  }
  const warnings = [];
  if (spell && spell.concentration && char.concentration) {
    const src = char.concentration.source;
    warnings.push(`Você está concentrado em ${src}. Lançar esta magia encerra ${src}.`);
  }
  if ((char.effects || []).some((e) => e.kind === 'wild_shape')) {
    warnings.push('Em Forma Selvagem você não pode lançar magias (a concentração continua valendo).');
  }
  return { options, warnings };
}

export function castBody({ spell, action }, opt) {
  const body = spell ? { spellId: spell.id } : { action: action.key };
  body.mode = opt.mode;
  if (opt.mode === 'slot') body.slotLevel = opt.slotLevel;
  return body;
}

function Pips({ total, left }) {
  return (
    <span className="cast-pips" aria-label={`${left} de ${total} espaços`}>
      {Array.from({ length: total }).map((_, i) => (i < left ? '◆' : '◇')).join('')}
    </span>
  );
}

export default function CastModal({ char, spell, action, onCast, onClose, onPickBeasts }) {
  const subject = spell || action;
  const { options, warnings } = buildCastOptions(char, { spell, action });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [summonPick, setSummonPick] = useState(null); // { level, mode } chosen before picking beasts
  const summonLevel = summonPick ? summonPick.level : null;

  async function run(body) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await onCast(body); } finally { lock.current = false; setBusy(false); }
  }

  const summonOptions = spell && spell.summon && summonLevel != null
    ? (spell.summon.optionsByLevel[summonLevel] || []) : null;

  function pick(opt) {
    if (spell && spell.summon) { setSummonPick({ level: opt.mode === 'slot' ? opt.slotLevel : spell.level, mode: opt.mode }); return; }
    run(castBody({ spell, action }, opt));
  }

  return (
    <Modal title={`${action ? 'Usar' : 'Lançar'} ${subject.name}`} onClose={busy ? () => {} : onClose}>
      {warnings.map((w) => <div className="cast-warn" key={w}>{w}</div>)}

      {summonOptions ? (
        <>
          <div className="dim" style={{ marginBottom: 6 }}>Escolha as criaturas (espaço de nível {summonLevel}):</div>
          {summonOptions.length === 0 && <div className="dim">Nenhuma opção disponível.</div>}
          {summonOptions.map((o) => (
            <button key={`${o.cr}-${o.count}`} className="cast-opt" disabled={busy}
              onClick={() => onPickBeasts(o.cr, o.count, summonLevel, summonPick.mode)}>
              <b>{o.count} de ND {o.cr}</b>
            </button>
          ))}
          <div className="cast-actions">
            <button className="btn ghost" onClick={() => setSummonPick(null)} disabled={busy}>Voltar</button>
          </div>
        </>
      ) : (
        <>
          <div className="dim" style={{ marginBottom: 6 }}>
            {action ? 'Escolha o espaço de magia:' : 'Escolha como lançar:'}
          </div>
          {options.map((o) => (
            <button key={o.key} className="cast-opt" disabled={busy || !o.enabled} onClick={() => pick(o)}>
              {o.mode === 'slot' ? (
                <>
                  <b>Nível {o.slotLevel}</b> <Pips total={o.total} left={o.left} />
                  {!o.enabled && <span className="dim"> (sem espaço)</span>}
                  <br />
                  <span>{o.text}</span>
                  {o.delta && <span className="cast-plus"> ({o.delta})</span>}
                </>
              ) : <b>{o.label}</b>}
            </button>
          ))}
          <div className="cast-actions">
            <button className="btn ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          </div>
        </>
      )}
    </Modal>
  );
}
