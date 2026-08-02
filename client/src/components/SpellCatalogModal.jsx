import { useEffect, useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import { api } from '../api.js';

const LEVEL_LABEL = (l) => (l === 0 ? 'Truques' : `Nível ${l}`);

// Modal do catalogo oficial de magias (Bloco 3/4/5).
// Lista todas as magias da classe filtradas pelo nivel de magia acessivel,
// e chama onPick(spell) quando o usuario escolhe uma. Reaproveitado tanto pela
// troca de magia (Character) quanto pelo wizard de level-up.
//
// Fase 2: `suggestedNames` (opcional) destaca com um badge as linhas cujo nome
// bate com a sugestao do passo `spells` do steps_json (ex: magias de juramento).
export default function SpellCatalogModal({ klass, maxLevel = 0, excludeNames = [], suggestedNames = [], title, onPick, onClose }) {
  const [catalog, setCatalog] = useState(null);
  const [err, setErr] = useState(null);
  const [expanded, setExpanded] = useState(null); // id da magia com descricao aberta
  const [query, setQuery] = useState('');

  useEffect(() => {
    api.getSpellCatalog(klass).then(setCatalog).catch((e) => setErr(e.message));
  }, [klass]);

  const exclude = useMemo(() => new Set(excludeNames.map((n) => n.toLowerCase())), [excludeNames]);
  const suggested = useMemo(() => new Set(suggestedNames.map((n) => n.toLowerCase())), [suggestedNames]);

  const byLevel = useMemo(() => {
    if (!catalog) return {};
    const q = query.trim().toLowerCase();
    const groups = {};
    for (const s of catalog) {
      if (s.level > 0 && s.level > maxLevel) continue;       // nivel ainda nao acessivel
      if (exclude.has(s.name.toLowerCase())) continue;       // ja possui
      if (q && !s.name.toLowerCase().includes(q)) continue;  // filtro de busca
      (groups[s.level] = groups[s.level] || []).push(s);
    }
    return groups;
  }, [catalog, maxLevel, exclude, query]);

  const levels = Object.keys(byLevel).map(Number).sort((a, b) => a - b);

  return (
    <Modal title={title || `Magias de ${klass}`} onClose={onClose}>
      {err && <div className="err-banner">{err}</div>}
      {!catalog ? (
        <div className="center">Carregando catálogo...</div>
      ) : (
        <>
          <input className="catalog-search" placeholder="Buscar magia..." value={query}
            onChange={(e) => setQuery(e.target.value)} />
          {levels.length === 0 && <p className="dim">Nenhuma magia disponível para escolher.</p>}
          {levels.map((lvl) => (
            <div key={lvl}>
              <div className="level-head">{LEVEL_LABEL(lvl)}</div>
              {byLevel[lvl].map((s) => (
                <div className={`catalog-row ${suggested.has(s.name.toLowerCase()) ? 'suggested' : ''}`} key={s.id}>
                  <div className="info">
                    <b>{s.name} {s.concentration ? <span className="tag">C</span> : null} {s.ritual ? <span className="tag">R</span> : null}
                      {suggested.has(s.name.toLowerCase()) && <span className="badge suggested-badge">sugerida</span>}</b>
                    <span className="sub">{s.school}{s.casting_time ? ` · ${s.casting_time}` : ''}{s.range ? ` · ${s.range}` : ''}</span>
                    {expanded === s.id && s.description && <div className="d">{s.description}</div>}
                    {s.description && (
                      <button className="link-btn" onClick={() => setExpanded(expanded === s.id ? null : s.id)}>
                        {expanded === s.id ? 'ocultar' : 'ver descrição'}
                      </button>
                    )}
                  </div>
                  <button className="btn accent sm" onClick={() => onPick(s)}>Escolher</button>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </Modal>
  );
}
