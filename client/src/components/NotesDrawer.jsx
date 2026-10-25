import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

// Drawer lateral de anotacoes de sessao (Bloco 7).
// Painel deslizante (nao modal centralizado) acionado pelo caderninho no topo.
// Edita a mesma linha de lore (field=notes); salva no onBlur (padrao do app).

const WIDTH_STORAGE_KEY = 'notesDrawerWidth';
const MIN_WIDTH = 320;
const MAX_WIDTH = 900;
const DEFAULT_WIDTH = 420;

function loadStoredWidth() {
  const raw = Number(localStorage.getItem(WIDTH_STORAGE_KEY));
  if (!raw || Number.isNaN(raw)) return DEFAULT_WIDTH;
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, raw));
}

export default function NotesDrawer({ charId, lore, act, onClose }) {
  const [val, setVal] = useState(lore.content || '');
  const [saved, setSaved] = useState(false);
  const [width, setWidth] = useState(loadStoredWidth);
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 640px)').matches);
  const dragRef = useRef(null); // { startX, startWidth } enquanto arrasta a alca

  // sincroniza se o conteudo mudar por fora (ex: level-up anexa uma linha)
  useEffect(() => { setVal(lore.content || ''); }, [lore.content]);

  // fecha com ESC
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // esconde a alca de redimensionar em telas estreitas (drawer ja ocupa a largura toda)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  function save() {
    if (val === (lore.content || '')) return;
    act(api.setLore(charId, lore.id, val));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  // o drawer abre pela direita, entao arrastar a alca (borda esquerda) para a
  // esquerda deve AUMENTAR a largura: delta = deslocamento invertido do ponteiro.
  function onResizeMove(e) {
    if (!dragRef.current) return;
    const delta = dragRef.current.startX - e.clientX;
    setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, dragRef.current.startWidth + delta)));
  }

  function onResizeEnd() {
    dragRef.current = null;
    document.body.classList.remove('drawer-resizing');
    window.removeEventListener('pointermove', onResizeMove);
    window.removeEventListener('pointerup', onResizeEnd);
    setWidth((w) => { localStorage.setItem(WIDTH_STORAGE_KEY, String(w)); return w; });
  }

  function onResizeStart(e) {
    dragRef.current = { startX: e.clientX, startWidth: width };
    document.body.classList.add('drawer-resizing');
    window.addEventListener('pointermove', onResizeMove);
    window.addEventListener('pointerup', onResizeEnd);
  }

  // limpeza de seguranca se o componente desmontar no meio de um arrasto
  useEffect(() => () => {
    document.body.classList.remove('drawer-resizing');
    window.removeEventListener('pointermove', onResizeMove);
    window.removeEventListener('pointerup', onResizeEnd);
  }, []);

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside className="drawer" style={isDesktop ? { width: `${width}px` } : undefined} onClick={(e) => e.stopPropagation()}>
        {isDesktop && (
          <div className="drawer-resize-handle" onPointerDown={onResizeStart} aria-hidden="true" />
        )}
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
