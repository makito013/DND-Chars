import { useState } from 'react';
import Modal from './Modal.jsx';
import { BeastPhoto, formatCr } from './BeastCard.jsx';

function attackSummary(beast, noAttack) {
  const attacks = beast.attacks || [];
  if (noAttack || attacks.length === 0) return 'Sem ataque';
  if (beast.multiattack) return `${attacks.length} ataques`;
  return `${attacks[0].name} +${attacks[0].bonus}`;
}

function BeastRow({ beast, noAttack, children }) {
  return (
    <div className="pick-row">
      <BeastPhoto beast={beast} className="pick-photo" />
      <div className="pick-info">
        <b>{beast.name}</b> <span className="dim pick-sub">{beast.size} · ND {formatCr(beast.cr)}</span>
        <div className="bc-chips">
          <span className="bc-chip">CA {beast.ac}</span>
          <span className="bc-chip">PV {beast.hp}</span>
          <span className="bc-chip">{attackSummary(beast, noAttack)}</span>
        </div>
      </div>
      {children}
    </div>
  );
}

// Beast choice list shared by Wild Shape, familiar and Conjure Animals.
// `beasts` is null while loading; each beast carries `seen`. Only seen beasts can be picked;
// the unseen ones sit in a collapsed section with a "Já vi" button to mark them.
// `noAttack` is set for familiars (they never attack).
export default function BeastPicker({ title, beasts, actionLabel, onPick, onMarkSeen, onClose, notice, noAttack, busy }) {
  const [showUnseen, setShowUnseen] = useState(false);
  const seen = (beasts || []).filter((b) => b.seen);
  const unseen = (beasts || []).filter((b) => !b.seen);
  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      {notice && <div className="cast-warn">{notice}</div>}
      {beasts == null && <div className="dim">Carregando...</div>}
      {beasts && seen.length === 0 && <div className="dim">Nenhuma fera que você já viu está disponível.</div>}
      {seen.map((b) => (
        <BeastRow key={b.key} beast={b} noAttack={noAttack}>
          <button className="btn accent sm" disabled={busy} onClick={() => onPick(b)}>{actionLabel}</button>
        </BeastRow>
      ))}
      {unseen.length > 0 && (
        <div className="pick-unseen">
          <button className="btn ghost sm" onClick={() => setShowUnseen((v) => !v)}>
            {showUnseen ? '▾' : '▸'} Bichos que ainda não vi ({unseen.length})
          </button>
          {showUnseen && unseen.map((b) => (
            <BeastRow key={b.key} beast={b} noAttack={noAttack}>
              <button className="btn ghost sm" disabled={busy} onClick={() => onMarkSeen(b)}>Já vi</button>
            </BeastRow>
          ))}
        </div>
      )}
    </Modal>
  );
}
