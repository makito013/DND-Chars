import Modal from './Modal.jsx';

const LEVELS = ['Truque', '1º Nível', '2º Nível', '3º Nível', '4º Nível', '5º Nível',
  '6º Nível', '7º Nível', '8º Nível', '9º Nível'];

// Modal com informacoes completas da magia.
export default function SpellModal({ spell, onClose }) {
  if (!spell) return null;
  return (
    <Modal title={spell.name} onClose={onClose}>
      <div className="kv">
        <span className="k">Nível</span><span>{LEVELS[spell.level] || spell.level}{spell.school ? ` · ${spell.school}` : ''}</span>
        {spell.casting_time && (<><span className="k">Conjuração</span><span>{spell.casting_time}</span></>)}
        {spell.range && (<><span className="k">Alcance</span><span>{spell.range}</span></>)}
        {spell.components && (<><span className="k">Componentes</span><span>{spell.components}</span></>)}
        {spell.duration && (<><span className="k">Duração</span><span>{spell.duration}{spell.concentration ? ' (Concentração)' : ''}</span></>)}
        {spell.save_dc && (<><span className="k">CD / Ataque</span><span>{spell.save_dc}</span></>)}
        {spell.ritual ? (<><span className="k">Ritual</span><span>Sim</span></>) : null}
        {spell.always_prepared ? (<><span className="k">Estado</span><span>Sempre preparada (juramento/talento)</span></>) : null}
      </div>
      {spell.description && <p className="desc">{spell.description}</p>}
    </Modal>
  );
}
