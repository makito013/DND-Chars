# Skill `dnd-rules` + agent `dnd-character-advisor` (short design)

## Intent and why
The user wants help creating new D&D characters, answering level-up questions and building a
character strategy. A second agent (outside this design) then applies the result in the
character portal (this app). The advisor must always consult an official-rules skill instead of
answering from loose memory.

## Goals
- Skill `dnd-rules` that knows the official rules and where to look them up.
- Agent `dnd-character-advisor` that always consults the skill, talks to the user in Portuguese
  and ends with a structured **strategy sheet** for the portal agent.
- Default scope: all official WotC content, including the 2024 revision. The user may narrow it
  per request (another edition, a specific expansion/book).

## Non-goals / anti-goals
- The advisor never writes to the portal, DB or app code. Failure = it edits the portal.
- No homebrew or third-party content, ever, unless the user explicitly names it.
- No local copy of the SRD data (heavy to maintain, partial coverage).
- No pretending a rule was verified when a source was unreachable.

## Constraints
- Lives in the project: `.claude/skills/dnd-rules/` and `.claude/agents/dnd-character-advisor.md`.
- Existing characters (Biorn, Kael) are 2014 rules; the portal data is in Portuguese.
- Project coding standard: names, folders and file names in English.

## Approaches considered
1. **One skill + one agent (chosen).** Simple, easy to add a book.
2. Skill + agent + a second skill for the handoff format. Isolates the contract but is overkill now.
3. Skill with local SRD JSON. Works offline but costly to maintain and covers only part of the books.

## Design
**Source policy (in `SKILL.md`)**
- Every cited rule carries source and year, e.g. `PHB 2014`, `PHB 2024`, `Tasha's (2020)`.
- When 2014 and 2024 differ, show both and say which applies to the character
  (Biorn/Kael: 2014 unless the user says otherwise; new characters: ask, recommend 2024 default
  only if the user has no preference).
- Official only. If a source can't be reached, state that the answer comes from memory and is unverified.

**Lookup order**
1. Project data (what the character already has: `server/` catalogs, level-up guides and migrations; the seed is only the starting state). The agent cannot read
   `dnd.db`, so it asks the user to confirm the current state.
2. Official/online sources: D&D Beyond, WotC SRD 5.1 and 5.2.
3. Model knowledge, flagged as unverified.

**Skill layout**
- `SKILL.md`: source policy, lookup order, edition override instructions, glossary EN/PT-BR.
- `references/sources.md`: official book index with edition/year and what each covers.
- `references/creation.md`, `classes.md`, `spells.md`, `feats.md`, `leveling.md`: topic rules and
  where the 2014/2024 differences are.

**Agent**
- Flows: new character, level-up question, strategy/build.
- Always loads `dnd-rules` before stating a rule. Replies in Portuguese.
- Ends each flow with the strategy sheet: ruleset/edition, ability scores, per-level choices,
  spells, feats, equipment, and the source for each item. Format is a plain markdown template
  inside the agent file.

## Left to the builder (my calls, correct me)
- Skill body and agent prompt written in English, user-facing replies in Portuguese; PT-BR game
  terms in a glossary.
- Reference files are seeded with the structure and the known 2014/2024 differences; they grow
  as the advisor is used.
- Not committed yet; I commit only when asked.
