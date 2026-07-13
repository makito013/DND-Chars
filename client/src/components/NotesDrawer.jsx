import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Drawer lateral de anotacoes de sessao (Bloco 7).
// Painel deslizante (nao modal centralizado) acionado pelo caderninho no topo.
// Edita a mesma linha de lore (field=notes); salva no onBlur (padrao do app).
export default function NotesDrawer({ charId, lore, act, onClose }) {
  const [val, setVal] = useState(lore.content || '');
  const [saved, setSaved] = useState(false);

  // sincroniza se o conteudo mudar por fora (ex: level-up anexa uma linha)
  useEffect(() => { setVal(lore.content || ''); }, [lore.content]);

  // fecha com ESC
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function save() {
    if (val === (lore.content || '')) return;
    act(api.setLore(charId, lore.id, val));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>📓 {lore.label}</h2>
          <button className="x" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <div className="drawer-body">
          {saved && <div className="saved-hint block">salvo ✓</div>}
          <textarea autoFocus value={val} onChange={(e) => setVal(e.target.value)} onBlur={save}
            placeholder="Anote aqui o que rolar na sessão..." />
          <p className="dim" style={{ fontSize: '.72rem', marginTop: 8 }}>Salvo automaticamente ao sair do campo.</p>
        </div>
      </aside>
    </div>
  );
}
