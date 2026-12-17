const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { BEASTS } = require('../beast_data');

const PHOTO_DIR = path.join(__dirname, '..', '..', 'client', 'public', 'beasts');

test('every beast photo points to an existing JPEG file larger than 5 KB', () => {
  for (const beast of BEASTS.filter((b) => b.photo !== null)) {
    const file = path.join(PHOTO_DIR, beast.photo);
    assert.ok(fs.existsSync(file), `${beast.key}: missing file ${beast.photo}`);
    const buf = fs.readFileSync(file);
    assert.ok(buf.length > 5 * 1024, `${beast.key}: file too small (${buf.length} bytes)`);
    assert.equal(buf[0], 0xff, `${beast.key}: not a JPEG`);
    assert.equal(buf[1], 0xd8, `${beast.key}: not a JPEG`);
  }
});

test('at least 90% of beasts have a photo', () => {
  const withPhoto = BEASTS.filter((b) => b.photo !== null).length;
  assert.ok(withPhoto / BEASTS.length >= 0.9, `only ${withPhoto}/${BEASTS.length} have a photo`);
});
