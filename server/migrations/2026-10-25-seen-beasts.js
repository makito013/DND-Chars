// Manual, idempotent migration.
// Run with: node --experimental-sqlite server/migrations/2026-10-25-seen-beasts.js
// (DB_PATH is honored by server/db.js, so it can be tested on a scratch copy first)
//
// WHY: Wild Shape only allows beasts the druid has already seen, and Bruno applies the same
// rule to Conjure Animals and the familiar. This creates the `seen_beasts` table (same DDL as
// schema.sql, via initSchema) and inserts each character's starting list from
// server/seen_beasts_data.js. INSERT OR IGNORE keeps beasts marked later in the app.
const { db, initSchema, transaction } = require('../db');
const { DEFAULT_SEEN_BEASTS } = require('../seen_beasts_data');

function run() {
  initSchema();
  transaction(() => {
    const ins = db.prepare('INSERT OR IGNORE INTO seen_beasts (character_id, beast_key) VALUES (?, ?)');
    for (const [name, keys] of Object.entries(DEFAULT_SEEN_BEASTS)) {
      const c = db.prepare('SELECT id FROM characters WHERE name=?').get(name);
      if (!c) continue;
      const added = keys.reduce((n, k) => n + ins.run(c.id, k).changes, 0);
      console.log(`[migration] ${name}: ${added} seen beast(s) added`);
    }
  });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
}

if (require.main === module) {
  run();
  console.log('[migration] Done.');
}

module.exports = { run };
