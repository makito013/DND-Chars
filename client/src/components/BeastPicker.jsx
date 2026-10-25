import Modal from './Modal.jsx';
import { BeastPhoto, formatCr } from './BeastCard.jsx';

function attackSummary(beast, noAttack) {
  const attacks = beast.attacks || [];
  if (noAttack || attacks.length === 0) return 'Sem ataque';
  if (beast.multiattack) return `${attacks.length} ataques`;
  return `${attacks[0].name} +${attacks[0].bonus}`;
}

// Beast choice list shared by Wild Shape, familiar and Conjure Animals.
// `beasts` is null while loading. `noAttack` is set for familiars (they never attack).
export default function BeastPicker({ title, beasts, actionLabel, onPick, onClose, notice, noAttack, busy }) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      {notice && <div className="cast-warn">{notice}</div>}
      {beasts == null && <div className="dim">Carregando...</div>}
      {beasts && beasts.length === 0 && <div className="dim">Nenhuma fera disponível.</div>}
      {(beasts || []).map((b) => (
        <div className="pick-row" key={b.key}>
          <BeastPhoto beast={b} className="pick-photo" />
          <div className="pick-info">
            <b>{b.name}</b> <span className="dim pick-sub">{b.size} · ND {formatCr(b.cr)}</span>
            <div className="bc-chips">
              <span className="bc-chip">CA {b.ac}</span>
              <span className="bc-chip">PV {b.hp}</span>
              <span className="bc-chip">{attackSummary(b, noAttack)}</span>
            </div>
          </div>
          <button className="btn accent sm" disabled={busy} onClick={() => onPick(b)}>{actionLabel}</button>
        </div>
      ))}
    </Modal>
  );
}
