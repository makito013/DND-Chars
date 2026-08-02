# Contexto do Projeto — DND (ficha digital compacta)

## 1. Visão geral do projeto

Aplicação pessoal tipo "D&D Beyond compacto" para gerenciar 2 personagens de D&D 5e
do Bruno durante sessões de jogo:

- **Biorn** — paladino Leonin, nível 3.
- **Mato Verde / "Matinho" (Kael)** — druida Humano Variante, nível 3, Círculo da Lua.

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
  dnd.db                 # gerado pelo seed, gitignored
/client
  src/
    pages/Character.jsx
    components/          # Modal, SpellModal, SpellCatalogModal, NotesDrawer, LevelUpWizard
    api.js, styles.css
  dist/                  # build de produção servido pelo Express
package.json (raiz)  # scripts: setup, start, dev:server, dev:client
```

### Como rodar
```bash
npm run setup     # instala server+client, popula o banco, builda o client
npm start         # sobe tudo em http://localhost:3000
```
IP da LAN é impresso no boot do servidor (ex: `http://10.0.0.14:3000`) para
acessar do tablet. Resetar dados: `npm run seed`. Dev com hot reload:
`npm run dev:server` + `npm run dev:client` (`http://localhost:5173`).

## 3. Convenções de código

- Coluna de classe do personagem chamada `klass` no schema (evita a palavra
  reservada `class`).
- Cada endpoint de mutação retorna o **personagem completo** (agregado via
  `repo.js`), nunca só o campo alterado — o frontend sempre substitui o
  estado inteiro em vez de fazer merge parcial.
- Schema cobre: characters, abilities, saves, skills, spells (o que cada
  personagem TEM atualmente, com flag `always_prepared` para magias que não
  entram no fluxo de troca, ex. magias de Juramento), **spell_catalog**
  (dado de referência, independente de personagem — ver abaixo), spell_slots,
  items, resources (com `recharge`: `short`/`long`/`both`, e `description`
  com o texto completo da regra), traits (categorias
  race/class/subclass/feat/homebrew), lore (campos editáveis; `notes` saiu
  daqui, ver seção 4), wild_shapes, levelup_guide (`steps_json` data-driven —
  tipos de passo: `hp/choice/info/spells/slots/resource/checklist`).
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

## 4. Decisões importantes e histórico

- **PV máximo do Biorn = 29** (valor de `biorn.html`; `biorn_completo.html`
  tinha 28 pela fórmula 10+CON/6+CON — divergência resolvida com o Bruno em
  favor de 29).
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
  padrão.
- **Contrato de step types do wizard de level-up é fixo e documentado em
  `seed.js` (comentário próximo à função de seed de `levelup_guide`):**
  `info | hp | choice | spells | slots | resource | checklist`. O tipo
  `spells` tem dois shapes possíveis: `suggested: [nomes]` (escolha 100%
  livre no catálogo, ex. Paladino nível 4) ou `spells: [{name,
  always_prepared?}]` (algumas automáticas, outras sugeridas — ex. Druida
  nível 4). Qualquer novo tipo de step exige atualizar esse comentário E o
  switch em `LevelUpWizard.jsx`.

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
- **Wizard de level-up (nível 3→4) validado ponta a ponta via API real em
  2026-08-02** para Biorn (Paladino) e Kael/Mato Verde (Druida) — dado
  corrigido no `levelup_guide`, `hit_dice_total` corrigido, build do
  client passa. **Checagem visual no navegador ficou pendente** (extensão
  Chrome não conectada nesta sessão) — recomendado ao Bruno confirmar
  visualmente (indicador de etapa, textos antes→depois, tela de resumo,
  badges de magia sugerida) antes de usar na mesa de verdade.
- **Talento (feat) escolhido no level-up agora vira entrada em Traços &
  Características (categoria `feat`), não só texto nas Anotações de
  sessão.** `POST /levelup` aceita um campo opcional `body.feat = {name,
  description}`; o wizard extrai isso da opção `choice` escolhida quando
  ela começa com "Talento:" (ASI puro e a opção genérica "Outro (anotar)"
  não geram trait, só ficam no log de notas). Achado em 2026-08-02: Bruno
  já tinha subido os dois personagens de verdade e os talentos escolhidos
  (Great Weapon Master pro Biorn, Resiliente (CON) pro Kael) só existiam
  como texto solto — corrigido com backfill pontual (ver
  `server/migrations/2026-08-02-backfill-real-levelup-choices.js`).
- **Existe agora um endpoint genérico para adicionar magia nova sem trocar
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
- **`server/migrations/` é um diretório novo** (script de migração pontual
  de dado, ver seção 4) — sem framework de migrations, é convenção local:
  scripts avulsos, idempotentes, rodados manualmente uma vez, nunca via
  `npm run seed`.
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
