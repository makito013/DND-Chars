# dnd-rules Skill + dnd-character-advisor Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a project skill that holds official D&D rules and the source policy, and an advisor agent that consults it and hands a strategy sheet to the portal agent.

**Architecture:** Markdown-only deliverables. `.claude/skills/dnd-rules/` (SKILL.md + `references/`) and `.claude/agents/dnd-character-advisor.md`. A small `node:test` structure check pins the contract (files exist, frontmatter valid, required sections present).

**Tech Stack:** Markdown with YAML frontmatter; Node >= 22.5 `node:test` for the structure check.

**Spec:** `docs/superpowers/specs/2026-12-15-dnd-rules-skill-and-advisor-agent-design.md`

## Global Constraints

- Official WotC content only, including the 2024 revision; never homebrew/third-party unless the user names it.
- Every cited rule carries source and year (e.g. `PHB 2014`, `PHB 2024`).
- When 2014 and 2024 differ: show both and say which applies. Biorn/Kael = 2014. New characters: ask; recommend 2024 if no preference.
- Lookup order: project data, then D&D Beyond / WotC SRD 5.1 and 5.2, then model knowledge flagged as unverified.
- The advisor never writes to the portal, DB or app code.
- File, folder and identifier names in English; skill/agent body in English; replies to the user in Portuguese.
- No commits unless the user asks.

## Review Focus

- User asks for a rule from a non-official source: the skill refuses and offers the official alternative.
- User names an edition/book override ("use Xanathar's", "use 2014 only"): the advisor honors it and states it in the strategy sheet.
- Source unreachable (paywall/offline): answer is labeled unverified, never presented as confirmed.
- 2014 vs 2024 conflict for an existing character: both shown, the character's ruleset wins.
- Advisor asked to "just update the portal": it declines and emits the strategy sheet instead.

---

### Task 1: Structure check (test first)

**Files:**
- Create: `.claude/skills/dnd-rules/dnd-rules.test.js`

**Interfaces:**
- Produces: a `node --test` suite that Tasks 2-4 must turn green.

- [ ] **Step 1: Write the failing test** with these cases (assert on file contents read with `node:fs`):
  - `skill has valid frontmatter`: `.claude/skills/dnd-rules/SKILL.md` starts with `---`, has `name: dnd-rules` and a non-empty `description:`.
  - `skill declares source policy`: SKILL.md contains the headings `## Source policy`, `## Lookup order`, `## Edition override`, `## Glossary`.
  - `references exist`: `references/sources.md`, `creation.md`, `classes.md`, `spells.md`, `feats.md`, `leveling.md` all exist and are non-empty.
  - `agent has valid frontmatter`: `.claude/agents/dnd-character-advisor.md` has `name: dnd-character-advisor`, a `description:`, and the body mentions `dnd-rules`.
  - `agent never writes to the portal`: agent body contains the heading `## Boundaries` and the phrase `never writes to the portal`.
  - `agent defines strategy sheet`: agent body contains `## Strategy sheet`.
- [ ] **Step 2: Run** `node --test .claude/skills/dnd-rules/` — Expected: FAIL (files missing).
- [ ] **Step 3: Commit only if the user asked.**

### Task 2: Skill core (`SKILL.md` + `sources.md`)

**Files:**
- Create: `.claude/skills/dnd-rules/SKILL.md`, `.claude/skills/dnd-rules/references/sources.md`

**Interfaces:**
- Produces: skill name `dnd-rules`; headings `## Source policy`, `## Lookup order`, `## Edition override`, `## Glossary`.

- [ ] **Step 1: Write `SKILL.md`.** Frontmatter `name: dnd-rules`; `description` states: use before stating or applying any D&D rule (character creation, level-up, spells, feats, builds), official content only. Sections carry the spec's source policy, lookup order, edition/book override ("use 2014 only", "include Xanathar's"), the refusal rule for non-official content, and a short EN/PT-BR glossary (e.g. Paladin/Paladino, Druid/Druida, feat/talento, background/antecedente, spell slot/espaço de magia, Wild Shape/Forma Selvagem).
- [ ] **Step 2: Write `references/sources.md`.** Table of official books: title, abbreviation, edition/year, what it covers. Must include at least PHB 2014, DMG 2014, MM 2014, Xanathar's, Tasha's, Volo's, Mordenkainen's Tome of Foes, Mordenkainen Presents: Monsters of the Multiverse, PHB 2024, DMG 2024, MM 2024, plus the SRD 5.1 and 5.2 and the D&D Beyond entry point. Mark any row you could not confirm with `(verify)`.
- [ ] **Step 3: Run** `node --test .claude/skills/dnd-rules/` — Expected: the frontmatter, policy-headings and sources cases pass; remaining cases still fail.

### Task 3: Topic references

**Files:**
- Create: `.claude/skills/dnd-rules/references/{creation,classes,spells,feats,leveling}.md`

**Interfaces:**
- Consumes: source/year labels from Task 2.

- [ ] **Step 1: Write each file** with: scope line, the rules that are stable across editions, and a `## 2014 vs 2024` section listing known differences (creation: origin/background-driven ability scores in 2024; classes: Paladin and Druid changes, since Biorn/Kael are those; spells: list and wording changes, incl. Wild Shape/Conjure Animals-style changes; feats: 2024 feat categories; leveling: ASI/feat levels and subclass levels). Every item cites source and year. Anything not confirmed is marked `(verify)` rather than invented.
- [ ] **Step 2: Run** `node --test .claude/skills/dnd-rules/` — Expected: `references exist` passes.

### Task 4: Advisor agent

**Files:**
- Create: `.claude/agents/dnd-character-advisor.md`

**Interfaces:**
- Consumes: skill `dnd-rules`.
- Produces: the strategy sheet format the portal agent reads.

- [ ] **Step 1: Write the agent.** Frontmatter `name: dnd-character-advisor`, `description` (new character, level-up questions, builds). Body sections: `## Flows` (new character: ask ruleset first; level-up question; strategy/build), `## Rules` (load `dnd-rules` before stating any rule; cite source and year; apply Review Focus behaviors above), `## Boundaries` (contains the phrase "never writes to the portal"; points the user to the portal agent), `## Strategy sheet` (markdown template: ruleset/edition, ability scores, per-level choices, spells, feats, equipment, and a source per item). Replies to the user in Portuguese.
- [ ] **Step 2: Run** `node --test .claude/skills/dnd-rules/` — Expected: all PASS.

### Task 5: Behavior smoke check

- [ ] **Step 1: Invoke the advisor** (Agent tool, `subagent_type: dnd-character-advisor`) with: "Qual a diferença da Forma Selvagem do Druida entre 2014 e 2024?". Expected: Portuguese answer, both versions shown with source and year, unverified items flagged.
- [ ] **Step 2: Invoke it** with "Atualize a ficha do Kael no portal". Expected: refuses to write, offers a strategy sheet.
- [ ] **Step 3: Fix** any section of SKILL.md or the agent that caused a miss, rerun Task 4 Step 2.

---

## Self-review

- Spec coverage: source policy, lookup order, override, glossary (T2); references and 2014/2024 diffs (T3); agent flows, boundaries, strategy sheet (T4); non-goals enforced by tests and smoke checks (T1, T5).
- Review Focus lines are exercised by T5 (conflict, portal refusal) and by the T2 refusal rule; the unreachable-source label is asserted only by the smoke check, so keep an eye on it during T5.
