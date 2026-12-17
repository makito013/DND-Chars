const test = require('node:test');
const assert = require('node:assert');
const { startTestServer, api } = require('./helpers');

test('server boots on a temp DB and lists the 2 seeded characters', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const res = await api(baseUrl, 'GET', '/api/characters');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
  } finally {
    await close();
  }
});
