-- Esquema do banco de dados (SQLite) para o gerenciador de fichas D&D 5e.
-- Modelo unificado: cada personagem agrega dados de combate + lore + guia de level-up.
-- Extensivel: adicionar um 3o personagem = inserir linhas, sem hardcode em nenhuma camada.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS characters (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  name               TEXT NOT NULL,
  nickname           TEXT,
  race               TEXT,
  klass              TEXT,            -- "class" e palavra reservada em varias linguagens
  subclass           TEXT,
  level              INTEGER NOT NULL DEFAULT 1,
  background         TEXT,
  alignment          TEXT,
  xp                 INTEGER NOT NULL DEFAULT 0,
  prof_bonus         INTEGER NOT NULL DEFAULT 2,
  icon               TEXT,            -- emoji exibido no card
  color              TEXT,            -- cor tema (hex) do personagem
  size               TEXT,
  -- combate
  ac                 INTEGER NOT NULL DEFAULT 10,
  ac_source          TEXT,
  initiative         INTEGER NOT NULL DEFAULT 0,
  speed              TEXT,
  hp_max             INTEGER NOT NULL DEFAULT 1,
  hp_current         INTEGER NOT NULL DEFAULT 1,
  hp_temp            INTEGER NOT NULL DEFAULT 0,
  hit_die            TEXT NOT NULL DEFAULT 'd8',   -- ex: d10
  hit_dice_total     INTEGER NOT NULL DEFAULT 1,
  hit_dice_used      INTEGER NOT NULL DEFAULT 0,
  con_mod            INTEGER NOT NULL DEFAULT 0,   -- usado no calculo de cura por dado de vida / descanso
  death_success      INTEGER NOT NULL DEFAULT 0,
  death_fail         INTEGER NOT NULL DEFAULT 0,
  inspiration        INTEGER NOT NULL DEFAULT 0,
  -- conjuracao
  spell_ability      TEXT,
  spell_dc           INTEGER,
  spell_attack       INTEGER,
  spells_prepared_max INTEGER,        -- limite de magias preparadas (0/NULL = ilimitado)
  -- passivos e proficiencias (texto de referencia)
  passive_perception    INTEGER,
  passive_investigation INTEGER,
  prof_armor         TEXT,
  prof_weapons       TEXT,
  prof_tools         TEXT,
  prof_languages     TEXT,
  -- moedas
  cp INTEGER NOT NULL DEFAULT 0,
  sp INTEGER NOT NULL DEFAULT 0,
  ep INTEGER NOT NULL DEFAULT 0,
  gp INTEGER NOT NULL DEFAULT 0,
  pp INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS abilities (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  code         TEXT NOT NULL,         -- FOR/DES/CON/INT/SAB/CAR
  score        INTEGER NOT NULL,
  modifier     INTEGER NOT NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS saves (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  ability_code TEXT NOT NULL,
  proficient   INTEGER NOT NULL DEFAULT 0,
  value        INTEGER NOT NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS skills (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  ability_code TEXT NOT NULL,
  proficient   INTEGER NOT NULL DEFAULT 0,
  value        INTEGER NOT NULL,
  note         TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS spells (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id  INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  level         INTEGER NOT NULL DEFAULT 0,  -- 0 = truque
  school        TEXT,
  casting_time  TEXT,
  range         TEXT,
  components    TEXT,
  duration      TEXT,
  concentration INTEGER NOT NULL DEFAULT 0,
  ritual        INTEGER NOT NULL DEFAULT 0,
  save_dc       TEXT,
  description   TEXT,
  known         INTEGER NOT NULL DEFAULT 1,
  prepared      INTEGER NOT NULL DEFAULT 0,
  always_prepared INTEGER NOT NULL DEFAULT 0,  -- ex: magias de juramento; nao contam no limite e nao podem ser desmarcadas
  sort_order    INTEGER NOT NULL DEFAULT 0
);

-- Catalogo oficial de magias (referencia, independente de personagem).
-- Populado no seed com magias de Paladino e Druida (D&D 5e) ate NIVEL 4 de magia.
-- Alimenta o modal de troca/escolha de magias (Bloco 4/5).
CREATE TABLE IF NOT EXISTS spell_catalog (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  klass         TEXT NOT NULL,               -- Paladino | Druida
  name          TEXT NOT NULL,
  level         INTEGER NOT NULL DEFAULT 0,  -- 0 = truque
  school        TEXT,
  casting_time  TEXT,
  range         TEXT,
  components    TEXT,
  duration      TEXT,
  concentration INTEGER NOT NULL DEFAULT 0,
  ritual        INTEGER NOT NULL DEFAULT 0,
  save_dc       TEXT,                        -- descricao curta da CD/ataque (ex: "Destreza", "Ataque +X")
  description   TEXT,
  UNIQUE(klass, name)
);

CREATE TABLE IF NOT EXISTS spell_slots (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  level        INTEGER NOT NULL,
  total        INTEGER NOT NULL DEFAULT 0,
  used         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  category     TEXT,
  quantity     INTEGER NOT NULL DEFAULT 1,
  stats        TEXT,      -- dano / defesa
  description  TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resources (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  description  TEXT,
  current      INTEGER NOT NULL DEFAULT 0,
  max          INTEGER NOT NULL DEFAULT 0,
  unit         TEXT,      -- ex: "usos", "PV"
  recharge     TEXT NOT NULL DEFAULT 'long',  -- short | long | both
  sort_order   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS traits (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  category     TEXT NOT NULL,   -- race | class | subclass | feat | homebrew
  name         TEXT NOT NULL,
  description  TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

-- Lore editavel + anotacoes de sessao (uma linha por campo, extensivel)
CREATE TABLE IF NOT EXISTS lore (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  field        TEXT NOT NULL,   -- appearance | personality | ideals | bonds | flaws | history | allies | notes
  label        TEXT NOT NULL,
  content      TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

-- Formas selvagens (tabela de referencia do druida; generica o suficiente para outras "listas")
CREATE TABLE IF NOT EXISTS wild_shapes (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  hp           TEXT,
  ac           TEXT,
  speed        TEXT,
  notes        TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

-- Conteudo do wizard de level-up, data-driven por classe + nivel.
-- steps_json: array de passos {type, title, body, ...}. Ver seed.js e routes/levelup.
CREATE TABLE IF NOT EXISTS levelup_guide (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  klass      TEXT NOT NULL,
  level      INTEGER NOT NULL,     -- nivel ALVO (para onde se sobe)
  title      TEXT,
  steps_json TEXT NOT NULL,
  UNIQUE(klass, level)
);

-- In-play state: concentration, Wild Shape, summoned creatures, familiar. Cleared on long rest.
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

-- Beasts a character has already seen (Wild Shape, Conjure Animals and familiar only allow these).
CREATE TABLE IF NOT EXISTS seen_beasts (
  character_id  INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  beast_key     TEXT NOT NULL,
  PRIMARY KEY (character_id, beast_key)
);
