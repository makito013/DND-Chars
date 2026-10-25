const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// Boots the Express app on a random port against a throwaway, freshly seeded DB.
// DB_PATH must be set before anything from server/ is required (db.js reads it at load time).
async function startTestServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dnd-test-'));
  const dbPath = path.join(dir, 'test.db');
  process.env.DB_PATH = dbPath;
  const serverDir = path.join(__dirname, '..');
  execFileSync(process.execPath, ['--experimental-sqlite', '--no-warnings', path.join(serverDir, 'seed.js')], {
    env: { ...process.env, DB_PATH: dbPath },
    stdio: 'pipe',
  });
  const { app } = require('../server');
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    try { require('../db').db.close(); } catch (_) { /* already closed */ }
    fs.rmSync(dir, { recursive: true, force: true });
  };
  return { baseUrl, close };
}

async function api(baseUrl, method, urlPath, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(baseUrl + urlPath, opts);
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch (_) { parsed = text; }
  return { status: res.status, body: parsed };
}

module.exports = { startTestServer, api };
