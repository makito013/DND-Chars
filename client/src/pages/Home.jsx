import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

// Tela inicial: lista personagens vindos da API (nao hardcoded).
// Adicionar um 3o personagem = inserir no banco; aparece aqui automaticamente.
export default function Home() {
  const [chars, setChars] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api.listCharacters().then(setChars).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="wrap"><div className="err-banner">Falha ao carregar: {err}</div></div>;
  if (!chars) return <div className="center">Carregando...</div>;

  return (
    <div className="wrap">
      <h1 className="home-title">Fichas de D&amp;D</h1>
      <p className="home-sub">Selecione um personagem</p>
      <div className="card-grid">
        {chars.map((c) => (
          <Link key={c.id} to={`/personagem/${c.id}`} className="char-card" style={{ '--cc': c.color }}>
            <div className="emoji">{c.icon || '🎲'}</div>
            <div>
              <h2>{c.name}</h2>
              <div className="meta">{c.race} · {c.klass} {c.subclass ? `(${c.subclass})` : ''} · Nível {c.level}</div>
              <div className="hp">❤️ {c.hp_current}/{c.hp_max} PV</div>
            </div>
          </Link>
        ))}
      </div>
      <p className="footer-note">Gerenciador compacto · dados em tempo real via API</p>
    </div>
  );
}
