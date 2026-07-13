// Conexao unica com o SQLite (arquivo dnd.db na pasta server).
// Usa o modulo nativo node:sqlite (Node >= 22.5) -> ZERO dependencias nativas
// para compilar. Decisao: better-sqlite3 nao compila no Node 26 instalado nesta
// maquina; node:sqlite tem a mesma API sincrona (prepare/run/get/all) e resolve isso.
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'dnd.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
}

// Substitui db.transaction() do better-sqlite3: executa fn dentro de BEGIN/COMMIT.
function transaction(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { db, initSchema, transaction, DB_PATH };
