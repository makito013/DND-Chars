# Contexto do Projeto — DND (ficha digital compacta)

## 1. Visão geral do projeto

Aplicação pessoal tipo "D&D Beyond compacto" para gerenciar 2 personagens de D&D 5e
do Bruno durante sessões de jogo:

- **Biorn** — paladino Leonin, **nível 4** (subiu de nível 3→4 de verdade em
  2026-08; ver seção 7).
- **Mato Verde / "Matinho" (Kael)** — druida Humano Variante, **nível 4**,
  Círculo da Lua (subiu de nível 3→4 de verdade junto com o Biorn).

Substitui 4 fichas HTML estáticas (`biorn.html`, `biorn_completo.html`,
`Kael_Druida.html`, `Kael_Druida_roll20.html`) por uma aplicação web com API +
banco de dados, acessível de múltiplos dispositivos (PC e tablet) na mesma
rede local, com estado sempre persistido e compartilhado — o motivo real de
existir é permitir abrir um personagem no PC e outro no tablet ao mesmo tempo.

Os 4 HTMLs originais continuam no repositório como referência histórica e
fonte do seed inicial — não devem ser apagados nem editados.

## 2. Arquitetura

- **Backend:** Node.js (≥ 22.5, recomendado 24+) + Express, em `/server`.
  Persistência via **`node:sqlite`** (módulo nativo do Node) — **não
  `better-sqlite3`**: não compila no Node 26 instalado nesta máquina
  (node-gyp falha, sem prebuild pra essa ABI).
- **Frontend:** React + Vite + React Router, em `/client`. SPA servida pelo
  próprio processo Express a partir de `client/dist` (fallback de rota para
  suportar `/personagem/:id` no reload).
- **Um único processo** (`node server/server.js`) escuta em `0.0.0.0:PORT`
  (default 3000) e serve API (`/api/...`) + frontend buildado. Sem serviços
  externos, sem containers.
- **Sem autenticação** (decisão de escopo: uso doméstico, rede local
  confiável). **Sem realtime/WebSocket**: REST simples, cada mutação devolve
  o personagem completo e o frontend substitui o estado local.
- **Extensibilidade deliberada:** nada hardcoda "só 2 personagens" — a Home
  lista personagens vindos da API; adicionar um 3º é inserir linhas no banco
  (via seed ou futura tela de criação), sem tocar em código de rota.

### Estrutura de pastas
```
/server
  schema.sql            # 14 tabelas (13 originais + spell_catalog, ver seção 3)
  db.js                  # conexão única + helper transaction()
  seed.js                # dados reais extraídos dos 4 HTMLs (npm run seed reseta)
  spell_catalog_data.js  # catálogo oficial de magias (Paladino/Druida, até nível 4)
  repo.js                # monta o "personagem completo" agregado p/ resposta da API
  server.js              # rotas REST + serve client/dist, escuta 0.0.0.0
  routes/                # vazio — todas as rotas hoje estão em server.js (drift, ver seção 6)
  migrations/            # scripts avulsos idempotentes de correção pontual de dado
                          #   (não framework de migrations, ver seção 4/6)
  dnd.db                 # banco real, VERSIONADO de propósito (não gitignored,
                          #   decisão do Bruno — ver seção 6). dnd.db-shm/-wal
                          #   continuam gitignored (temporários do modo WAL).
/client
  src/
    pages/Character.jsx
    components/          # Modal, SpellModal, SpellCatalogModal, NotesDrawer, LevelUpWizard
    api.js, styles.css
  dist/                  # build de produção servido pelo Express
package.json (raiz)  # scripts: setup, start, dev:server, dev:client
```

### Feras em jogo e botão Usar
- **Tabela `active_effects`** (criada por `initSchema()` com `CREATE TABLE IF NOT
  EXISTS`, então basta reiniciar o servidor; também listada no `resetDb` do
  `seed.js`): um efeito ativo por linha. `kind` é `concentration`, `wild_shape`,
  `summon` ou `familiar`; `beast_key` aponta para `server/beast_data.js`;
  `hp_json` guarda a lista de PV (uma entrada por criatura);
  `tied_to_concentration=1` marca invocações presas à concentração (encerrar a
  concentração apaga as invocações presas e vice-versa). **Descanso longo apaga
  tudo.** `getCharacter` devolve `effects` (com `beast` embutido), `concentration`,
  `slotActions` e `upcast` por magia.
- **Dados em módulos**: `server/beast_data.js` (fichas das feras, SRD 5.1; fotos em
  `client/public/beasts/` com os créditos em `CREDITS.md`) e
  `server/spell_upcast_data.js`, indexado pelo **nome EXATO da magia** (sem
  acento quando o catálogo não tem). **Magia nova no catálogo/guia precisa de
  chave em UPCAST** (pode ser `null`); o teste de cobertura quebra se faltar.
- **Regras puras** em `server/rules/` (`beasts.js`: limites de Forma Selvagem,
  opções de Invocar Animais; `upcast.js`: texto por nível e `SLOT_ACTIONS`, ex.:
  Destruição Divina).
- **Rotas** em `server/effects.js` (registradas por `server.js`): `GET
  beast-options?mode=wild_shape|summon|familiar`, `POST cast`, `POST wild-shape`,
  `POST familiar`, `PATCH effects/:id` (PV, com clamp) e `DELETE effects/:id`.
  Toda mutação roda em `transaction()` e erro de regra vira 400 em português.
  A lista de Forma Selvagem vem por ND decrescente (formas de combate primeiro).
- **Só bicho já visto** (decisão do Bruno, 2026-10-25): Forma Selvagem, Invocar
  Animais e familiar só aceitam feras da tabela `seen_beasts` (character_id,
  beast_key; NÃO é limpa no descanso longo). A lista inicial vem de
  `server/seen_beasts_data.js` (usada pelo seed e por
  `server/migrations/2026-10-25-seen-beasts.js`); bichos novos da campanha entram
  pelo botão "Já vi" da lista (`POST seen-beasts`). `beast-options` devolve cada
  fera com `seen`, e o servidor recusa com 400 as não vistas. Porco não existe no
  SRD/MM 2014: o mais próximo é o Javali. Cachorro = Mastim (ND 1/8).
- **Client**: `CastModal` (botão Usar), `BeastPicker`, `BeastCard`, `EffectsDock`
  (bolhas e cartão flutuante; "minimizado" fica no `localStorage` do aparelho) e
  `useConfirmTap` (encerrar invocação/forma/familiar e o ✕ da concentração com
  invocação presa pedem um segundo toque, sem `confirm()`).
- **Testes**: `npm test` na raiz roda `node:test` em `server/test/` contra um
  banco temporário semeado (`DB_PATH`, helpers em `server/test/helpers.js`).
  **Nunca** apontar testes para `server/dnd.db`.

### Como rodar
```bash
npm run setup     # instala server+client, popula o banco, builda o client
npm start         # sobe tudo em http://localhost:3000
```
IP da LAN é impresso no boot do servidor (ex: `http://10.0.0.14:3000`) para
acessar do tablet. Resetar dados: `npm run seed` (**cuidado**: apaga o
progresso real dos personagens, ver seção 6). Dev com hot reload:
`npm run dev:server` + `npm run dev:client` (`http://localhost:5173`).

## 3. Convenções de código

- Coluna de classe do personagem chamada `klass` no schema (evita a palavra
  reservada `class`).
- Cada endpoint de mutação retorna o **personagem completo** (agregado via
  `repo.js`), nunca só o campo alterado — o frontend sempre substitui o
  estado inteiro em vez de fazer merge parcial.
- Schema cobre: characters (inclui `alignment TEXT`, ver seção 4), abilities,
  saves, skills, spells (o que cada personagem TEM atualmente, com flag
  `always_prepared` para magias que não entram no fluxo de troca, ex. magias
  de Juramento), **spell_catalog** (dado de referência, independente de
  personagem — ver abaixo), spell_slots, items, resources (com `recharge`:
  `short`/`long`/`both`, e `description` com o texto completo da regra),
  traits (categorias race/class/subclass/feat/homebrew), lore (campos
  editáveis; `notes` saiu daqui, ver seção 4), wild_shapes, levelup_guide
  (`steps_json` data-driven — tipos de passo:
  `hp/choice/info/spells/slots/resource/checklist`).
- Wizard de level-up: níveis sem linha cadastrada em `levelup_guide` caem em
  um passo de fallback genérico (`configured:false`) em vez de quebrar.
- **`spell_catalog`**: tabela de referência com o catálogo OFICIAL de magias
  de D&D 5e por classe (`klass, name, level, school, casting_time, range,
  components, duration, concentration, ritual, save_dc, description`,
  `UNIQUE(klass, name)`). Diferente de `spells` (que é sempre
  `character_id`-scoped, "o que o personagem tem"), este catálogo é
  compartilhado e alimenta o modal de escolha/troca de magia. Populado via
  `server/spell_catalog_data.js`, hoje só até **nível 4** (Paladino e
  Druida) — expandir para mais níveis é só adicionar entradas nesse arquivo
  e rodar `npm run seed`. Endpoint: `GET /api/spell-catalog?klass=`.
- **Descrições de regras não devem embutir números derivados de nível ou
  atributo** (ex.: "CD 13", "Reserva de 15 PV") — usar a fórmula por extenso
  ("CD = 8 + bônus de proficiência + mod. de Constituição", "nível de
  paladino x 5"), porque o texto fica obsoleto a cada level-up e ninguém
  lembra de reescrevê-lo depois. Aprendido do próprio bug corrigido em
  2026-08 (ver seção 4/7): a descrição de "Cura pelas Mãos" tinha "15 PV"
  hardcoded desde o nível 3 e ficou errada quando Biorn foi para nível 4.
- **`FEAT_DESCRIPTIONS`** (em `client/src/components/LevelUpWizard.jsx`) é
  uma tabela client-side, hardcoded, de descrições completas de talentos
  (com exemplo de uso), chaveada pelo nome do talento **sem** o sufixo
  parentético usado nas opções do wizard (ex. "Great Weapon Master (+10
  dano)" → chave `"Great Weapon Master"`, via `baseFeatName()`). Ela precisa
  ficar sincronizada manualmente com os nomes de talento escritos nas opções
  `choice` de `levelup_guide` em `server/seed.js` — um talento novo sem
  entrada correspondente cai silenciosamente no texto genérico de
  placeholder (não quebra, mas perde a descrição completa). Ver gotcha
  correspondente na seção 6.
- **Sem linter configurado** (nenhum `.eslintrc*`/`eslint.config.*`/
  `.prettierrc*` fora de `node_modules`). Testes do server: `npm test` na raiz
  (`node:test`, em `server/test/`, banco temporário via `DB_PATH`, nunca o
  banco real; ver "Feras em jogo e botão Usar" na seção 2). O client não tem
  testes: validação é `npm run build` (smoke test de que o bundle compila) e
  conferir visualmente rodando a aplicação (`npm start`).
- **Comentários de código e nomes de tabela/coluna estão predominantemente
  em português** (`server/seed.js`, `schema.sql`, migrations). Existe uma
  skill de projeto `.claude/skills/coding-standards/` pedindo identificadores
  e comentários em inglês daqui pra frente — ainda não aplicada
  retroativamente a este código legado (a própria skill orienta manter
  consistência local com o legado e não migrar em massa por conta própria).
  Vale avisar o Bruno dessa tensão caso ele não tenha notado.
- **Padrão de texto do guia de level-up (`levelup_guide.steps_json`, campos
  `body`/`description`), definido em 2026-08-16, diferente de
  `FEAT_DESCRIPTIONS`:** o wizard é usado "no meio da mesa, jogando", com
  pressão de tempo — ao contrário da tela de Traços &amp; Características
  (consultada fora de combate). Formato: 2-4 frases de explicação em
  linguagem simples, seguidas de uma linha em branco DUPLA e o prefixo
  literal `"Exemplo: "` com um caso prático de uso na mesa — sem parsing
  novo, o CSS `white-space: pre-wrap` (`client/src/styles.css`) já respeita
  a quebra visualmente. Alvo: ~400-600 caracteres por passo (explicação +
  exemplo somados); se a regra for densa demais, preferir quebrar em 2
  passos `info` a fazer 1 parágrafo longo. Continua valendo a regra de nunca
  embutir número derivado de nível/atributo (ver item anterior).

## 4. Decisões importantes e histórico

- **PV máximo do Biorn = 29 no seed (nível 3)** (valor de `biorn.html`;
  `biorn_completo.html` tinha 28 pela fórmula 10+CON/6+CON — divergência
  resolvida com o Bruno em favor de 29). Esse é o valor de partida no banco
  reseedado; o PV máximo real atual (pós level-up para nível 4) é maior e
  vive em `characters.hp_max` no banco, atualizado pelo `POST /levelup`.
- **Forma Selvagem do Kael recarrega em descanso curto E longo**
  (`recharge='both'`) — o HTML original só mencionava "2 usos/descanso
  curto", mas essa é a regra padrão 5e para Círculo da Lua nível 3; decisão
  tomada pelo Orquestrador sem PO/Arquiteto nesta rodada, validada pelo
  Revisor.
- **Descanso curto nunca reseta espaços de magia** — só recursos com
  `recharge` short/both (nem Biorn nem Kael são conjuradores tipo Warlock).
- **"Bola de Pelo"** (mecânica homebrew do Biorn — engasgar no início do
  combate): implementada apenas como texto de referência no painel de
  Traços (categoria homebrew), sem rolagem de dado automatizada. Decisão
  explícita de escopo, não é gap.
- **Ouro do Biorn = 0** no seed: o HTML original mostrava "−3 PO", que era
  estouro de orçamento de compra, não moeda real — não fazia sentido migrar
  isso para um contador editável de moedas.
- **Lore é editável** (aparência, personalidade, ideais, vínculos,
  fraquezas, história) + campo livre "Anotações de sessão", ao contrário do
  padrão usual de ficha estática — pedido explícito do Bruno para poder
  anotar coisas durante a partida.
- **Atributos editáveis não cascateiam** para perícias/salvaguardas/CA/
  passivos automaticamente — ajuste é manual pela ficha. Mesma coisa vale
  para o wizard de level-up ao aplicar ASI. Decisão de escopo v1, registrada
  como dívida técnica.
- Pipeline usado nesta rodada: perfil **P (projeto pessoal)** — só Analista
  → Dev → Revisor, sem PO/Arquiteto/TL/QA/Segurança. Ambiguidades menores
  (recarga de recursos, escopo da Bola de Pelo, fallback de nível, ausência
  de auth) foram resolvidas diretamente pelo Orquestrador e validadas pelo
  Revisor rodando a aplicação de verdade.
- **Modelo de magias sem "preparar" manual (mudança feita numa 2ª rodada de
  correção, 2026-07-13):** removido o toggle antigo de marcar/desmarcar
  magia preparada, junto com `preparedCount` e a validação de limite no
  backend (código morto removido, não só desativado). A lista de magias do
  personagem mostra direto o que ele tem; cada magia (exceto
  `always_prepared`) tem um botão **"Trocar"** que abre `spell_catalog`
  filtrado pela classe e pelo nível de magia já acessível (calculado a
  partir de `spell_slots`), via `POST /characters/:id/spells/swap
  {removeSpellId, catalogSpellId}` — troca in-place, preserva `sort_order`.
  Bloqueios validados: não deixa trocar magia `always_prepared`, não deixa
  pegar magia de nível ainda não liberado, não deixa pegar magia de outra
  classe.
  - Troca **sempre disponível**, sem exigir descanso longo (decisão
    validada com o Bruno — não é RAW puro, é simplificação deliberada).
  - **Truques (cantrips) usam o mesmo mecanismo de troca** das magias
    normais (RAW diria que truque só troca no level-up — decisão consciente
    de simplificar, já que é app pessoal).
  - Coluna `spells_prepared_max` continua no schema e o seed ainda escreve
    nela, mas nada na lógica/UI lê mais esse valor — é dado "fantasma",
    candidato a limpeza futura, sem urgência.
  - O wizard de level-up reaproveita o mesmo modal de catálogo para a
    escolha de magia nova de nível (em vez de mostrar só 2-4 sugestões
    fixas do `steps_json`); a magia escolhida é **adicionada** (não troca)
    à lista do personagem.
- **Anotações de sessão viraram um drawer** (ícone 📓 fixo no header da tela
  do personagem, abre painel lateral deslizante — não modal centralizado).
  Saíram de dentro do painel de Lore para não duplicar o campo; ambos
  sempre editavam a mesma linha `lore(field=notes)` via `PATCH /lore/:id`
  (save no `onBlur`), então não houve migração de dado, só de local na UI.
- **Recursos de classe agora têm descrição completa** (`resources.description`,
  texto real da regra extraído dos HTMLs originais — Cura pelas Mãos,
  Canalizar Divindade, Forma Selvagem, Sentido Divino etc.), exibida em
  modal ao tocar no recurso — mesmo padrão do modal de magia.
- **Bug de contraste corrigido:** `.abil` e `.abil .mod` em `styles.css` não
  tinham `color` explícito e herdavam preto do user-agent, ilegível sobre
  fundo escuro nos dois personagens. Agora `.abil{color:var(--txt)}` e
  `.abil .mod{color:var(--accent)}` — contraste calculado ~11:1 e ~4.9:1
  respectivamente (acima do mínimo WCAG AA), confirmado pelo Revisor por
  cálculo (sem navegador gráfico disponível na revisão).
- **Inventário:** quantidade de item agora tem botões `−`/`+` na própria
  linha (além da edição de texto que já existia), chamando `PATCH
  .../items/:itemId` só com `{quantity}` — não reenvia os outros campos do
  item. `−` desabilita em `quantity <= 1`.
- **Campos derivados de nível (ex: `hit_dice_total`, recursos como "Cura
  pelas Maos") devem ser atualizados automaticamente pelo `POST
  /levelup`** — diferente da decisão sobre atributos/ASI não cascatearem
  (que é sobre valores derivados de *atributo*, não de *nível*). Bug
  encontrado e corrigido em 2026-08-02: `hit_dice_total` não era tocado
  pelo endpoint.
- **Correções de conteúdo de level-up são mudança de DADO em
  `levelup_guide.steps_json`**, aplicadas via script de migração pontual
  em `server/migrations/` (não `npm run seed`, que reseta `dnd.db` e
  destruiria progresso real) — o script reusa `server/db.js`
  (`db`/`transaction()`), é idempotente por checagem de conteúdo (sem
  tabela de controle de migrations, escala desnecessária pro tamanho do
  projeto), e o mesmo array de steps deve ser espelhado manualmente em
  `server/seed.js` pra manter um clone-from-scratch consistente. Ver
  `server/migrations/2026-08-02-levelup-guide-fixes.js` como referência de
  padrão. O mesmo padrão foi reusado em 2026-08 para corrigir texto de
  descrição (ver dois itens abaixo).
- **Contrato de step types do wizard de level-up é fixo e documentado em
  `seed.js` (comentário próximo à função de seed de `levelup_guide`):**
  `info | hp | choice | spells | slots | resource | checklist`. O tipo
  `spells` tem dois shapes possíveis: `suggested: [nomes]` (escolha 100%
  livre no catálogo, ex. Paladino nível 4) ou `spells: [{name,
  always_prepared?}]` (algumas automáticas, outras sugeridas — ex. Druida
  nível 4). Qualquer novo tipo de step exige atualizar esse comentário E o
  switch em `LevelUpWizard.jsx`.
- **(Em andamento, ainda não commitado em 2026-08-16) Alinhamento agora é
  editável na ficha**: a coluna `characters.alignment` já existia no schema
  desde o início mas não tinha endpoint nem UI; adicionados `PATCH
  /characters/:id/alignment` (server.js), `api.setAlignment` (client/api.js)
  e um `<select>` `AlignmentField` no topo do `LorePanel`, com as 9
  combinações padrão de alinhamento D&D.
- **(Em andamento, não commitado) Inventário ganhou edição inline completa**:
  botão ✎ em cada item abre um formulário (nome/categoria/dano-defesa/
  descrição) reaproveitando o layout do form de "adicionar item"; salva via
  `PATCH .../items/:itemId` com o objeto completo (diferente do endpoint só
  de `{quantity}` que já existia para os botões −/+, que continua igual).
- **(Em andamento, não commitado) Talentos do wizard de level-up ganharam
  descrição completa com exemplo de uso** (`FEAT_DESCRIPTIONS` em
  `LevelUpWizard.jsx`, ver seção 3) para Great Weapon Master, Sentinel, War
  Caster, Resiliente e Fey Touched — antes a trait gerada em Traços &
  Características tinha só o texto genérico "Talento escolhido no
  level-up.". Duas migrações pontuais (`server/migrations/2026-08-02-fill-
  feat-descriptions.js` e `2026-08-02-fix-roar-and-lay-on-hands-
  descriptions.js`) fizeram o backfill retroativo pros talentos que Biorn e
  Kael já tinham escolhido de verdade, e corrigiram duas descrições de
  recurso/traço que tinham número hardcoded desatualizado (Rugido
  Assustador com CD fixa, Cura pelas Mãos com "15 PV" fixo já stale porque
  Biorn tinha ido pra nível 4) — ver regra nova de "descrição não deve
  embutir número derivado" na seção 3.
- **(2026-08-16) Guia de level-up nível 5 (Paladino e Druida) já existia no
  código antes desta rodada** (commitado em `835f48c`, anterior a este
  pipeline) — a tarefa real não foi "criar do zero", foi consertar/detalhar
  o conteúdo já existente. Corrigido via
  `server/migrations/2026-08-16-rewrite-level5-guide-content.js` (aplicada
  no `dnd.db` real e espelhada em `seed.js`): (1) todo texto `info`/`spells`
  reescrito no novo padrão "explicação + Exemplo:" (ver seção 3); (2) **bug
  funcional real corrigido** — duas magias do passo de escolha do Druida
  nível 5 tinham nomes diferentes do `spell_catalog` oficial
  (`"Raio de Trovao (Call Lightning)"` → `"Relampago Convocado (Call
  Lightning)"`, `"Ventos Protetores"` → `"Muralha de Vento"`, com a
  `description` também corrigida pro efeito real de Wind Wall) — isso não
  era só estético, quebrava silenciosamente o destaque de "magia sugerida"
  no seletor de catálogo (`spellStepSuggestedNames()` em
  `LevelUpWizard.jsx` faz match por string exata contra `spell_catalog`).
  Nível 5 não abre escolha de subclasse pra nenhuma das duas classes
  (confirmado com o Bruno — era generalização do pedido, não gap real).
  Nível 4 ficou de fora desta rodada (reescrita de texto lá é backlog
  separado, não bloqueante). Level-up real (4→5) de Biorn e Kael **não foi
  aplicado por nenhum agente** — decisão deliberada, envolve escolhas de
  jogo reais (ex. qual magia de nível 3 o Kael aprende), fica pro Bruno
  rodar pessoalmente no app.
- **(2026-10-25) Level-up real 4→5 de Biorn e Kael feito pelo Bruno, e dois
  buracos do `POST /levelup` corrigidos:** (1) o bônus de proficiência subia
  mas nada que soma ele era recalculado (salvaguardas/perícias proficientes,
  CD/ataque de magia, passivos de perícia proficiente). Agora o endpoint
  aplica o delta sozinho (é derivado de *nível*, ver item acima); (2) passos
  `info` como "Ataque Extra" eram só texto e nunca viravam traço. Novo campo
  opcional `trait: {category, name, description}` em qualquer passo do guia,
  coletado pelo wizard (`payload.traits`) e inserido em Traços com dedupe por
  nome. Paladino 5/6/7 já têm `trait`. Backfill e correções de dado em
  `server/migrations/2026-10-25-level5-derived-values-and-class-traits.js`:
  valores de proficiência recalculados em valor absoluto, Resiliente (CON) do
  Kael aplicado de fato (CON 15 + salvaguarda proficiente; ficou pendente no
  nível 4 porque ASI/talento não cascateia), traço "Forma Selvagem de Combate"
  do Círculo da Lua (faltava desde o seed), Percepção passiva do Biorn
  corrigida (era 11 desde o HTML original, apesar de ele ser proficiente) e
  números fixos removidos de Garras/Conjuração Druídica/Forma Selvagem.
  Na mesma rodada: guia do **Druida nível 6 reescrito** (o antigo oferecia
  ASI, que druida não tem no 6, e liberava voo, que só vem no 8; faltavam o
  3º espaço de Nv3, a magia preparada extra e o Ataque Primitivo). O campo
  opcional `wildShapes` dos passos do guia foi criado nessa rodada e depois
  aposentado: o bestiário novo lista as formas da Forma Selvagem filtradas por
  nível, então o passo do guia virou só texto ("Novas formas na lista"). Script:
  `server/migrations/2026-10-25-druid-level6-guide-and-chain-mail.js`, que
  também trocou o item de armadura do Biorn para Cota de Malha (CA 16; o
  seed tinha "Cota de Anéis CA 14", divergente da CA da ficha). PV do Kael:
  o valor errado era o do nível 4 (24 → 40, salto impossível); o Bruno
  confirmou 34 no nível 4 e 41 no nível 5, que é o valor atual.
- **(Em andamento, não commitado) Passe de responsividade mobile/tablet em
  `styles.css`**: topbar quebra em duas linhas abaixo de 640px, botões de
  descanso/level-up viraram siglas curtas ("DC"/"DL"/"UP" em vez de "Desc.
  Curto"/"Desc. Longo"/"⬆ Nível") com `title` explicando por extenso,
  `overflow-x: hidden` global pra evitar scroll horizontal, e
  `.item-row .info .d { white-space: pre-line }` pra respeitar quebras de
  linha nos textos de descrição mais longos (como os novos de
  `FEAT_DESCRIPTIONS`).

## 5. Integrações externas / dependências entre projetos

Nenhuma. Projeto standalone, sem dependência de outros projetos/serviços.

## 6. Áreas sensíveis / gotchas conhecidos

- **Requer Node ≥ 22.5** por causa do `node:sqlite` (experimental — emite
  `ExperimentalWarning` no boot, inofensivo, pode silenciar com
  `NODE_NO_WARNINGS=1`). Não trocar para `better-sqlite3` sem antes verificar
  se a ABI do Node instalado tem prebuild compatível.
- **Node < ~23 exige a flag `--experimental-sqlite` explícita** (sem ela dá
  `ERR_UNKNOWN_BUILTIN_MODULE`) — já embutida em todos os scripts npm
  (`seed`, `start`, `dev:server`) tanto no `package.json` raiz quanto em
  `server/package.json`. Se criar um novo script/entrypoint que rode
  `server.js`/`seed.js`/`db.js` diretamente, não esquecer a flag. Em versões
  mais novas de Node (testado v26) a flag é aceita mas desnecessária, então
  é seguro deixá-la sempre.
- **Se usar nvm**, o `alias default` pode apontar para uma versão antiga
  mesmo com uma versão compatível instalada — há um `.nvmrc` (`22`) na raiz
  do projeto; rodar `nvm use` antes de `npm start`/`npm run seed` garante a
  versão certa nesta pasta.
- **`spells_prepared_max` e o campo `prepared` em `spells` são dado
  "fantasma"**: continuam no schema e o seed ainda os popula, mas a lógica
  de negócio e a UI não leem mais nenhum dos dois (o modelo de magias virou
  "lista + trocar", sem limite de preparadas nem toggle). Não é bug, é
  sobra intencional de uma migração de modelo — candidato a limpeza de
  schema numa faxina futura, sem urgência.
- **Escolha livre de magia no wizard de level-up não valida contra nenhum
  limite de "magias preparadas"** — dado que o modelo de magias abandonou
  esse limite (ver item acima), o jogador pode terminar com mais magias do
  que a classe permitiria estritamente. Débito técnico aceito
  conscientemente (PO, 2026-08-02): é simplificação deliberada, não bug.
- **Wizard de level-up (nível 3→4) validado ponta a ponta via API real e
  aplicado de verdade** para Biorn (Paladino) e Kael/Mato Verde (Druida) —
  ambos estão em `characters.level = 4` no `dnd.db` atual, dado corrigido no
  `levelup_guide`, `hit_dice_total` corrigido, build do client passa. Vários
  gaps encontrados só depois do level-up real (talento sem trait, descrição
  com número hardcoded desatualizado) foram corrigidos com migrações
  pontuais — ver seção 4 e o log de 2026-08 na seção 7. **Checagem visual
  completa no navegador segue recomendada** ao Bruno antes de confiar 100%
  na UI (extensão Chrome não estava conectada nas sessões anteriores).
- **Talento (feat) escolhido no level-up vira entrada em Traços &
  Características (categoria `feat`), não só texto nas Anotações de
  sessão.** `POST /levelup` aceita um campo opcional `body.feat = {name,
  description}`; o wizard extrai isso da opção `choice` escolhida quando
  ela começa com "Talento:" (ASI puro e a opção genérica "Outro (anotar)"
  não geram trait, só ficam no log de notas). A descrição vem de
  `FEAT_DESCRIPTIONS` (ver seção 3) — **gotcha**: se um novo talento for
  adicionado às opções de `levelup_guide` em `seed.js` sem uma entrada
  correspondente em `FEAT_DESCRIPTIONS` (chave = nome sem o sufixo entre
  parênteses), a trait gerada cai num texto de placeholder genérico em vez
  de quebrar — fácil de passar despercebido.
- **Existe um endpoint genérico para adicionar magia nova sem trocar
  nenhuma existente**: `POST /characters/:id/spells {catalogSpellId}`
  (mesma validação de classe/nível/duplicata do endpoint de troca), com
  botão "+ Adicionar magia" na ficha. Motivo: o modelo de magias não tem
  limite travado de preparadas (decisão já registrada), mas antes só
  existia "Trocar" (1 por 1) fora do wizard — se um level-up aumentasse a
  capacidade sem oferecer um passo de escolha (como aconteceu no Druida,
  ver item abaixo), não havia como simplesmente adicionar uma a mais pela
  ficha.
- **Guia de level-up do Druida nível 4 tinha uma lacuna de conteúdo**: só
  oferecia escolher 1 truque extra, mas a capacidade de magias preparadas
  sobe de 7 para 8 nesse nível — não havia passo nenhum para escolher essa
  magia "de nível" a mais. Corrigido adicionando um segundo passo `spells`
  (escolha livre, mesmo padrão do Paladino) logo após o truque extra. Kael
  já tinha subido de nível de verdade antes desse fix existir — resolvido
  com backfill pontual adicionando "Raio Lunar" (Bruno pediu para escolher
  por ele; escolha temática para Círculo da Lua).
- **`server/migrations/` é um diretório com script de migração pontual de
  dado** (ver seção 4) — sem framework de migrations, é convenção local:
  scripts avulsos, idempotentes, rodados manualmente uma vez, nunca via
  `npm run seed`. Hoje contém 4 scripts (level-up guide fixes, backfill de
  escolhas reais de level-up, fill de descrições de talento, fix de
  descrições de Rugido Assustador/Cura pelas Mãos) — os dois últimos ainda
  não commitados em 2026-08-16.
- **Migração idempotente que REESCREVE conteúdo (não só adiciona) precisa de
  sentinela por item, não por linha inteira.** Aprendido em 2026-08-16: uma
  guarda "row-wide" (checa se ALGUM item da linha já foi trocado, pra
  decidir se reescreve a linha toda) deixa itens individuais escondidos —
  se um passo específico não for coberto pela função de reescrita, uma
  guarda row-wide não detecta isso, e uma segunda execução da migração não
  conserta porque acha que "a linha já foi migrada". Causou reprovação real
  do QA numa migração de conteúdo do guia de level-up. Correção: cada campo
  reescrito precisa do próprio sentinela textual (ex. `body.includes('texto
  novo característico')`), checado individualmente por item antes de
  decidir se reescreve aquele item específico.
- **Item de checklist do Paladino nível 5 (`"Cura pelas Maos = 25"`) mantém
  número cru de propósito**, mesmo a regra de "nunca embutir número
  derivado" valendo pro `body`/prosa dos passos — motivo: esse texto exato
  é usado como âncora de string por
  `server/migrations/2026-08-02-levelup-guide-fixes.js`
  (`checklist.items.includes(...)`); reescrever quebraria a idempotência
  daquela migração mais antiga. Se um dia migrar esse item, atualizar
  também a âncora na migração de 08-02 (ou trocar o mecanismo de match por
  algo mais robusto que string exata).
- **Sem debounce nos inputs numéricos** (PV, moedas) no frontend — cada
  tecla dispara uma chamada à API (`Character.jsx`). Funciona mas gera
  tráfego desnecessário e pode fazer o campo "pular" com a resposta do
  servidor. Melhoria futura: debounce ou salvar só no `onBlur`.
- **`server/routes/` está vazio** — todas as rotas vivem em `server.js`
  monolítico. Se for refatorado para múltiplos arquivos de rota no futuro,
  ou populá-lo de fato ou remover o diretório vazio (hoje é só ruído).
- **Edição de atributo via `window.prompt`** em `Character.jsx` — funcional
  mas destoa visualmente do resto da UI (candidato a virar um modal/input
  inline no futuro).
- **Sem tratamento de concorrência**: se o mesmo personagem for editado nos
  dois dispositivos ao mesmo tempo, o último `PATCH` a chegar vence
  (last-write-wins). Aceitável hoje porque o uso real é um personagem por
  dispositivo, nunca o mesmo nos dois.
- **Sem autenticação** — qualquer dispositivo na mesma rede Wi-Fi consegue
  ler/editar as fichas. Aceitável para uso doméstico; reconsiderar se a rede
  for compartilhada com visitas.
- **`server/dnd.db` é versionado de propósito** (removido do `.gitignore`
  desde 2026-07-26, decisão do Bruno, para poder abrir os personagens em
  outro notebook sem recriar o progresso do zero). `dnd.db-shm`/`dnd.db-wal`
  continuam ignorados (temporários do modo WAL, sempre incorporados ao
  arquivo principal num checkpoint antes de commitar). **Consequências
  diretas:** `npm run seed` recria o banco do zero e apaga o progresso real
  — nunca rodar depois de já ter jogado com os personagens reais; e por ser
  arquivo binário, editar em dois notebooks sem sincronizar entre commits
  gera conflito de merge sem solução automática (o fluxo multi-dispositivo
  "oficial" continua sendo um único servidor na LAN, não dois bancos locais
  divergentes).
- **Sem linter e sem testes no client** (ver seção 3) — só o server tem
  testes (`npm test`); regressão de interface só é pega rodando a aplicação
  manualmente ou por revisão de código.
- **Estado do repo em 2026-08-16**: branch `main` está 2 commits à frente de
  `origin/main` (não pushado) e há várias mudanças **não commitadas** em
  `client/` e `server/` (alinhamento editável, edição inline de itens,
  `FEAT_DESCRIPTIONS`, passe de responsividade — ver seção 4) mais dois
  scripts novos em `server/migrations/` e um diretório novo
  `.claude/skills/` (skill de projeto `coding-standards`, ver seção 3). Os
  arquivos `agentes/*.md` também aparecem modificados e há um
  `agentes/.backup-20260802-132654/` novo — isso é infraestrutura do
  próprio pipeline de agentes, não faz parte do código do produto.

## 7. Log de atualizações

- **2026-07-12** (pipeline, perfil P): Projeto criado do zero. Análise dos 4
  HTMLs originais, decisões de escopo com o Bruno (PV Biorn=29, stack
  Node/Express/SQLite/React aprovada, lore editável + anotações, seletor de
  personagem extensível), implementação completa (API+frontend+seed) e
  revisão validada rodando a aplicação de verdade. Veredito: **Aprovado com
  ressalvas** (ressalvas de baixa/média severidade, nenhuma bloqueante).
- **2026-07-12** (fix): erro `ERR_UNKNOWN_BUILTIN_MODULE` ao rodar — causa
  raiz era Node < 23 exigindo `--experimental-sqlite` explícito (o `nvm
  alias default` do Bruno apontava pra uma versão sem o módulo liberado por
  padrão). Corrigido adicionando a flag em todos os scripts npm e um
  `.nvmrc` (22) na raiz.
- **2026-07-13** (pipeline de correção, perfil leve: Analista → Dev →
  Revisor): 7 blocos de ajuste vindos de feedback de uso real — stepper de
  quantidade no inventário, bug de contraste CSS nos atributos, catálogo
  oficial de magias (`spell_catalog`, até nível 4 por classe), modelo de
  magias trocado de "toggle preparar" para "lista + botão Trocar" (com
  `spell_catalog` alimentando o modal), level-up reaproveitando esse mesmo
  modal para escolha de magia nova, recursos de classe com descrição
  completa em modal, e anotações de sessão viraram drawer (ícone 📓).
  Veredito: **Aprovado** (sem ressalvas bloqueantes; contraste confirmado
  por cálculo, recomendado check visual humano).
- **2026-07-13** (bloco 6, direto): Bruno ia subir o Biorn para nível 4 e
  pediu para garantir o fluxo de level-up até nível 5 e incluir magias de
  expansão no catálogo (Biorn é Leonino, raça de expansão). Verificado que o
  gate de nível já era seguro por construção (`POST /levelup` só aceita
  `target = c.level + 1`, e o nível de magia acessível no modal vem de
  `spellSlots` reais do personagem) — nenhuma mudança de código necessária
  aí. Adicionadas 20 magias oficiais de expansão (XGE/TCE) em
  `spell_catalog_data.js`: 3 para Paladino (Maldição, Sono, Vínculo
  Protetor) e 17 para Druida (truques + níveis 1-4), com "(XGE)"/"(TCE)" no
  fim da descrição para ficar visível no modal. Inseridas de forma aditiva
  direto no `dnd.db` (`INSERT OR IGNORE` por `klass,name`) em vez de rodar
  `npm run seed`, para não resetar o progresso real dos personagens.
- **2026-07-26** (fix, direto): Bruno reportou que o Mato Verde aparecia com
  22-23 magias na lista, muito acima do que um druida nível 3 deveria ter
  preparado. Causa: o seed anterior ao redesenho do modelo de magias ainda
  inseria, junto das preparadas de fato, uma pilha de "conhecidas mas não
  preparadas" (sobra do antigo modelo de toggle) — como a tela nova não lê
  mais o campo `prepared`, tudo aparecia na lista. Corrigido em duas partes:
  (1) `seed.js` agora filtra `biornSpells`/`kaelSpells` antes de inserir,
  mantendo só truques + `always_prepared` + `prepared:true`; (2) removidas
  ao vivo 16 linhas órfãs do `dnd.db` (14 do Kael, 2 do Biorn) com um
  `DELETE` direcionado, sem tocar em PV/itens/notas. Resultado bate exato
  com `spells_prepared_max` de cada um (Biorn 5 magias = 2 sempre-preparadas
  + 3 preparadas; Kael 9 = 2 truques + 1 sempre-preparada + 6 preparadas).
- **2026-08-02** (fix direto, pós-pipeline): Bruno já tinha confirmado o
  level-up de verdade pros dois personagens (server rodando localmente,
  fora do fluxo dry-run planejado) e reportou 4 problemas ao testar contra
  a ficha real. Investigado e corrigido: (1) talento escolhido não
  aparecia em Traços & Características, só em texto solto — corrigido +
  criado endpoint que grava isso automaticamente pra futuros level-ups;
  (2) magias do Biorn — não era bug, todas as 6 escolhidas estavam salvas
  corretamente; (3) aumento de espaço de magia do Kael — não era bug
  (banco já tinha o valor certo), só faltava indicação visual clara (não
  implementado, ficou registrado como gap conhecido); (4) Kael sem jeito
  de escolher magia nova de nível (guia do Druida/4 só tinha passo de
  truque extra) — corrigido o guia pra futuros druidas e adicionada a
  magia certa pro Kael agora (Raio Lunar, backfill pontual, escolhida
  pelo Bruno pedir "escolha pra mim"). Criado endpoint genérico `POST
  /characters/:id/spells` (adicionar sem trocar) + botão na ficha.
- **2026-08-02** (pipeline, perfil custom: Analista → PO → Arquiteto →
  Designer → TL → Dev → Revisor, dividido em 2 fases): Bruno pediu para
  validar se Biorn e Kael estavam prontos pra subir de nível 3→4 no wizard
  planejado (HP → magias → escolha de ASI/talento). PO/Arquiteto/TL
  encontraram 3 bugs reais inspecionando código+banco (não previstos na
  análise inicial): nível 4 do Paladino sem passo de escolha de magia nem
  de atualização de recurso ("Cura pelas Maos"), e `hit_dice_total` nunca
  atualizado pelo `POST /levelup`. Corrigidos via migração idempotente
  (`server/migrations/2026-08-02-levelup-guide-fixes.js`) + espelhamento em
  `seed.js` + fix direto em `server.js`. Bruno também aprovou pacote
  completo de UX sugerido pelo Designer: indicador "Etapa X de Y",
  exibição antes→depois em PV/recursos, tela de resumo final sintética
  (client-side, não persistida), e badges de magia "sugerida" no catálogo
  (Bênção/Escudo da Fé/Favor Divino pro Biorn). Texto do guia do Kael
  corrigido (contava 6/7 magias preparadas contraditoriamente; correto é
  8 = SAB+nível). Dry-run: nenhum personagem foi de fato promovido de
  nível, `characters.level` continua 3 pros dois, validado por 2 Revisores
  (um por fase). Veredito: **Aprovado com ressalvas** em ambas as fases
  (nada bloqueante) — pendências: checagem visual no navegador (extensão
  Chrome indisponível na sessão) e `server/migrations/` ainda não
  commitado antes desta rodada.
- **2026-07-26** (decisão, direto): a pedido do Bruno, `server/dnd.db` passou
  a ser **versionado** (removido do `.gitignore`), pra poder abrir os
  personagens em outro notebook sem recriar o progresso do zero. Antes do
  commit foi feito `PRAGMA wal_checkpoint(TRUNCATE)` pra garantir que o
  conteúdo do WAL fosse incorporado ao arquivo principal. `dnd.db-shm` e
  `dnd.db-wal` continuam ignorados (são temporários do modo WAL). **Gotcha
  novo:** `npm run seed` recria o banco do zero e apaga o progresso — não
  rodar depois de já ter jogado; e como é um arquivo binário, editar em dois
  notebooks sem sincronizar entre commits gera conflito de merge sem solução
  automática (o fluxo multi-dispositivo "oficial" continua sendo um único
  servidor na LAN, não dois bancos locais divergentes).
- **2026-08-16** (init): Scan completo do repo pra atualizar este arquivo.
  Correções: seção 1 e 6 estavam desatualizadas dizendo que Biorn/Kael
  continuavam nível 3 e que o level-up era só dry-run — confirmado no
  `dnd.db` real (`characters.level = 4` pros dois) que o level-up foi
  aplicado de verdade; a árvore de pastas na seção 2 dizia `dnd.db #
  gitignored`, o que contradizia o próprio gotcha da seção 6 sobre ele ser
  versionado — corrigido. Adicionado: trabalho em andamento ainda não
  commitado (branch 2 commits à frente de `origin/main`) — alinhamento
  editável (`PATCH /characters/:id/alignment` + `AlignmentField`), edição
  inline de itens no inventário, tabela `FEAT_DESCRIPTIONS` no
  LevelUpWizard com o gotcha de sincronização manual com `seed.js`, duas
  migrações novas corrigindo descrições com números hardcoded desatualizados
  (e a regra geral que isso ensinou: descrição de regra nunca deve embutir
  número derivado de nível/atributo), e passe de responsividade
  mobile/tablet no CSS. Confirmado por varredura de arquivos: sem
  linter/testes configurados no projeto (fora de `node_modules`) — viraram
  itens explícitos nas seções 3 e 6. Registrada a existência da skill de
  projeto `.claude/skills/coding-standards/` (inglês obrigatório em código
  novo) e a tensão dela com o legado em português, sem migrar nada
  retroativamente. Nenhuma informação das seções 4/6 foi removida — só
  qualificada onde ficou provado desatualizada.
- **2026-08-16** (pipeline, perfil S sem Segurança: Analista → PO → Arquiteto
  → BDD → Designer → TL → Dev → QA → Revisor): Bruno pediu pra fazer o
  level-up pro nível 5. Analista descobriu que o conteúdo do guia de nível 5
  já existia commitado — escopo real virou "consertar/detalhar", não
  "construir". Corrigido via `server/migrations/2026-08-16-rewrite-level5-
  guide-content.js`: texto de todo passo `info`/`spells` reescrito no novo
  padrão "explicação + Exemplo:" (ver seção 3), e um bug funcional real
  corrigido (2 nomes de magia do Druida divergiam do `spell_catalog` e
  quebravam o destaque de "sugerida" no seletor). QA reprovou na 1ª rodada
  por um passo do Paladino ter ficado sem reescrever — corrigido em
  retrabalho rápido, revalidado. Revisor: **Aprovado com ressalvas** (não
  bloqueantes — checklist com número cru por dependência de âncora de outra
  migração, guarda de idempotência assimétrica entre Paladino/Druida no
  mesmo arquivo). Nível 5 confirmado sem escolha de subclasse pra nenhuma
  classe. Nível 4 ficou de fora (backlog separado). Level-up real (4→5) de
  Biorn e Kael **não foi aplicado** por nenhum agente — deliberado, envolve
  escolhas de jogo do Bruno, fica pendente pra ele rodar no app.
