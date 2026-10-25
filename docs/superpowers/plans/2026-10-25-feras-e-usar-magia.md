# Feras em jogo e botão "Usar" magia: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A ficha substitui o papel no combate. O Mato Verde vira bicho, invoca animais ou um familiar escolhendo de uma lista, e cada bicho "em jogo" fica num cartão flutuante minimizável com foto, CA, ataques, tamanho e vida. Toda magia (e a Destruição Divina do Biorn) ganha o botão **Usar**, que desconta o espaço certo e mostra o que muda em cada nível.

**Architecture:** As regras ficam no servidor, em módulos puros testáveis (`server/rules/`), e os dados de referência ficam em módulos JS (`server/beast_data.js`, `server/spell_upcast_data.js`), servidos pela API, sem tabela nova para eles. O estado em jogo (concentração, transformação, invocação, familiar) fica numa tabela nova `active_effects`, criada sozinha no boot pelo `initSchema()`. As rotas novas ficam em `server/effects.js`, montado no router existente. O cliente só exibe e chama a API. Toda mutação devolve o personagem completo, como o resto do app.

**Tech Stack:** Node ≥ 22.5 + Express 4 + `node:sqlite` (CJS) · React 18 + Vite 5 (ESM) · testes com `node:test` embutido (nenhuma dependência nova).

**Spec:** `docs/superpowers/specs/2026-10-25-feras-e-usar-magia-design.md`. Leia a spec inteira antes da sua tarefa.

## Global Constraints

- **Nunca** rode `npm run seed` nem escreva no banco real `server/dnd.db`. Testes usam banco temporário via `DB_PATH`. O servidor do Bruno está rodando na porta 3000: não mate esse processo.
- **Não faça commit.** O repositório tem mudanças do Bruno não commitadas. O passo "Commit" de cada tarefa é substituído por "listar os arquivos tocados no relatório".
- Nenhuma dependência nova (nem no server nem no client).
- Identificadores e comentários de código novos em inglês. Texto de interface e dados de regra em português com acentos.
- Descrições não embutem números derivados de nível ou atributo do personagem ("mod. de Carisma", não "+2"). Números de estatística de bicho e dado de magia são fixos e podem aparecer.
- Estatísticas pelo Monster Manual 2014 / SRD 5.1 e regras do PHB 2014.
- Comando de teste: `npm test` na raiz (criado na Tarefa 1). Build do client: `npm run build` na raiz.
- Mensagens de erro da API em português, formato `{ error: '...' }` com status 400/404, como em `server/server.js`.

## Review Focus

1. Clique duplo no **Usar** ou no **Virar**: não pode gastar dois espaços/usos por engano. O botão fica desabilitado enquanto a requisição está pendente (Tarefas 7 e 8).
2. Espaço ou uso zerado: o botão do nível sem espaço fica desabilitado e a API recusa com 400 mesmo se o cliente mandar (teste na Tarefa 5).
3. Vida do bicho fora da faixa: −/+ e PATCH nunca deixam abaixo de 0 nem acima do PV máximo do bicho (teste na Tarefa 5).
4. Personagem sem a feature: Biorn não pode chamar wild-shape/familiar, e Mato Verde não pode usar Destruição Divina. A API recusa com 400 (teste na Tarefa 5).
5. Tela de celular (≈ 360px): o cartão aberto não pode passar da largura da tela, e com três bolinhas (transformação, invocação, familiar) elas não podem cobrir os botões do topo (checagem manual na Tarefa 8).

---

### Task 1: Base de testes e regras puras das feras

**Files:**
- Modify: `package.json` (raiz): script `"test": "node --experimental-sqlite --test \"server/test/**/*.test.js\""`
- Modify: `server/server.js` (final do arquivo): só chamar `app.listen` quando `require.main === module`; exportar `module.exports = { app }`
- Create: `server/test/helpers.js`
- Create: `server/rules/beasts.js`
- Test: `server/test/rules-beasts.test.js`

**Interfaces:**
- Produces `server/test/helpers.js`:
  - `startTestServer(): Promise<{ baseUrl: string, close: () => Promise<void> }>`. Cria um diretório temporário com `fs.mkdtempSync`, define `process.env.DB_PATH`, roda `node --experimental-sqlite server/seed.js` com `execFileSync` e esse env, e só então faz `require('../server')` e `app.listen(0)`. Cada arquivo de teste roda em processo próprio no `node --test`, então o `DB_PATH` não vaza entre arquivos.
  - `api(baseUrl, method, path, body?) -> Promise<{ status: number, body: any }>`.
- Produces `server/rules/beasts.js` (CJS):
  - `parseCr(cr: string) -> number` (`'1/4'` → 0.25, `'2'` → 2)
  - `wildShapeLimits(druidLevel: number, subclass: string) -> { maxCr: number, swim: boolean, fly: boolean }`. Para subclasse contendo `'Lua'`: `maxCr = level >= 6 ? Math.floor(level / 3) : 1`. Outras: `< 4` → 0.25, `< 8` → 0.5, senão 1. `swim = level >= 4`, `fly = level >= 8`.
  - `canWildShape(beast, limits) -> boolean`: `beast.type === 'besta'`, `parseCr(beast.cr) <= limits.maxCr`, e exclui bicho com `speed.swim` se `!limits.swim` e com `speed.fly` se `!limits.fly`.
  - `conjureAnimalsOptions(slotLevel: number) -> Array<{ cr: string, count: number }>`. Base `[{cr:'2',count:1},{cr:'1',count:2},{cr:'1/2',count:4},{cr:'1/4',count:8}]` × multiplicador (`slotLevel >= 9` → 4, `>= 7` → 3, `>= 5` → 2, senão 1).
  - `SUMMON_SPELLS = { 'Invocar Animais': { minSlot: 3 } }`

- [ ] **Step 1: Escrever os testes que falham** em `server/test/rules-beasts.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { parseCr, wildShapeLimits, canWildShape, conjureAnimalsOptions } = require('../rules/beasts');

const bear = { type: 'besta', cr: '1', speed: { walk: '12m' } };
const polar = { type: 'besta', cr: '2', speed: { walk: '12m', swim: '9m' } };
const eagle = { type: 'besta', cr: '1', speed: { walk: '3m', fly: '24m' } };
const croc = { type: 'besta', cr: '1/2', speed: { walk: '6m', swim: '9m' } };

test('parseCr', () => { assert.equal(parseCr('1/4'), 0.25); assert.equal(parseCr('1/2'), 0.5); assert.equal(parseCr('2'), 2); });
test('Moon druid level 5: CR 1, swim yes, fly no', () => {
  const l = wildShapeLimits(5, 'Circulo da Lua');
  assert.deepEqual(l, { maxCr: 1, swim: true, fly: false });
  assert.equal(canWildShape(bear, l), true);
  assert.equal(canWildShape(polar, l), false);
  assert.equal(canWildShape(eagle, l), false);
  assert.equal(canWildShape(croc, l), true);
});
test('Moon druid level 6 allows CR 2, level 8 allows fly', () => {
  assert.equal(canWildShape(polar, wildShapeLimits(6, 'Circulo da Lua')), true);
  assert.equal(canWildShape(eagle, wildShapeLimits(8, 'Circulo da Lua')), true);
});
test('Moon druid level 3 cannot swim', () => {
  assert.equal(canWildShape(croc, wildShapeLimits(3, 'Circulo da Lua')), false);
});
test('Conjure Animals options scale with slot', () => {
  assert.deepEqual(conjureAnimalsOptions(3).map((o) => o.count), [1, 2, 4, 8]);
  assert.deepEqual(conjureAnimalsOptions(5).map((o) => o.count), [2, 4, 8, 16]);
  assert.deepEqual(conjureAnimalsOptions(3).map((o) => o.cr), ['2', '1', '1/2', '1/4']);
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL com `Cannot find module '../rules/beasts'`.
- [ ] **Step 3: Implementar** `server/rules/beasts.js`, `server/test/helpers.js`, o script `test` e o guard de `listen` no `server/server.js`.
- [ ] **Step 4: Adicionar um smoke test** `server/test/server-smoke.test.js`: `startTestServer()`, depois `GET /api/characters` responde 200 com 2 personagens, e `close()`.
- [ ] **Step 5: Rodar.** Run: `npm test`. Expected: todos PASS. Run também `node --experimental-sqlite server/server.js` com `PORT=3098` e confirme que ele ainda sobe e imprime a URL (depois encerre esse processo, só ele).
- [ ] **Step 6: Relatório** com os arquivos tocados.

---

### Task 2: Bestiário (dados) e opções de fera por personagem

**Files:**
- Create: `server/beast_data.js`
- Create: `server/effects.js` (só a rota de opções nesta tarefa; a Tarefa 5 completa)
- Modify: `server/server.js`: `require('./effects')(api, { sendChar, ensureChar, clampInt })` antes de `app.use('/api', api)`
- Test: `server/test/beast-data.test.js`, `server/test/beast-options.test.js`

**Interfaces:**
- Consumes: `canWildShape`, `wildShapeLimits`, `parseCr` (Tarefa 1).
- Produces `server/beast_data.js`: `module.exports = { BEASTS, findBeast }`.
  - `findBeast(key: string) -> Beast | undefined`
  - Formato de `Beast`: `{ key: string /* slug, ex. 'urso-pardo' */, name: string, type: 'besta', size: 'Miúdo'|'Pequeno'|'Médio'|'Grande'|'Enorme', cr: string, ac: number, hp: number, speed: { walk: string, swim?: string, climb?: string, fly?: string, burrow?: string } /* em metros, ex. '12m' */, abilities: { FOR, DES, CON, INT, SAB, CAR: number }, senses: string, multiattack: string|null, attacks: Array<{ name: string, bonus: number, damage: string, damageType: string, notes: string|null }>, traits: Array<{ name: string, text: string }>, familiar: boolean, emoji: string, photo: string|null }`
- Produces a rota `GET /api/characters/:id/beast-options?mode=wild_shape|summon|familiar&cr=<cr>` → `Beast[]`, ordenada por CR e depois por nome.
  - `wild_shape`: `canWildShape(b, wildShapeLimits(char.level, char.subclass))`; 400 se `klass !== 'Druida'`.
  - `summon`: `type === 'besta'`, `cr === req.query.cr` e `familiar === false`; 400 se faltar `cr`.
  - `familiar`: `familiar === true`.

**Conteúdo (o que a spec fixa):**
- Feras de combate, 6 a 8 por ND, incluindo obrigatoriamente Urso Pardo, Lobo Atroz e Aranha Gigante. Lista recomendada:
  - ND ¼: Lobo, Javali, Pantera, Cobra Constritora, Alce, Coruja Gigante (voa), Morcego Gigante (voa), Rã Gigante.
  - ND ½: Urso Negro, Crocodilo (nada), Macaco (Ape), Bode Gigante, Vespa Gigante (voa), Cavalo de Guerra, Tubarão de Recife (nada).
  - ND 1: Urso Pardo, Lobo Atroz, Aranha Gigante, Tigre, Leão, Hiena Gigante, Águia Gigante (voa), Sapo Gigante.
  - ND 2: Urso Polar, Tigre-dentes-de-sabre, Plesiossauro, Alossauro, Rinoceronte, Alce Gigante, Cobra Constritora Gigante.
- Familiares (`familiar: true`, ND 0): morcego, gato, caranguejo, sapo, falcão, lagarto, polvo, coruja, cobra venenosa, peixe-quipper, rato, corvo, cavalo-marinho, aranha, doninha.
- Deslocamento convertido de pés para metros (5 ft = 1,5 m). Ataques com bônus, dano e tipo exatos do SRD 5.1. Efeitos como derrubar com a CD dentro de `notes`.
- `photo` fica `null` nesta tarefa (a Tarefa 3 preenche). `emoji` é obrigatório (fallback visual).

- [ ] **Step 1: Escrever os testes que falham.** Em `beast-data.test.js`:
  - Todo `key` é único e casa `/^[a-z0-9-]+$/`.
  - Todo bicho tem `name`, `size`, `cr`, `ac > 0`, `hp > 0`, `speed.walk`, `emoji` e `attacks` como array (pode ser vazio para familiar).
  - Existem pelo menos 6 bichos não familiares para cada ND `['1/4','1/2','1','2']`.
  - Existem exatamente os 15 familiares.
  - `findBeast('urso-pardo')` tem `ac === 11`, `hp === 34`, ataque `Mordida` com `bonus 6`, `damage '1d8+4'` e ataque `Garras` com `bonus 6`, `damage '2d6+4'`.

  Em `beast-options.test.js` (servidor de teste, personagem 2 = Mato Verde, que no seed está no nível 3, e personagem 1 = Biorn):
  - `mode=wild_shape` para o id 2 não contém nenhum bicho com `speed.swim` nem `speed.fly`, e todos têm CR ≤ 1.
  - `mode=summon&cr=1/4` devolve só ND ¼, inclusive voadores.
  - `mode=familiar` devolve 15.
  - `mode=wild_shape` para o id 1 → status 400.
- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL (módulo ausente).
- [ ] **Step 3: Implementar** `beast_data.js`, a rota em `effects.js` e o mount em `server.js`.
- [ ] **Step 4: Rodar.** `npm test` → PASS.
- [ ] **Step 5: Relatório** com os arquivos tocados e a lista final de bichos por ND.

---

### Task 3: Fotos reais dos bichos

**Files:**
- Create: `client/public/beasts/<key>.jpg` (uma por bicho do `BEASTS`)
- Create: `client/public/beasts/CREDITS.md`
- Modify: `server/beast_data.js`: preencher `photo: '<key>.jpg'`
- Test: `server/test/beast-photos.test.js`

**Interfaces:**
- Consumes: `BEASTS` (Tarefa 2).
- Produces: arquivos servidos em `/beasts/<key>.jpg` (o Vite copia `client/public/` para `dist/`).

- [ ] **Step 1: Escrever o teste que falha:** para todo bicho com `photo !== null`, o arquivo `client/public/beasts/${photo}` existe e tem mais de 5 KB. E pelo menos 90% dos bichos têm `photo !== null`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL (0% com foto).
- [ ] **Step 3: Baixar as fotos.** Use a API do Wikimedia Commons (`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=<termo em inglês>&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=480&format=json`) e baixe o `thumburl` (≈ 480px de largura).
  - Só aceite licenças livres (CC0, CC BY, CC BY-SA, domínio público). Anote no `CREDITS.md`, por bicho: arquivo, autor, licença e URL da página.
  - Dinossauros (Alossauro, Plesiossauro) e bichos gigantes: a melhor ilustração ou reconstrução livre, ou a foto do animal real mais próximo.
  - Se não achar imagem aceitável, deixe `photo: null` (o emoji cobre).
  - Salve os downloads só em `client/public/beasts/`. Não execute nada baixado.
- [ ] **Step 4: Rodar.** `npm test` → PASS. Abra 5 fotos aleatórias com a ferramenta Read para confirmar que mostram o bicho certo.
- [ ] **Step 5: Relatório** com os arquivos tocados e os bichos que ficaram sem foto.

---

### Task 4: Texto de nível superior das magias e Destruição Divina

**Files:**
- Create: `server/spell_upcast_data.js`
- Create: `server/rules/upcast.js`
- Modify: `server/repo.js` (`getCharacter`): anexar `upcast` em cada magia de nível ≥ 1, mais `slotActions` e `summon`
- Modify: `server/server.js` (`GET /spell-catalog`): anexar `upcast` a cada magia de nível ≥ 1 (calculado até o nível 9)
- Test: `server/test/upcast.test.js`

**Interfaces:**
- Produces `server/spell_upcast_data.js`: `module.exports = { UPCAST }`, com `UPCAST: { [spellName: string]: null | { text: (slotLevel: number) => string, delta?: (slotLevel: number, baseLevel: number) => string } }`. A chave é o `name` exato da magia, como no `spell_catalog`/`spells`. `null` = sem ganho ao subir de nível.
- Produces `server/rules/upcast.js`:
  - `describeLevels(spellName: string, baseLevel: number, maxSlotLevel: number) -> Array<{ level: number, text: string, delta: string|null }>`, com um item por nível de `baseLevel` até `maxSlotLevel`. Entrada `null` ou ausente: no nível base, `text = 'Efeito normal'`; acima, `text = 'Mesmo efeito do nível ' + baseLevel` e `delta = null`. Com entrada, `delta` no nível base é `null`.
  - `SLOT_ACTIONS = { Paladino: [{ key: 'divine_smite', name: 'Destruição Divina', minLevel: 1, upcastKey: 'Destruição Divina' }] }`. A entrada `UPCAST['Destruição Divina']` é: `text(n) = \`${Math.min(1 + n, 5)}d8 radiante (+1d8 contra mortos-vivos e corruptores)\``; `delta(n, b) = n > b ? \`+${Math.min(1 + n, 5) - 2}d8\` : null`.
  - `slotActionsFor(klass: string, maxSlotLevel: number) -> Array<{ key, name, minLevel, upcast: ReturnType<describeLevels> }>`
- `getCharacter` passa a devolver em cada spell de nível ≥ 1: `upcast: describeLevels(name, level, maxSlot)`, onde `maxSlot` é o maior `spell_slots.level` com `total > 0`. Também `slotActions: slotActionsFor(klass, maxSlot)` e, para magias em `SUMMON_SPELLS` (Tarefa 1), `summon: { optionsByLevel: { [slotLevel]: conjureAnimalsOptions(slotLevel) } }` para cada nível de `minSlot` até `maxSlot`.

**Conteúdo:**
- Uma entrada em `UPCAST` para **toda** magia de nível ≥ 1 do `CATALOG` (`server/spell_catalog_data.js`) e para toda magia de nível ≥ 1 dos personagens no seed (inclui `Passo Nebuloso` e `Imobilizar Pessoa`).
- Texto curto, que caiba num botão, no estilo "Cura 2d8 + mod. de conjuração", "Paralisa 2 humanoides", "Dura até 8 horas".
- Regras exatas do PHB 2014 (seção "Em Níveis Superiores" de cada magia).

- [ ] **Step 1: Escrever os testes que falham:**

```js
const { describeLevels, slotActionsFor } = require('../rules/upcast');
const { UPCAST } = require('../spell_upcast_data');
const { CATALOG } = require('../spell_catalog_data');

test('Curar Ferimentos scales by 1d8', () => {
  const l = describeLevels('Curar Ferimentos', 1, 2);
  assert.equal(l.length, 2);
  assert.match(l[0].text, /1d8/);
  assert.match(l[1].text, /2d8/);
  assert.equal(l[0].delta, null);
  assert.match(l[1].delta, /\+1d8/);
});
test('Imobilizar Pessoa adds one target per level', () => {
  assert.match(describeLevels('Imobilizar Pessoa', 2, 3)[1].text, /2 humanoides/);
});
test('spell without scaling', () => {
  const l = describeLevels('Passo Nebuloso', 2, 3);
  assert.equal(l[0].text, 'Efeito normal');
  assert.equal(l[1].text, 'Mesmo efeito do nível 2');
});
test('Divine Smite caps at 5d8', () => {
  const s = slotActionsFor('Paladino', 5)[0];
  assert.deepEqual(s.upcast.map((x) => x.text.slice(0, 3)), ['2d8', '3d8', '4d8', '5d8', '5d8']);
  assert.deepEqual(slotActionsFor('Druida', 3), []);
});
test('every catalog spell of level >= 1 has an UPCAST key', () => {
  const missing = CATALOG.filter((s) => s.level >= 1 && !(s.name in UPCAST)).map((s) => s.name);
  assert.deepEqual(missing, []);
});
```

  Mais um teste de API: `GET /api/characters/1` traz `slotActions[0].key === 'divine_smite'`, e cada magia de nível ≥ 1 do Biorn tem `upcast` como array não vazio.
- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL.
- [ ] **Step 3: Implementar** os dois módulos e os anexos em `repo.js` e `GET /spell-catalog`.
- [ ] **Step 4: Rodar.** `npm test` → PASS.
- [ ] **Step 5: Relatório** com os arquivos tocados e as magias que ficaram com `null`.

---

### Task 5: Estado em jogo: concentração, Usar, Forma Selvagem, invocação e familiar (API)

**Files:**
- Modify: `server/schema.sql`: nova tabela
- Modify: `server/seed.js` (`resetDb`): incluir `'active_effects'` no início da lista de tabelas
- Modify: `server/effects.js`: rotas abaixo
- Modify: `server/repo.js` (`getCharacter`): `effects` e `concentration`
- Modify: `server/server.js` (`POST /rest/long`): `DELETE FROM active_effects WHERE character_id=?`
- Test: `server/test/effects.test.js`

```sql
CREATE TABLE IF NOT EXISTS active_effects (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id           INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind                   TEXT NOT NULL,      -- concentration | wild_shape | summon | familiar
  source                 TEXT NOT NULL,      -- spell or feature name
  beast_key              TEXT,
  hp_json                TEXT,               -- JSON array, current HP per creature
  tied_to_concentration  INTEGER NOT NULL DEFAULT 0,
  created_at             TEXT NOT NULL DEFAULT (datetime('now'))
);
```

**Interfaces:**
- Consumes: `findBeast`, `canWildShape`, `wildShapeLimits`, `conjureAnimalsOptions`, `SUMMON_SPELLS`, `SLOT_ACTIONS`.
- Produces em `getCharacter`:
  - `effects: Array<{ id: number, kind: 'wild_shape'|'summon'|'familiar', source: string, beastKey: string, beast: Beast, hp: number[], tiedToConcentration: boolean }>` (sem as linhas `concentration`)
  - `concentration: { id: number, source: string } | null`
- Produces as rotas (todas devolvem o personagem completo via `sendChar`):
  - `POST /characters/:id/cast` com body `{ spellId?: number, action?: 'divine_smite', slotLevel?: number, mode?: 'slot'|'ritual'|'free', summon?: { beastKey: string, count: number } }`
    - `mode` padrão é `'slot'`: exige `slotLevel >= spell.level`, e o slot daquele nível com `used < total`; faz `used + 1`.
    - `'ritual'`: exige `spell.ritual`; não gasta nada.
    - `'free'`: exige um recurso cujo `name` começa com `` `${spell.name} (` `` e tem `current > 0`; faz `current - 1`.
    - Magia de nível 0 → 400 `'Truques não gastam espaço'`.
    - `action: 'divine_smite'`: só se `SLOT_ACTIONS[klass]` tem a ação, senão 400. Gasta slot como `'slot'`, sem concentração.
    - Se `spell.concentration`: apaga a linha `concentration` atual e as linhas `tied_to_concentration = 1`, depois insere `{kind:'concentration', source: spell.name}`.
    - Se `spell.name` está em `SUMMON_SPELLS`: `summon` é obrigatório. O par `{cr do bicho, count}` precisa existir em `conjureAnimalsOptions(slotLevel)`, e o bicho precisa ser `besta` e não familiar. Insere `{kind:'summon', source, beast_key, hp_json: Array(count).fill(beast.hp), tied_to_concentration: 1}`.
    - Tudo numa `transaction()`.
  - `POST /characters/:id/wild-shape` com `{ beastKey }`: exige `klass === 'Druida'`, `canWildShape`, e o recurso `name === 'Forma Selvagem'` com `current > 0`. Faz `current - 1`, apaga o `wild_shape` atual e insere o novo com `hp_json [beast.hp]`.
  - `POST /characters/:id/familiar` com `{ beastKey }`: exige um trait cujo `name` começa com `'Companheiro Selvagem'`, `beast.familiar`, e Forma Selvagem com `current > 0`. Faz `current - 1`, apaga o `familiar` atual e insere o novo.
  - `PATCH /characters/:id/effects/:effectId` com `{ hp: number[] }`: mesmo tamanho do array salvo, e cada valor limitado a `[0, beast.hp]`.
  - `DELETE /characters/:id/effects/:effectId`: se for `concentration`, apaga também as `tied_to_concentration = 1`. Se for um `summon` com `tied_to_concentration = 1`, apaga também a linha `concentration`. Efeito de outro personagem → 404.

- [ ] **Step 1: Escrever os testes que falham** em `effects.test.js`. Servidor de teste; no seed o Biorn (id 1) tem 3 espaços de Nv1, e o Mato Verde (id 2) está no nível 3 com 2 usos de Forma Selvagem. Para testar o Invocar Animais, o próprio teste insere direto no banco de teste (via `DB_PATH`) um espaço de Nv3 e a magia `Invocar Animais` para o id 2.
  - `cast` de Curar Ferimentos com `slotLevel 1` → 200, e o `spellSlots` de nível 1 passa a ter `used === 1`.
  - Com todos os espaços de Nv1 usados, `cast` com `slotLevel 1` → 400.
  - Duplo `cast` em sequência gasta exatamente 2 espaços (sem condição de corrida dentro da transação).
  - `cast` de truque → 400.
  - `cast` de Bênção e depois de outra magia de concentração → `concentration.source` é a segunda.
  - `cast` de Invocar Animais com `slotLevel 3` e `summon {beastKey:'lobo', count:8}` → `effects` tem um `summon` com `hp.length === 8`, e `concentration.source === 'Invocar Animais'`.
  - `summon` com `count: 9` → 400.
  - Lançar Bênção em seguida remove o summon.
  - `DELETE` do summon → `concentration === null`.
  - `wild-shape` com `'urso-pardo'` → recurso Forma Selvagem vai de 2 para 1 e `effects` tem `wild_shape` com `hp [34]`.
  - `wild-shape` com `'urso-polar'` → 400.
  - `wild-shape` no Biorn → 400.
  - `PATCH` hp `[-5]` → `[0]`, e `[999]` → `[34]`.
  - `familiar` `'gato'` e depois `'coruja'` → só um `familiar` em `effects`, e é a coruja.
  - `divine_smite` no Biorn gasta 1 espaço; no Mato Verde → 400.
  - `mode:'ritual'` em magia sem ritual → 400.
  - `mode:'free'` no Passo Nebuloso do Mato Verde consome o recurso `Passo Nebuloso (Fey Touched)` (se o seed não tiver esse recurso no nível 3, o teste insere).
  - `rest/long` limpa `effects` e `concentration`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL.
- [ ] **Step 3: Implementar** schema, rotas, `repo.js` e o descanso longo.
- [ ] **Step 4: Rodar.** `npm test` → PASS.
- [ ] **Step 5: Relatório** com os arquivos tocados.

---

### Task 6: Aposentar o campo `wildShapes` do guia de level-up

**Files:**
- Modify: `server/server.js`: remover o bloco `if (Array.isArray(body.wildShapes))` do `POST /levelup`
- Modify: `client/src/components/LevelUpWizard.jsx`: remover a coleta de `wildShapes` no `payload` e o bloco "Novas Formas Selvagens" do resumo
- Modify: `server/migrations/2026-10-25-druid-level6-guide-and-chain-mail.js`: no passo `'Novas formas na ficha'` de `DRUIDA_6_STEPS`, remover a chave `wildShapes` e trocar `title` por `'Novas formas na lista'` e `body` por: `'As feras de ND 2 passam a aparecer sozinhas na lista do botao Virar da Forma Selvagem, filtradas pelo seu nivel. O Urso Polar e o tanque, o Tigre-dentes-de-sabre causa mais dano quando consegue correr ate o alvo, e o Plesiossauro so vale a pena dentro da agua.\n\nExemplo: o combate comeca com o inimigo a uns 8 metros. Vire Tigre-dentes-de-sabre como acao bonus no turno seguinte, corra em linha reta e use o Bote para derruba-lo e morder de novo.'`. A constante `CR2_WILD_SHAPES` sai.
- Modify: `server/seed.js`: o mesmo passo no bloco `['Druida', 6, ...]` e o comentário do contrato de steps (tirar a linha do `wildShapes`)
- Modify: `agentes/CONTEXTO.md`: o parágrafo de 2026-10-25 que cita `wildShapes` passa a dizer que o campo foi aposentado e por quê

- [ ] **Step 1: Teste que falha** `server/test/guide-druid6.test.js`: no servidor de teste, `GET /api/characters/2/levelup` não ajuda (ele está no nível 3). Leia direto do banco de teste o `levelup_guide` de Druida/6 e afirme que nenhum passo tem a chave `wildShapes` e que existe um passo com `title === 'Novas formas na lista'`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test` → FAIL.
- [ ] **Step 3: Implementar** as edições acima. O seed e a migração precisam gerar exatamente o mesmo `steps_json`. Confira rodando `seed.js` num `DB_PATH` temporário e `run()` da migração em outra cópia temporária, e compare as strings.
- [ ] **Step 4: Rodar.** `npm test` → PASS, `npm run build` → OK.
- [ ] **Step 5: Relatório.** Avise que a migração precisa ser reaplicada no banco real pelo controlador.

---

### Task 7: Cliente: botão Usar, modal de nível, Destruição Divina e concentração

**Files:**
- Modify: `client/src/api.js`
- Create: `client/src/components/CastModal.jsx`
- Modify: `client/src/pages/Character.jsx` (`SpellsPanel` e a raiz `Character`)
- Modify: `client/src/styles.css`

**Interfaces:**
- Consumes: os campos `spell.upcast`, `spell.summon`, `char.slotActions` e `char.concentration` (Tarefas 4 e 5), e a rota `beast-options` (Tarefa 2).
- Produces `api.js`:
  - `cast(id, body)`
  - `wildShape(id, beastKey)`
  - `summonFamiliar(id, beastKey)`
  - `setEffectHp(id, effectId, hp)`
  - `endEffect(id, effectId)`
  - `getBeastOptions(id, mode, cr)`
- Produces `CastModal({ char, spell, action, onCast: (body) => Promise<void>, onClose, onPickBeasts: (cr, count, slotLevel) => void })`. Recebe ou `spell` (uma magia de `char.spells`) ou `action` (um item de `char.slotActions`).

**Comportamento (spec, "Usar magia" e mockup validado):**
- `SpellsPanel`: botão **Usar** em toda magia de nível ≥ 1, ao lado do ⓘ e do Trocar. Truques não têm botão.
- Abaixo das magias, uma seção "Recursos que gastam espaço" lista `char.slotActions`, cada uma com Usar.
- Opções de lançamento:
  - um botão por nível de `spell.upcast`, mostrando "Nível N", os pips de espaço restante, `text` e `delta` em destaque;
  - desabilitado se o slot daquele nível estiver sem espaço;
  - mais "Uso gratuito (<nome do recurso>)" se houver recurso começando com `` `${spell.name} (` `` com `current > 0`;
  - mais "Como ritual (sem gastar espaço, +10 minutos)" se `spell.ritual`.
- **Lança direto, sem modal**, quando há exatamente uma opção habilitada e nenhum aviso. Senão, abre o modal.
- Avisos no topo do modal:
  - `spell.concentration && char.concentration`: "Você está concentrado em <source>. Lançar esta magia encerra <source>."
  - se `char.effects` tem `wild_shape`: "Em Forma Selvagem você não pode lançar magias (a concentração continua valendo)."
- Magia com `spell.summon`: depois de escolher o nível, mostra as opções `spell.summon.optionsByLevel[nível]` ("1 de ND 2", "2 de ND 1"...). Ao escolher, chama `onPickBeasts(cr, count, slotLevel)`. A Tarefa 8 liga isso ao `BeastPicker` e manda o `cast` com `summon`. Até a Tarefa 8, deixe `onPickBeasts` como prop obrigatória.
- Chip de concentração no cabeçalho do painel de Conjuração: "Concentrado em <source> ✕". O ✕ chama `endEffect(char.id, char.concentration.id)`.
- Todo botão que dispara requisição fica desabilitado enquanto ela está pendente (Review Focus 1).
- O erro da API aparece no `err-banner` existente, via `act`.

- [ ] **Step 1: Implementar** `api.js`, `CastModal.jsx`, as mudanças em `Character.jsx` e os estilos (seguir as classes existentes: `.btn`, `.modal`, `.tag`, `.slot-pip`).
- [ ] **Step 2: Build.** `npm run build` → sucesso sem warnings novos.
- [ ] **Step 3: Verificação manual** com um servidor de teste em outra porta (`DB_PATH` temporário semeado e `PORT=3097`). Na ficha do Biorn:
  - Curar Ferimentos abre o modal (há Nv1 e, se você inserir no banco de teste, Nv2) mostrando 1d8 e 2d8 (+1d8).
  - Bênção seguida de outra magia de concentração mostra o aviso.
  - Destruição Divina gasta 1 espaço.
  - Clique duplo rápido não gasta 2.

  Encerre só o seu processo de teste.
- [ ] **Step 4: Relatório** com os arquivos tocados e o resultado da verificação.

---

### Task 8: Cliente: lista de feras, cartão flutuante, bolinhas e Forma Selvagem/familiar

**Files:**
- Create: `client/src/components/BeastPicker.jsx`
- Create: `client/src/components/EffectsDock.jsx`
- Create: `client/src/components/BeastCard.jsx`
- Modify: `client/src/pages/Character.jsx`: montar `<EffectsDock char={char} act={act} />` na raiz; botões **Virar** e **Familiar** no `ResourcesPanel` (linha do recurso `'Forma Selvagem'`; Familiar só se existir trait começando com `'Companheiro Selvagem'`); ligar o `onPickBeasts` do `CastModal`; remover `WildShapesPanel` e o uso dele
- Modify: `client/src/styles.css`

**Interfaces:**
- Consumes: `api.getBeastOptions`, `api.wildShape`, `api.summonFamiliar`, `api.cast`, `api.setEffectHp`, `api.endEffect`, e `char.effects` (Tarefa 5).
- Produces:
  - `BeastPicker({ title, beasts, actionLabel, onPick: (beast) => void, onClose })`
  - `EffectsDock({ char, act })`
  - `BeastCard({ effect, onHp: (hp: number[]) => void, onEnd: () => void, onMinimize: () => void })`

**Comportamento (spec "Objetivos" 1–5 e mockups validados):**
- `BeastPicker` (usa o `Modal` existente): cada item mostra foto `/beasts/<photo>` (ou o emoji grande se `photo` for null), nome, tamanho, ND, CA, PV, um resumo de ataque e o botão de ação. O resumo é `multiattack ? \`${attacks.length} ataques\` : \`${attacks[0].name} +${attacks[0].bonus}\``, ou "Sem ataque" para familiar.
  - Virar → `actionLabel 'Virar'`, com `getBeastOptions(id, 'wild_shape')`.
  - Familiar → `'Invocar'`, com `'familiar'`.
  - Invocar Animais → `'Invocar'`, com `('summon', cr)`. No `onPick`, chama `api.cast(id, { spellId, slotLevel, summon: { beastKey, count } })`.
- `EffectsDock`: `position: fixed`, canto inferior direito. Para cada efeito em `char.effects`, uma **bolinha** (minimizado) ou um **cartão** (aberto).
  - Bolinha: foto redonda (ou emoji), etiqueta embaixo `TRANSF. <hp>/<max>` para `wild_shape`, `INVOC. ×<n>` para `summon` e `INVOC. Familiar` para `familiar`. Tocar abre o cartão.
  - O estado minimizado é por dispositivo: `localStorage` com a chave `dnd:effect-min:<effectId>`, sempre dentro de try/catch e com padrão aberto.
  - Com mais de um efeito, as bolinhas empilham na vertical, e no máximo um cartão fica aberto por vez (abrir um minimiza os outros).
- `BeastCard`:
  - Cabeçalho com a etiqueta "TRANSFORMAÇÃO" ou "INVOCAÇÃO" (subtítulo "Familiar" ou "Concentração · até 1h" quando `tiedToConcentration`), foto, nome e "×n".
  - Chips de tamanho, CA e deslocamentos (todos os de `speed`).
  - Ataques com `+bonus · damage damageType` e `notes`, e o `multiattack`.
  - Traits resumidos.
  - Uma linha de vida por criatura ("Lobo 1", "Lobo 2"...; ou só "PV" quando há 1), com − e +. Criatura em 0 fica riscada.
  - "Ver mais" mostra atributos (com mod), sentidos e traits completos.
  - Botões "_ minimizar" e o de encerrar: "Voltar à forma normal", "Encerrar invocação" ou "Dispensar familiar".
  - `wild_shape` com `hp[0] === 0`: faixa de aviso "Voltou à forma normal: desconte na vida do Mato Verde o dano que passou de 0", com o botão de encerrar em destaque. Use `char.nickname || char.name` no texto, não um nome fixo.
- −/+ chamam `api.setEffectHp` com o array inteiro atualizado, limitando cada valor a `[0, beast.hp]` antes de enviar.
- Virar/Familiar desabilitados com `current === 0`. Familiar com um já ativo: o `BeastPicker` mostra no topo "Invocar outro substitui <nome atual>".
- Largura: cartão com `width: min(360px, calc(100vw - 24px))` e `max-height: 70vh` com rolagem interna. As bolinhas ficam acima do rodapé e nunca sobre a `topbar` (Review Focus 5).

- [ ] **Step 1: Implementar** os componentes, as ligações em `Character.jsx` e os estilos.
- [ ] **Step 2: Build.** `npm run build` → sucesso.
- [ ] **Step 3: Verificação manual** com um servidor de teste em `PORT=3097` e `DB_PATH` temporário. No banco de teste, suba o Mato Verde para o nível 5, com espaço de Nv3 e a magia Invocar Animais. Confira:
  - Virar Urso Pardo → bolinha e cartão; − até 0 mostra o aviso.
  - Invocar Animais 8 × Lobo → cartão com 8 linhas.
  - Familiar → terceira bolinha.
  - Minimizar, recarregar a página e o estado minimizado se mantém.
  - Na largura de 360px (DevTools ou janela estreita), nada passa da tela.

  Encerre só o seu processo.
- [ ] **Step 4: Relatório** com os arquivos tocados e o resultado da verificação.

---

### Fechamento (controlador)

- [ ] Reaplicar no banco real a migração `server/migrations/2026-10-25-druid-level6-guide-and-chain-mail.js` alterada na Tarefa 6, depois de backup de `server/dnd.db*`. A tabela `active_effects` é criada sozinha quando o Bruno reiniciar o `npm start`.
- [ ] `npm test` e `npm run build` verdes.
- [ ] Revisão final por subagente: revisão de código de tudo que foi tocado, análise contra a spec e teste ponta a ponta numa cópia do banco real (`DB_PATH` temporário, porta própria), incluindo os 5 itens do Review Focus.
- [ ] Atualizar `agentes/CONTEXTO.md` com as decisões novas: `active_effects`, bestiário e upcast em módulo JS, `npm test`.
