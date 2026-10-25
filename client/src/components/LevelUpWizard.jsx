import { useEffect, useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import SpellCatalogModal from './SpellCatalogModal.jsx';
import { api } from '../api.js';

// Wizard de level-up data-driven: renderiza os passos vindos da API
// (GET /levelup) e, ao finalizar, aplica (POST /levelup) as escolhas coletadas.
//
// Bloco 5: o passo do tipo `spells` deixou de usar as sugestoes fixas do steps_json
// para escolha livre — agora reaproveita o catalogo oficial da classe (mesmo modal do
// Bloco 4), respeitando o novo nivel de magia liberado por este level-up. Magias
// `always_prepared` (juramento/talento) do steps_json continuam sendo adicionadas
// automaticamente, sem passar pelo catalogo.
export default function LevelUpWizard({ character, onClose, onApplied }) {
  const [guide, setGuide] = useState(null);
  const [err, setErr] = useState(null);
  const [idx, setIdx] = useState(0);
  const [hpMax, setHpMax] = useState(null);
  const [picks, setPicks] = useState([]);      // magias escolhidas no catalogo (objetos)
  const [choices, setChoices] = useState({});  // stepIdx -> option string (radio)
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getLevelup(character.id).then((g) => {
      setGuide(g);
      const hpStep = g.steps.find((s) => s.type === 'hp');
      setHpMax(character.hp_max + (hpStep ? (hpStep.average || 0) : 0));
    }).catch((e) => setErr(e.message));
  }, [character.id]);

  const steps = guide?.steps || [];
  // Passo sintetico adicional (Fase 2): tela de resumo final, client-side apenas —
  // nao existe no steps_json, entao funciona de graca para qualquer nivel/classe futura.
  const totalSteps = steps.length + 1;
  const isSummaryStep = idx === steps.length;
  const step = isSummaryStep ? null : steps[idx];
  const isLast = idx === totalSteps - 1;

  // magias always_prepared (juramento/talento) definidas no guia: entram automaticamente
  const autoSpells = useMemo(() => {
    const out = [];
    steps.forEach((s) => {
      if (s.type === 'spells' && Array.isArray(s.spells)) {
        s.spells.forEach((sp) => { if (sp.always_prepared) out.push(sp); });
      }
    });
    return out;
  }, [steps]);

  // maior nivel de magia liberado apos este level-up (atual + slots deste guia)
  const maxSpellLevel = useMemo(() => {
    const lvls = character.spellSlots.filter((s) => s.total > 0).map((s) => s.level);
    steps.forEach((s) => {
      if (s.type === 'slots' && Array.isArray(s.slots)) s.slots.forEach((sl) => lvls.push(sl.level));
    });
    return lvls.length ? Math.max(0, ...lvls) : 0;
  }, [character.spellSlots, steps]);

  const payload = useMemo(() => {
    if (!guide) return {};
    const slots = [];
    const resources = [];
    const logParts = [];
    const traits = [];
    let feat = null;
    steps.forEach((s, si) => {
      // caracteristica de classe/subclasse ganha no nivel (ex.: Ataque Extra) vira
      // entrada em Tracos & Caracteristicas, em vez de ficar so no texto do passo
      if (s.trait && s.trait.name) traits.push(s.trait);
      if (s.type === 'slots' && Array.isArray(s.slots)) slots.push(...s.slots);
      if (s.type === 'resource' && s.resourceName) resources.push({ name: s.resourceName, max: s.max });
      if (s.type === 'choice' && choices[si]) {
        logParts.push(`${s.title}: ${choices[si]}`);
        const parsed = parseFeatChoice(choices[si]);
        if (parsed) feat = parsed;
      }
    });
    const spells = [...autoSpells, ...picks];
    return { hp_max: hpMax, slots, spells, resources, traits, log: logParts.join(' | ') || null, feat };
  }, [guide, steps, hpMax, autoSpells, picks, choices]);

  async function finish() {
    setSaving(true);
    try {
      const updated = await api.applyLevelup(character.id, payload);
      onApplied(updated);
    } catch (e) {
      setErr(e.message);
      setSaving(false);
    }
  }

  const title = guide ? `Subir para o Nível ${guide.level}` : 'Subir de Nível';
  // nomes ja possuidos ou ja escolhidos, para nao oferecer duplicados no catalogo
  const excludeNames = [...character.spells.map((s) => s.name), ...autoSpells.map((s) => s.name), ...picks.map((s) => s.name)];

  return (
    <Modal title={title} onClose={onClose}>
      {err && <div className="err-banner">{err}</div>}
      {!guide ? (
        <div className="center">Carregando guia...</div>
      ) : (
        <>
          {!guide.configured && (
            <div className="warn">Este nível ainda não tem conteúdo detalhado cadastrado. Um passo genérico
              é oferecido: ajuste o PV e edite o resto manualmente pela ficha.</div>
          )}
          <div className="wz-progress">Etapa {idx + 1} de {totalSteps}</div>
          <div className="wz-steps">
            {Array.from({ length: totalSteps }, (_, i) => (
              <div key={i} className={`wz-dot ${i === idx ? 'active' : ''} ${i < idx ? 'done' : ''}`}>
                {i < idx ? '✓' : i + 1}
              </div>
            ))}
          </div>

          <div className="wz-step">
            {step ? (
              <>
                <h3>{step.title || guide.title}</h3>
                {step.body && <div className="body-text">{step.body}</div>}

                {step.type === 'hp' && (
                  <>
                    <HpBeforeAfter before={character.hp_max} after={hpMax} />
                    <div className="hp-field" style={{ maxWidth: 180 }}>
                      <label>Novo PV Máximo</label>
                      <input type="number" value={hpMax ?? ''} onChange={(e) => setHpMax(parseInt(e.target.value, 10) || 0)} />
                    </div>
                  </>
                )}

                {step.type === 'slots' && Array.isArray(step.slots) && (
                  <ul>{step.slots.map((sl, i) => <li key={i}>Nível {sl.level}: <b>{sl.total}</b> espaços</li>)}</ul>
                )}

                {step.type === 'resource' && (
                  <ResourceBeforeAfter resource={findResource(character, step.resourceName)} after={step.max} name={step.resourceName} />
                )}

                {step.type === 'spells' && (
                  <SpellStep
                    step={step}
                    autoSpells={step.spells ? step.spells.filter((sp) => sp.always_prepared) : []}
                    picks={picks}
                    onRemovePick={(name) => setPicks((p) => p.filter((s) => s.name !== name))}
                    onOpenCatalog={() => setCatalogOpen(true)}
                  />
                )}

                {step.type === 'choice' && Array.isArray(step.options) && step.options.map((opt, oi) => (
                  <label key={oi} className="wz-opt">
                    <input type="radio" name={`choice-${idx}`} checked={choices[idx] === opt}
                      onChange={() => setChoices((c) => ({ ...c, [idx]: opt }))} />
                    <span>{opt}</span>
                  </label>
                ))}

                {step.type === 'checklist' && Array.isArray(step.items) && (
                  <ul>{step.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
                )}
              </>
            ) : (
              <SummaryStep guide={guide} character={character} hpMax={hpMax} payload={payload} steps={steps} />
            )}
          </div>

          <div className="wz-nav">
            <button className="btn ghost" onClick={() => (idx === 0 ? onClose() : setIdx(idx - 1))}>
              {idx === 0 ? 'Cancelar' : '← Voltar'}
            </button>
            {isLast ? (
              <button className="btn accent" onClick={finish} disabled={saving}>
                {saving ? 'Aplicando...' : `Confirmar Nível ${guide.level}`}
              </button>
            ) : (
              <button className="btn accent" onClick={() => setIdx(idx + 1)}>Avançar →</button>
            )}
          </div>
        </>
      )}

      {catalogOpen && (
        <SpellCatalogModal
          klass={character.klass}
          maxLevel={maxSpellLevel}
          excludeNames={excludeNames}
          suggestedNames={step && step.type === 'spells' ? spellStepSuggestedNames(step) : []}
          title={`Escolher magia — ${character.klass}`}
          onClose={() => setCatalogOpen(false)}
          onPick={(picked) => {
            setPicks((p) => (p.some((s) => s.name === picked.name) ? p : [...p, picked]));
            setCatalogOpen(false);
          }}
        />
      )}
    </Modal>
  );
}

// Passo de magias: mostra as automaticas (juramento/talento) e a escolha livre via catalogo.
function SpellStep({ step, autoSpells, picks, onRemovePick, onOpenCatalog }) {
  const hasChoice = !step.spells || step.spells.some((sp) => !sp.always_prepared) || step.spells.length === 0;
  return (
    <>
      {autoSpells.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div className="tagline" style={{ marginBottom: 6 }}>Adicionadas automaticamente</div>
          {autoSpells.map((sp, i) => (
            <div key={i} className="wz-opt" style={{ opacity: .85 }}>
              <span>
                <b>{sp.name}</b> <span className="badge">automática</span>
                {sp.description ? <div className="dim" style={{ fontSize: '.8rem' }}>{sp.description}</div> : null}
              </span>
            </div>
          ))}
        </div>
      )}

      {hasChoice && (
        <div>
          <div className="tagline" style={{ marginBottom: 6 }}>Escolher do catálogo da classe</div>
          {picks.length === 0 && <p className="dim" style={{ fontSize: '.85rem' }}>Nenhuma escolhida ainda.</p>}
          {picks.map((sp) => (
            <div key={sp.name} className="wz-opt">
              <span>
                <b>{sp.name}</b> <span className="dim" style={{ fontSize: '.78rem' }}>
                  ({sp.level === 0 ? 'Truque' : `Nível ${sp.level}`}{sp.school ? ` · ${sp.school}` : ''})
                </span>
              </span>
              <button className="btn ghost danger sm" onClick={() => onRemovePick(sp.name)}>remover</button>
            </div>
          ))}
          <button className="btn accent" style={{ marginTop: 8 }} onClick={onOpenCatalog}>+ Adicionar magia do catálogo</button>
        </div>
      )}
    </>
  );
}

// Descricoes completas dos talentos oferecidos nos guias de level-up (server/seed.js),
// para que a entrada gerada em Tracos & Caracteristicas (categoria feat) explique o
// talento de verdade, em vez de um texto generico. Chave = nome do talento sem o
// sufixo parentetico usado nas opcoes (ex.: "Great Weapon Master (+10 dano)" -> chave
// "Great Weapon Master"), resolvida por baseFeatName().
const FEAT_DESCRIPTIONS = {
  'Great Weapon Master': `Você luta com armas corpo a corpo pesadas com força bruta, abrindo mão de precisão em troca de dano:
- Golpe pesado: ao tirar um crítico ou reduzir uma criatura a 0 PV com uma arma corpo a corpo, você pode fazer um ataque corpo a corpo adicional como ação bônus.
- -5/+10: antes de rolar uma jogada de ataque corpo a corpo com uma arma à qual é proficiente, você pode escolher sofrer -5 nessa jogada; se acertar, o dano recebe +10.

Exemplo de uso: com machado grande e FOR alta (ataque normal +7, dano 1d12+4), ativar o -5/+10 vira +2 para acertar e 1d12+14 de dano se acertar. Compensa contra CA baixa/média ou quando já há vantagem; contra CA alta, melhor atacar normal.`,

  'Sentinel': `Você se especializou em travar inimigos perto de si e proteger aliados:
- Quando acerta um ataque de oportunidade, o deslocamento do alvo cai para 0 pelo resto do turno dele.
- Criaturas provocam seu ataque de oportunidade mesmo usando a ação Desengajar.
- Quando uma criatura a até 1,5m de você ataca alguém que não seja você (e você não está incapacitado), pode usar sua reação para fazer um ataque corpo a corpo contra ela.

Exemplo de uso: na linha de frente, se o monstro tentar fugir de você, o deslocamento vai a 0 e ele não escapa; se em vez disso ele atacar o aliado ao seu lado, você reage e ataca o monstro antes de ele terminar a ação.`,

  'War Caster': `Você praticou conjurar magias em pleno combate:
- Vantagem em testes de resistência de Constituição para manter a concentração em uma magia ao sofrer dano.
- Pode realizar os componentes somáticos de magias mesmo com as mãos ocupadas por armas e/ou escudo.
- Quando uma criatura provoca um ataque de oportunidade seu, você pode usar sua reação para lançar uma magia contra ela (alcance toque ou tempo de conjuração de 1 ação), em vez do ataque de oportunidade normal.

Exemplo de uso: concentrado em uma magia de buff e atingido por uma flechada, você testa Constituição com vantagem para não perder a concentração; quando um inimigo passa correndo por você, em vez do ataque de oportunidade comum, conjura uma magia de toque nele.`,

  'Resiliente': `Escolha uma característica. Você ganha:
- +1 nessa característica (até o máximo de 20).
- Proficiência em testes de resistência com essa característica.

Exemplo de uso: escolhendo Constituição, o atributo sobe em 1 e a salvaguarda de Constituição passa a contar com o bônus de proficiência — importante para não perder a concentração em magias ao sofrer dano.`,

  'Fey Touched': `Seu contato com o Feywild concede poderes mágicos sutis:
- +1 em Inteligência, Sabedoria ou Carisma (até o máximo de 20).
- Aprende Passo Nebuloso (Misty Step) e mais uma magia de 1º nível da escola de Adivinhação ou Encantamento à sua escolha; ambas podem ser conjuradas uma vez por dia sem gastar espaço de magia (o uso gratuito recupera em um descanso longo). Usos extras gastam espaço de magia normalmente. O atributo de conjuração é o mesmo escolhido para o bônus.

Exemplo de uso: como ação bônus, teleporta-se até 9m para um espaço desocupado que possa ver, de graça, uma vez por dia — guardando os espaços de magia reais para emergências ou usos extras.`,
};

// Normaliza o nome do talento removendo o sufixo parentetico usado nas opcoes do
// guia (ex.: "(+10 dano)", "(CON)") para casar com as chaves de FEAT_DESCRIPTIONS.
function baseFeatName(name) {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

// Extrai um talento (feat) de um texto de opcao do passo `choice`, quando a
// opcao escolhida comeca com "Talento:". ASI puro ("+2 em um atributo" etc.)
// e a opcao generica "outro (anotar)" nao viram entrada em Tracos & Caracteristicas
// — so um talento nomeado de verdade gera essa entrada (o texto integral vira
// o log de anotacoes de qualquer forma, isso so eh sobre a ficha estruturada).
function parseFeatChoice(text) {
  if (!text || !text.toLowerCase().startsWith('talento:')) return null;
  const name = text.slice(text.indexOf(':') + 1).trim();
  if (!name || name.toLowerCase().startsWith('outro')) return null;
  const description = FEAT_DESCRIPTIONS[baseFeatName(name)]
    || 'Talento escolhido no level-up — descrição completa ainda não cadastrada; edite manualmente para detalhar.';
  return { name, description };
}

// Busca um recurso do personagem pelo nome exato (bate com resourceName do steps_json).
function findResource(character, name) {
  return character.resources.find((r) => r.name === name);
}

// Nomes a destacar como "sugerida" no catalogo para um passo `spells`. O steps_json
// tem duas formas: `suggested: [names]` (Paladino, escolha livre sem lista fixa) ou
// `spells: [{name, always_prepared?}]` (Druida, ex: truque extra) — nesse segundo
// caso as entradas sem `always_prepared` sao sugestoes, nao automaticas.
function spellStepSuggestedNames(step) {
  if (step.suggested) return step.suggested;
  if (Array.isArray(step.spells)) return step.spells.filter((sp) => !sp.always_prepared).map((sp) => sp.name);
  return [];
}

// Formata um delta com sinal explicito, sem gerar "+-N" quando o valor editado
// pelo jogador ficar abaixo do PV atual.
function formatDelta(delta) {
  return delta >= 0 ? `+${delta}` : `${delta}`;
}

// Passo `hp`: mostra "PV máximo: atual → novo (+delta)" ao lado do input editavel.
function HpBeforeAfter({ before, after }) {
  if (after == null) return null;
  const delta = after - before;
  return (
    <p className="before-after">
      PV máximo: <b>{before}</b> <span className="arrow">→</span> <b>{after}</b>{' '}
      <span className={`delta ${delta < 0 ? 'neg' : ''}`}>({formatDelta(delta)})</span>
    </p>
  );
}

// Passo `resource`: mostra "nome: valor atual → step.max". Se o personagem nao
// tiver esse recurso ainda (miss), mostra so o "depois" sem quebrar.
function ResourceBeforeAfter({ resource, after, name }) {
  return (
    <p className="before-after">
      <b>{name}</b>: {resource ? <>{resource.max} <span className="arrow">→</span> </> : null}<b>{after}</b>
    </p>
  );
}

// Tela de resumo final (Fase 2): passo sintetico, nao existe no steps_json.
// Monta a partir do payload/estado ja computado pelo wizard, sem duplicar logica
// de calculo (PV, magias, recursos e escolhas ja saem prontos do `payload`).
function SummaryStep({ guide, character, hpMax, payload, steps }) {
  const logLines = payload.log ? payload.log.split(' | ') : [];
  const hasHpStep = steps.some((s) => s.type === 'hp');
  return (
    <div className="wz-summary">
      <h3>Resumo do Nível {guide.level}</h3>

      {hasHpStep && hpMax != null && <HpBeforeAfter before={character.hp_max} after={hpMax} />}

      {payload.spells.length > 0 && (
        <div className="summary-block">
          <div className="summary-label">Novas magias</div>
          <ul>
            {payload.spells.map((sp) => (
              <li key={sp.name}>{sp.name}{sp.always_prepared ? ' (automática)' : ''}</li>
            ))}
          </ul>
        </div>
      )}

      {payload.traits.length > 0 && (
        <div className="summary-block">
          <div className="summary-label">Novas características</div>
          <ul>{payload.traits.map((t) => <li key={t.name}>{t.name}</li>)}</ul>
        </div>
      )}

      {payload.resources.length > 0 && (
        <div className="summary-block">
          <div className="summary-label">Recursos</div>
          {payload.resources.map((r) => (
            <ResourceBeforeAfter key={r.name} resource={findResource(character, r.name)} after={r.max} name={r.name} />
          ))}
        </div>
      )}

      {logLines.length > 0 && (
        <div className="summary-block">
          <div className="summary-label">Escolhas</div>
          <ul>{logLines.map((line, i) => <li key={i}>{line}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
