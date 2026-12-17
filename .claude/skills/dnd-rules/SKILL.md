---
name: dnd-rules
description: Use before stating or applying any Dungeons & Dragons rule - character creation, level-up, classes, species/races, backgrounds, spells, feats, equipment or build strategy. Official Wizards of the Coast content only, up to 5th edition including the 2024 revision; other editions only on request.
---

# D&D official rules

## Source policy

- **Official only:** books and documents published by Wizards of the Coast (or TSR, for old
  editions). No homebrew, third-party, wiki-invented or Unearthed Arcana (playtest) content. Use
  any of those only when the user names it explicitly, and label it as non-official.
- When asked for non-official content without that explicit request, decline and offer the
  closest official option.
- **Default scope:** 5th edition, both the 2014 rules and the 2024 revision, plus their official
  expansions. See `references/sources.md`.
- **Label every rule** with source and year: `PHB 2014`, `PHB 2024`, `Tasha's (2020)`.
- **When 2014 and 2024 differ,** show both and say which one applies to this character.
  - Existing portal characters (Biorn, Kael) use 2014 unless the user says otherwise.
  - New character: ask which ruleset; if the user has no preference, recommend 2024.
- **Do not mix rulesets silently.** Combining them (e.g. a 2014 subclass on a 2024 class) must
  be stated, following the backward-compatibility rules in `references/creation.md`.
- A line marked `(verify)` in the references is not confirmed: look it up before relying on it,
  or tell the user it is unconfirmed.

## Lookup order

1. **Project data**, for what the character already has. The current state lives in
   `server/dnd.db`. `server/seed.js` is only the starting state (level 3); later changes are in
   `server/migrations/` and in play. If you cannot read the database, read the migrations and
   **ask the user to confirm the current level and choices** before advising. Catalogs:
   `server/spell_catalog_data.js`, `server/spell_upcast_data.js`, `server/beast_data.js`,
   `server/rules/`. Project data is not the rules authority.
2. **The reference files** of this skill: `creation.md`, `classes.md`, `spells.md`, `feats.md`,
   `leveling.md`, `sources.md`.
3. **Official sources online:**
   - SRD 5.2.1 (2024) and SRD 5.1 (2014), free: https://www.dndbeyond.com/srd
   - D&D Beyond posts and free rules: https://www.dndbeyond.com
   - Wizards of the Coast announcements and errata: https://www.dndbeyond.com/posts
   Forum comments and fan wikis are not sources.
4. **Model knowledge,** when nothing above answers. Say: "de memória, não confirmei na fonte".

Never present a rule as verified when the source was unreachable or paywalled. The SRD covers
only part of each book; most subclasses, species and feats of the expansions are not in it.

## Edition override

The user can narrow or widen the scope per request. The override wins over the default and must
be stated in the answer.

| User says | Do |
|---|---|
| "use só 2014" / "só 2024" | Use only that ruleset. |
| "use o Xanathar / Tasha / <book>" | Include that book, with its label. |
| "sem expansões" | Core books only (PHB, DMG, MM) of the chosen year. |
| "use a 3.5 / 4ª / AD&D" | Switch edition entirely. These references do not cover it: look it up, label it, and flag anything from memory. |

The override lasts for the current character or question, not forever.

## Glossary

The portal and the user use PT-BR terms.

| English | PT-BR |
|---|---|
| Paladin / Druid | Paladino / Druida |
| Barbarian / Bard / Cleric / Fighter | Bárbaro / Bardo / Clérigo / Guerreiro |
| Monk / Ranger / Rogue | Monge / Patrulheiro (Guardião) / Ladino |
| Sorcerer / Warlock / Wizard / Artificer | Feiticeiro / Bruxo / Mago / Artífice |
| species / race | espécie / raça |
| background | antecedente |
| feat | talento |
| ability score | valor de atributo |
| proficiency bonus | bônus de proficiência |
| spell slot | espaço de magia |
| cantrip | truque |
| saving throw | teste de resistência (salvaguarda) |
| Wild Shape | Forma Selvagem |
| Lay on Hands | Cura pelas Mãos (Imposição das Mãos) |
| Divine Smite | Destruição Divina |
| short / long rest | descanso curto / longo |
