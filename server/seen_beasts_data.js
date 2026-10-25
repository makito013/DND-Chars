// Beasts each character has already seen, keyed by character name.
// Wild Shape (PHB 2014) only allows beasts the druid has seen; at this table the same
// rule applies to Conjure Animals and the Wild Companion familiar. New beasts met during
// the campaign are added from the app ("Já vi" button -> POST /seen-beasts), so this
// list is only the starting point used by seed.js and the 2026-10-25 migration.
const DEFAULT_SEEN_BEASTS = {
  // Swamp guardian: crocodiles, frogs/toads, snakes, lizards, crabs and fish of the
  // mangrove; tiger and lion confirmed by Bruno; the three forms he already used; plus
  // the small/medium animals everybody sees.
  'Mato Verde': [
    'crocodilo', 'tigre', 'leao',
    'urso-pardo', 'lobo-atroz', 'aranha-gigante',
    'ra-gigante', 'sapo-gigante', 'sapo', 'cobra-constritora', 'cobra-venenosa',
    'lagarto', 'caranguejo', 'peixe-quipper',
    'lobo', 'javali', 'cachorro', 'rato', 'corvo', 'gato', 'coruja', 'morcego', 'falcao', 'doninha', 'aranha',
  ],
};

module.exports = { DEFAULT_SEEN_BEASTS };
