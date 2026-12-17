'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const skillDir = __dirname;
const agentFile = path.join(skillDir, '..', '..', 'agents', 'dnd-character-advisor.md');

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

function assertFrontmatter(content, name) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(match, 'missing frontmatter');
  assert.match(match[1], new RegExp(`^name: ${name}$`, 'm'));
  assert.match(match[1], /^description: .+$/m);
}

test('skill has valid frontmatter', () => {
  assertFrontmatter(read(path.join(skillDir, 'SKILL.md')), 'dnd-rules');
});

test('skill declares source policy', () => {
  const skill = read(path.join(skillDir, 'SKILL.md'));
  for (const heading of ['Source policy', 'Lookup order', 'Edition override', 'Glossary']) {
    assert.match(skill, new RegExp(`^## ${heading}$`, 'm'));
  }
});

test('references exist', () => {
  for (const name of ['sources', 'creation', 'classes', 'spells', 'feats', 'leveling']) {
    const content = read(path.join(skillDir, 'references', `${name}.md`));
    assert.ok(content.trim().length > 0, `${name}.md is empty`);
  }
});

test('agent has valid frontmatter', () => {
  const agent = read(agentFile);
  assertFrontmatter(agent, 'dnd-character-advisor');
  assert.match(agent.split(/\n---\n/).slice(1).join('\n'), /dnd-rules/);
});

test('agent never writes to the portal', () => {
  const agent = read(agentFile);
  assert.match(agent, /^## Boundaries$/m);
  assert.match(agent, /never writes to the portal/);
});

test('agent defines strategy sheet', () => {
  assert.match(read(agentFile), /^## Strategy sheet$/m);
});

test('lookup order does not treat the seed as current state', () => {
  const skill = read(path.join(skillDir, 'SKILL.md'));
  assert.match(skill, /seed\.js` is only the starting state/);
  assert.match(skill, /server\/migrations\//);
});

const reference = (name) => read(path.join(skillDir, 'references', `${name}.md`));

test('paladin multiclass needs both abilities', () => {
  assert.match(reference('classes'), /Paladin: Strength 13 and Charisma 13/);
});

test('2024 reprints replace older versions', () => {
  assert.match(reference('creation'), /reprinted in PHB 2024 replaces its older version/);
});

test('2014 Lay on Hands cures disease and poison', () => {
  assert.match(reference('classes'), /cure one disease or neutralize one poison/);
});

test('Artificer first appeared in ERLW 2019', () => {
  assert.match(reference('classes'), /ERLW 2019/);
});

test('2024 species keep lineage choices', () => {
  assert.match(reference('creation'), /lineages, legacies and ancestries still exist/);
});

test('extra level 1 feat sources are listed', () => {
  assert.match(reference('feats'), /Custom Lineage/);
  assert.match(reference('feats'), /Versatile/);
  assert.match(reference('creation'), /Custom Lineage/);
});

test('Monster Manual label is consistent', () => {
  assert.doesNotMatch(reference('sources'), /MM 2024/);
});

test('official books with extra species are listed', () => {
  for (const abbreviation of ['EEPC', 'AcqInc', 'WBtW']) {
    assert.match(reference('sources'), new RegExp(`\\| ${abbreviation} \\|`));
  }
});

test('agent states it cannot read the database', () => {
  assert.match(read(agentFile), /cannot read `server\/dnd\.db`/);
});
