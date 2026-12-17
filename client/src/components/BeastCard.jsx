import { useState } from 'react';
import useConfirmTap from '../useConfirmTap.js';

// Shared beast display helpers (also used by BeastPicker and EffectsDock).
const CR_LABEL = { '1/8': '⅛', '1/4': '¼', '1/2': '½' };
export const formatCr = (cr) => CR_LABEL[cr] || cr;

const SPEED_LABEL = { swim: 'nadar', climb: 'escalar', fly: 'voar', burrow: 'escavar' };
export function speedChips(speed) {
  return Object.entries(speed || {}).map(([k, v]) => (k === 'walk' ? v : `${SPEED_LABEL[k] || k} ${v}`));
}

const sign = (v) => (v >= 0 ? `+${v}` : `${v}`);
const ABILITY_ORDER = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];

// Photo from /beasts/<photo>, falling back to the emoji when missing or broken.
export function BeastPhoto({ beast, className }) {
  const [broken, setBroken] = useState(false);
  if (beast.photo && !broken) {
    return <img className={className} src={`/beasts/${beast.photo}`} alt="" loading="lazy" onError={() => setBroken(true)} />;
  }
  return <span className={`${className} emoji`} aria-hidden="true">{beast.emoji}</span>;
}

function Attack({ a }) {
  const noDamage = !a.damage || a.damage === '—';
  return (
    <div className="bc-atk">
      <b>{a.name}</b> {sign(a.bonus)}
      {!noDamage && <> · {a.damage} {a.damageType}</>}
      {a.notes && <div className="bc-note">{a.notes}</div>}
    </div>
  );
}

const END_LABEL = { wild_shape: 'Voltar à forma normal', summon: 'Encerrar invocação', familiar: 'Dispensar familiar' };

export default function BeastCard({ effect, ownerName, busy, maxHeight, onHp, onEnd, onMinimize }) {
  const [more, setMore] = useState(false);
  const end = useConfirmTap(onEnd);
  const { beast, hp, kind } = effect;
  const isWild = kind === 'wild_shape';
  const isFamiliar = kind === 'familiar';
  const subtitle = isFamiliar ? 'Familiar' : effect.tiedToConcentration ? 'Concentração · até 1h' : null;
  const knockedOut = isWild && hp[0] === 0;

  function change(index, delta) {
    const next = hp.map((v, i) => (i === index ? Math.max(0, Math.min(beast.hp, v + delta)) : v));
    onHp(next);
  }

  return (
    <div className={`beast-card ${isWild ? 'tr' : 'inv'}`} style={{ maxHeight }}>
      <div className="bc-top">
        <BeastPhoto beast={beast} className="bc-photo" />
        <div className="bc-head">
          <div>
            <span className={`bc-tag ${isWild ? 'tr' : 'inv'}`}>{isWild ? 'TRANSFORMAÇÃO' : 'INVOCAÇÃO'}</span>
            {subtitle && <span className="dim bc-sub"> {subtitle}</span>}
          </div>
          <b className="bc-name">{beast.name}{hp.length > 1 ? ` ×${hp.length}` : ''}</b>
          <div className="bc-chips">
            <span className="bc-chip">{beast.size}</span>
            <span className="bc-chip">CA {beast.ac}</span>
            {speedChips(beast.speed).map((s) => <span className="bc-chip" key={s}>{s}</span>)}
          </div>
        </div>
        <button className="bc-min" onClick={onMinimize} aria-label="Minimizar">_</button>
      </div>

      {knockedOut && (
        <div className="bc-alert">
          Voltou à forma normal: desconte na vida do {ownerName} o dano que passou de 0
        </div>
      )}

      <div className="bc-hp-list">
        {hp.map((v, i) => (
          <div className={`bc-hp ${v === 0 ? 'down' : ''}`} key={i}>
            <span className="bc-hp-label">{hp.length === 1 ? 'PV' : `${beast.name} ${i + 1}`}</span>
            <span className="bc-hp-ctrl">
              <button onClick={() => change(i, -1)} disabled={busy || v <= 0} aria-label="Tirar 1 PV">−</button>
              <span className="bc-hp-val"><b>{v}</b>/{beast.hp}</span>
              <button onClick={() => change(i, 1)} disabled={busy || v >= beast.hp} aria-label="Somar 1 PV">+</button>
            </span>
          </div>
        ))}
      </div>

      {isFamiliar ? (
        <div className="bc-atk">
          <b>Sem ataque</b>
          <div className="bc-note">Familiar: pode usar a ação Ajudar e entregar magias de toque.</div>
        </div>
      ) : (
        <>
          {beast.multiattack && <div className="bc-atk"><b>Multiataque:</b> {beast.multiattack}</div>}
          {beast.attacks.map((a, i) => <Attack a={a} key={`${a.name}-${i}`} />)}
          {beast.attacks.length === 0 && <div className="bc-atk"><b>Sem ataque</b></div>}
        </>
      )}

      {!more && beast.traits.map((t) => (
        <div className="bc-trait short" key={t.name}><b>{t.name}:</b> {t.text}</div>
      ))}

      {more && (
        <div className="bc-more">
          <div className="bc-abils">
            {ABILITY_ORDER.map((code) => {
              const score = beast.abilities[code];
              return (
                <div className="bc-abil" key={code}>
                  <span className="dim">{code}</span>
                  <b>{score}</b>
                  <span className="dim">({sign(Math.floor((score - 10) / 2))})</span>
                </div>
              );
            })}
          </div>
          <div className="bc-trait"><b>Sentidos:</b> {beast.senses}</div>
          {beast.traits.map((t) => (
            <div className="bc-trait" key={t.name}><b>{t.name}:</b> {t.text}</div>
          ))}
        </div>
      )}

      <div className="bc-actions">
        <button className="btn ghost sm" onClick={() => setMore((m) => !m)}>{more ? 'Ver menos' : 'Ver mais'}</button>
        <button className={`btn sm danger bc-end ${knockedOut || end.armed ? 'hl' : ''}`} onClick={end.tap} disabled={busy}>
          {end.armed ? 'Tocar de novo para encerrar' : END_LABEL[kind]}
        </button>
      </div>
    </div>
  );
}
