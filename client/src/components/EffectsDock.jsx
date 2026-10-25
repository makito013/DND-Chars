import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import BeastCard, { BeastPhoto } from './BeastCard.jsx';

// Minimized/open state is per device (browser storage). Default is open.
const storageKey = (effectId) => `dnd:effect-min:${effectId}`;
function readMin(effectId) {
  try { return localStorage.getItem(storageKey(effectId)) === '1'; } catch { return false; }
}
function writeMin(effectId, minimized) {
  try { localStorage.setItem(storageKey(effectId), minimized ? '1' : '0'); } catch { /* storage unavailable */ }
}
function forgetMin(effectId) {
  try { localStorage.removeItem(storageKey(effectId)); } catch { /* storage unavailable */ }
}

function bubbleLabel(e) {
  if (e.kind === 'wild_shape') return `TRANSF. ${e.hp[0]}/${e.beast.hp}`;
  if (e.kind === 'summon') return `INVOC. ×${e.hp.length}`;
  return 'INVOC. Familiar';
}

// Floating dock (bottom-right) with one bubble or card per active beast effect.
export default function EffectsDock({ char, act }) {
  const effects = (char.effects || []).filter((e) => e.beast);
  // In-memory copy of the stored flags, so the dock still works when storage is blocked.
  const [mins, setMins] = useState({});
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const seen = useRef(null);
  const ids = effects.map((e) => e.id).join(',');

  const isMin = (effectId) => (effectId in mins ? mins[effectId] : readMin(effectId));

  function setMany(updates) {
    Object.entries(updates).forEach(([effectId, minimized]) => writeMin(effectId, minimized));
    setMins((m) => ({ ...m, ...updates }));
  }

  // A newly created effect opens and minimizes the others; ended effects drop their stored flag.
  useEffect(() => {
    const current = new Set(effects.map((e) => e.id));
    if (seen.current === null) { seen.current = current; return; }
    const added = [...current].filter((x) => !seen.current.has(x));
    [...seen.current].filter((x) => !current.has(x)).forEach(forgetMin);
    if (added.length > 0) {
      const newest = Math.max(...added);
      const updates = {};
      current.forEach((x) => { updates[x] = x !== newest; });
      setMany(updates);
    }
    seen.current = current;
  }, [ids]);

  // At most one card open: the newest effect that is not minimized.
  const openEffect = [...effects].reverse().find((e) => !isMin(e.id)) || null;
  const bubbles = effects.filter((e) => e !== openEffect);

  function open(effectId) {
    const updates = {};
    effects.forEach((e) => { updates[e.id] = e.id !== effectId; });
    setMany(updates);
  }

  async function runLocked(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await fn(); } finally { lock.current = false; setBusy(false); }
  }

  if (effects.length === 0) return null;

  // Keep the card clear of the top bar: reserve room for the bubbles row and the page header.
  const reserve = 130 + (bubbles.length > 0 ? 80 : 0);
  const maxHeight = `min(70vh, calc(100dvh - ${reserve}px))`;

  return (
    <div className="effects-dock">
      {bubbles.length > 0 && (
        <div className={`dock-bubbles ${openEffect ? 'row' : ''}`}>
          {bubbles.map((e) => (
            <button key={e.id} className={`dock-bubble ${e.kind === 'wild_shape' ? 'tr' : 'inv'}`}
              onClick={() => open(e.id)} aria-label={`Abrir ${e.beast.name}`}>
              <BeastPhoto beast={e.beast} className="dock-photo" />
              <span className="dock-lbl">{bubbleLabel(e)}</span>
            </button>
          ))}
        </div>
      )}
      {openEffect && (
        <BeastCard
          key={openEffect.id}
          effect={openEffect}
          ownerName={char.nickname || char.name}
          busy={busy}
          maxHeight={maxHeight}
          onHp={(hp) => runLocked(() => act(api.setEffectHp(char.id, openEffect.id, hp)))}
          onEnd={() => runLocked(() => act(api.endEffect(char.id, openEffect.id)))}
          onMinimize={() => setMany({ [openEffect.id]: true })}
        />
      )}
    </div>
  );
}
