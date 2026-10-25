// Reference bestiary for Wild Shape, Conjure Animals and Find Familiar.
// Stats follow the SRD 5.1 / Monster Manual 2014 stat blocks; speeds converted to meters (5 ft = 1,5 m).
// `photo` is a file name under client/public/beasts/ (null falls back to `emoji`).

// Shared trait texts (PT-BR), reused by several stat blocks.
const T = {
  keenSmell: { name: 'Faro Aguçado', text: 'Vantagem em testes de Sabedoria (Percepção) que dependam do olfato.' },
  keenHearing: { name: 'Audição Aguçada', text: 'Vantagem em testes de Sabedoria (Percepção) que dependam da audição.' },
  keenSight: { name: 'Visão Aguçada', text: 'Vantagem em testes de Sabedoria (Percepção) que dependam da visão.' },
  keenHearingSmell: { name: 'Audição e Faro Aguçados', text: 'Vantagem em testes de Sabedoria (Percepção) que dependam da audição ou do olfato.' },
  keenHearingSight: { name: 'Audição e Visão Aguçadas', text: 'Vantagem em testes de Sabedoria (Percepção) que dependam da audição ou da visão.' },
  packTactics: { name: 'Táticas de Matilha', text: 'Vantagem nas jogadas de ataque contra uma criatura se pelo menos um aliado estiver a até 1,5m dela e não estiver incapacitado.' },
  echolocation: { name: 'Ecolocalização', text: 'Não pode usar a percepção às cegas enquanto estiver surdo.' },
  amphibious: { name: 'Anfíbio', text: 'Pode respirar ar e água.' },
  waterBreathing: { name: 'Respiração Aquática', text: 'Só consegue respirar debaixo d\'água.' },
  flyby: { name: 'Rasante', text: 'Não provoca ataques de oportunidade quando voa para fora do alcance de um inimigo.' },
  spiderClimb: { name: 'Escalada de Aranha', text: 'Pode escalar superfícies difíceis, inclusive de cabeça para baixo no teto, sem precisar de testes de habilidade.' },
  webSense: { name: 'Sentido de Teia', text: 'Enquanto estiver em contato com uma teia, sabe a localização exata de qualquer outra criatura em contato com a mesma teia.' },
  webWalker: { name: 'Andarilho da Teia', text: 'Ignora as restrições de movimento causadas por teias.' },
};

const BEASTS = [
  // ---- ND 1/8 ---------------------------------------------------------------
  {
    // SRD "Mastiff": the common dog stat block.
    key: 'cachorro', name: 'Cachorro (Mastim)', type: 'besta', size: 'Médio', cr: '1/8',
    ac: 12, hp: 5, speed: { walk: '12m' },
    abilities: { FOR: 13, DES: 14, CON: 12, INT: 3, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 3, damage: '1d6+1', damageType: 'perfurante', notes: 'Se o alvo for uma criatura, faz um teste de resistência de Força CD 11 ou fica caído.' },
    ],
    traits: [T.keenHearingSmell],
    familiar: false, emoji: '🐕', photo: 'cachorro.jpg',
  },
  // ---- ND 1/4 ---------------------------------------------------------------
  {
    key: 'lobo', name: 'Lobo', type: 'besta', size: 'Médio', cr: '1/4',
    ac: 13, hp: 11, speed: { walk: '12m' },
    abilities: { FOR: 12, DES: 15, CON: 12, INT: 3, SAB: 12, CAR: 6 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '2d4+2', damageType: 'perfurante', notes: 'Se o alvo for uma criatura, faz um teste de resistência de Força CD 11 ou fica caído.' },
    ],
    traits: [T.keenHearingSmell, T.packTactics],
    familiar: false, emoji: '🐺', photo: 'lobo.jpg',
  },
  {
    key: 'javali', name: 'Javali', type: 'besta', size: 'Médio', cr: '1/4',
    ac: 11, hp: 11, speed: { walk: '12m' },
    abilities: { FOR: 13, DES: 11, CON: 12, INT: 2, SAB: 9, CAR: 5 },
    senses: 'Percepção passiva 9',
    multiattack: null,
    attacks: [
      { name: 'Presa', bonus: 3, damage: '1d6+1', damageType: 'cortante', notes: 'Investida: se o javali se mover pelo menos 6m em linha reta até o alvo e acertar no mesmo turno, causa 1d6 de dano cortante extra e o alvo faz um teste de resistência de Força CD 11 ou fica caído.' },
    ],
    traits: [
      { name: 'Implacável', text: 'Recarrega após um descanso curto ou longo. Se sofrer 7 de dano ou menos que o deixaria com 0 PV, fica com 1 PV.' },
    ],
    familiar: false, emoji: '🐗', photo: 'javali.jpg',
  },
  {
    key: 'pantera', name: 'Pantera', type: 'besta', size: 'Médio', cr: '1/4',
    ac: 12, hp: 13, speed: { walk: '15m', climb: '12m' },
    abilities: { FOR: 14, DES: 15, CON: 10, INT: 3, SAB: 14, CAR: 7 },
    senses: 'Percepção passiva 14',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1d6+2', damageType: 'perfurante', notes: null },
      { name: 'Garra', bonus: 4, damage: '1d4+2', damageType: 'cortante', notes: 'Bote: se a pantera se mover pelo menos 6m em linha reta até a criatura e acertar a Garra no mesmo turno, o alvo faz um teste de resistência de Força CD 12 ou fica caído. Se cair, a pantera pode fazer um ataque de Mordida contra ele como ação bônus.' },
    ],
    traits: [T.keenSmell],
    familiar: false, emoji: '🐆', photo: 'pantera.jpg',
  },
  {
    key: 'cobra-constritora', name: 'Cobra Constritora', type: 'besta', size: 'Grande', cr: '1/4',
    ac: 12, hp: 13, speed: { walk: '9m', swim: '9m' },
    abilities: { FOR: 15, DES: 14, CON: 12, INT: 1, SAB: 10, CAR: 3 },
    senses: 'percepção às cegas 3m, Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1d6+2', damageType: 'perfurante', notes: null },
      { name: 'Constrição', bonus: 4, damage: '1d8+2', damageType: 'contundente', notes: 'O alvo fica agarrado (CD 14 para escapar). Enquanto estiver agarrado, fica impedido, e a cobra não pode usar Constrição em outro alvo.' },
    ],
    traits: [],
    familiar: false, emoji: '🐍', photo: 'cobra-constritora.jpg',
  },
  {
    key: 'alce', name: 'Alce', type: 'besta', size: 'Grande', cr: '1/4',
    ac: 10, hp: 13, speed: { walk: '15m' },
    abilities: { FOR: 16, DES: 10, CON: 12, INT: 2, SAB: 10, CAR: 6 },
    senses: 'Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Marrada', bonus: 5, damage: '1d6+3', damageType: 'contundente', notes: 'Investida: se o alce se mover pelo menos 6m em linha reta até o alvo e acertar no mesmo turno, causa 2d6 de dano extra e o alvo, se for uma criatura, faz um teste de resistência de Força CD 13 ou fica caído.' },
      { name: 'Cascos', bonus: 5, damage: '2d4+3', damageType: 'contundente', notes: 'Só contra uma criatura caída.' },
    ],
    traits: [],
    familiar: false, emoji: '🦌', photo: 'alce.jpg',
  },
  {
    key: 'coruja-gigante', name: 'Coruja Gigante', type: 'besta', size: 'Grande', cr: '1/4',
    ac: 12, hp: 19, speed: { walk: '1,5m', fly: '18m' },
    abilities: { FOR: 13, DES: 15, CON: 12, INT: 8, SAB: 13, CAR: 10 },
    senses: 'visão no escuro 36m, Percepção passiva 15',
    multiattack: null,
    attacks: [
      { name: 'Garras', bonus: 3, damage: '2d6+1', damageType: 'cortante', notes: null },
    ],
    traits: [
      T.flyby,
      T.keenHearingSight,
      { name: 'Idiomas', text: 'Fala Coruja Gigante; entende Comum, Élfico e Silvestre, mas não fala essas línguas.' },
    ],
    familiar: false, emoji: '🦉', photo: 'coruja-gigante.jpg',
  },
  {
    key: 'morcego-gigante', name: 'Morcego Gigante', type: 'besta', size: 'Grande', cr: '1/4',
    ac: 13, hp: 22, speed: { walk: '3m', fly: '18m' },
    abilities: { FOR: 15, DES: 16, CON: 11, INT: 2, SAB: 12, CAR: 6 },
    senses: 'percepção às cegas 18m, Percepção passiva 11',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1d6+2', damageType: 'perfurante', notes: null },
    ],
    traits: [T.echolocation, T.keenHearing],
    familiar: false, emoji: '🦇', photo: 'morcego-gigante.jpg',
  },
  {
    key: 'ra-gigante', name: 'Rã Gigante', type: 'besta', size: 'Médio', cr: '1/4',
    ac: 11, hp: 18, speed: { walk: '9m', swim: '9m' },
    abilities: { FOR: 12, DES: 13, CON: 11, INT: 2, SAB: 10, CAR: 3 },
    senses: 'visão no escuro 9m, Percepção passiva 12',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 3, damage: '1d6+1', damageType: 'perfurante', notes: 'O alvo fica agarrado (CD 11 para escapar). Enquanto estiver agarrado, fica impedido, e a rã não pode morder outro alvo.' },
      { name: 'Engolir', bonus: 3, damage: '1d6+1', damageType: 'perfurante', notes: 'Ataque de Mordida contra um alvo Pequeno ou menor que ela esteja agarrando. Se acertar, o alvo é engolido e o agarrão termina: fica cego e impedido, tem cobertura total e sofre 2d4 de dano ácido no início de cada turno da rã. Só um alvo engolido por vez. Se a rã morrer, o alvo sai usando 1,5m de movimento e fica caído.' },
    ],
    traits: [
      T.amphibious,
      { name: 'Salto Parado', text: 'Salta até 6m em distância e até 3m em altura, com ou sem corrida.' },
    ],
    familiar: false, emoji: '🐸', photo: 'ra-gigante.jpg',
  },

  // ---- ND 1/2 ---------------------------------------------------------------
  {
    key: 'urso-negro', name: 'Urso Negro', type: 'besta', size: 'Médio', cr: '1/2',
    ac: 11, hp: 19, speed: { walk: '12m', climb: '9m' },
    abilities: { FOR: 15, DES: 10, CON: 14, INT: 2, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: 'Faz dois ataques: um de Mordida e um de Garras.',
    attacks: [
      { name: 'Mordida', bonus: 3, damage: '1d6+2', damageType: 'perfurante', notes: null },
      { name: 'Garras', bonus: 3, damage: '2d4+2', damageType: 'cortante', notes: null },
    ],
    traits: [T.keenSmell],
    familiar: false, emoji: '🐻', photo: 'urso-negro.jpg',
  },
  {
    key: 'crocodilo', name: 'Crocodilo', type: 'besta', size: 'Grande', cr: '1/2',
    ac: 12, hp: 19, speed: { walk: '6m', swim: '9m' },
    abilities: { FOR: 15, DES: 10, CON: 13, INT: 2, SAB: 10, CAR: 5 },
    senses: 'Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1d10+2', damageType: 'perfurante', notes: 'O alvo fica agarrado (CD 12 para escapar). Enquanto estiver agarrado, fica impedido, e o crocodilo não pode morder outro alvo.' },
    ],
    traits: [
      { name: 'Prender a Respiração', text: 'Consegue prender a respiração por 15 minutos.' },
    ],
    familiar: false, emoji: '🐊', photo: 'crocodilo.jpg',
  },
  {
    key: 'macaco', name: 'Macaco', type: 'besta', size: 'Médio', cr: '1/2',
    ac: 12, hp: 19, speed: { walk: '9m', climb: '9m' },
    abilities: { FOR: 16, DES: 14, CON: 14, INT: 6, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: 'Faz dois ataques de Soco.',
    attacks: [
      { name: 'Soco', bonus: 5, damage: '1d6+3', damageType: 'contundente', notes: null },
      { name: 'Pedra', bonus: 5, damage: '1d6+3', damageType: 'contundente', notes: 'Ataque à distância, alcance 7,5/15m.' },
    ],
    traits: [],
    familiar: false, emoji: '🦍', photo: 'macaco.jpg',
  },
  {
    key: 'bode-gigante', name: 'Bode Gigante', type: 'besta', size: 'Grande', cr: '1/2',
    ac: 11, hp: 19, speed: { walk: '12m' },
    abilities: { FOR: 17, DES: 11, CON: 12, INT: 3, SAB: 12, CAR: 6 },
    senses: 'Percepção passiva 11',
    multiattack: null,
    attacks: [
      { name: 'Marrada', bonus: 5, damage: '2d4+3', damageType: 'contundente', notes: 'Investida: se o bode se mover pelo menos 6m em linha reta até o alvo e acertar no mesmo turno, causa 2d4 de dano contundente extra e o alvo, se for uma criatura, faz um teste de resistência de Força CD 13 ou fica caído.' },
    ],
    traits: [
      { name: 'Pé Firme', text: 'Vantagem em testes de resistência de Força e Destreza contra efeitos que o deixariam caído.' },
    ],
    familiar: false, emoji: '🐐', photo: 'bode-gigante.jpg',
  },
  {
    key: 'vespa-gigante', name: 'Vespa Gigante', type: 'besta', size: 'Médio', cr: '1/2',
    ac: 12, hp: 13, speed: { walk: '3m', fly: '15m' },
    abilities: { FOR: 10, DES: 14, CON: 10, INT: 1, SAB: 10, CAR: 3 },
    senses: 'Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Ferrão', bonus: 4, damage: '1d6+2', damageType: 'perfurante', notes: 'O alvo faz um teste de resistência de Constituição CD 11: sofre 3d6 de dano venenoso se falhar, ou metade se passar. Se o veneno o deixar com 0 PV, ele fica estável, mas envenenado por 1 hora (mesmo recuperando PV) e paralisado enquanto estiver envenenado assim.' },
    ],
    traits: [],
    familiar: false, emoji: '🐝', photo: 'vespa-gigante.jpg',
  },
  {
    key: 'cavalo-de-guerra', name: 'Cavalo de Guerra', type: 'besta', size: 'Grande', cr: '1/2',
    ac: 11, hp: 19, speed: { walk: '18m' },
    abilities: { FOR: 18, DES: 12, CON: 13, INT: 2, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 11',
    multiattack: null,
    attacks: [
      { name: 'Cascos', bonus: 6, damage: '2d6+4', damageType: 'contundente', notes: 'Investida Atropeladora: se o cavalo se mover pelo menos 6m em linha reta até a criatura e acertar no mesmo turno, o alvo faz um teste de resistência de Força CD 14 ou fica caído. Se cair, o cavalo pode fazer outro ataque de Cascos contra ele como ação bônus.' },
    ],
    traits: [],
    familiar: false, emoji: '🐎', photo: 'cavalo-de-guerra.jpg',
  },
  {
    key: 'tubarao-de-recife', name: 'Tubarão de Recife', type: 'besta', size: 'Médio', cr: '1/2',
    ac: 12, hp: 22, speed: { walk: '0m', swim: '12m' },
    abilities: { FOR: 14, DES: 13, CON: 13, INT: 1, SAB: 10, CAR: 4 },
    senses: 'percepção às cegas 9m, Percepção passiva 12',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1d8+2', damageType: 'perfurante', notes: null },
    ],
    traits: [T.packTactics, T.waterBreathing],
    familiar: false, emoji: '🦈', photo: 'tubarao-de-recife.jpg',
  },

  // ---- ND 1 -----------------------------------------------------------------
  {
    key: 'urso-pardo', name: 'Urso Pardo', type: 'besta', size: 'Grande', cr: '1',
    ac: 11, hp: 34, speed: { walk: '12m', climb: '9m' },
    abilities: { FOR: 19, DES: 10, CON: 16, INT: 2, SAB: 13, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: 'Faz dois ataques: um de Mordida e um de Garras.',
    attacks: [
      { name: 'Mordida', bonus: 6, damage: '1d8+4', damageType: 'perfurante', notes: null },
      { name: 'Garras', bonus: 6, damage: '2d6+4', damageType: 'cortante', notes: null },
    ],
    traits: [T.keenSmell],
    familiar: false, emoji: '🐻', photo: 'urso-pardo.jpg',
  },
  {
    key: 'lobo-atroz', name: 'Lobo Atroz', type: 'besta', size: 'Grande', cr: '1',
    ac: 14, hp: 37, speed: { walk: '15m' },
    abilities: { FOR: 17, DES: 15, CON: 15, INT: 3, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '2d6+3', damageType: 'perfurante', notes: 'Se o alvo for uma criatura, faz um teste de resistência de Força CD 13 ou fica caído.' },
    ],
    traits: [T.keenHearingSmell, T.packTactics],
    familiar: false, emoji: '🐺', photo: 'lobo-atroz.jpg',
  },
  {
    key: 'aranha-gigante', name: 'Aranha Gigante', type: 'besta', size: 'Grande', cr: '1',
    ac: 14, hp: 26, speed: { walk: '9m', climb: '9m' },
    abilities: { FOR: 14, DES: 16, CON: 12, INT: 2, SAB: 11, CAR: 4 },
    senses: 'percepção às cegas 3m, visão no escuro 18m, Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '1d8+3', damageType: 'perfurante', notes: 'O alvo faz um teste de resistência de Constituição CD 11: sofre 2d8 de dano venenoso se falhar, ou metade se passar. Se o veneno o deixar com 0 PV, ele fica estável, mas envenenado por 1 hora (mesmo recuperando PV) e paralisado enquanto estiver envenenado assim.' },
      { name: 'Teia', bonus: 5, damage: '—', damageType: '—', notes: 'Recarga 5–6. Ataque à distância, alcance 9/18m, uma criatura: o alvo fica impedido pela teia. Com uma ação, ele pode fazer um teste de Força CD 12 para se soltar. A teia tem CA 10, 5 PV, vulnerabilidade a fogo e imunidade a dano contundente, venenoso e psíquico.' },
    ],
    traits: [T.spiderClimb, T.webSense, T.webWalker],
    familiar: false, emoji: '🕷️', photo: 'aranha-gigante.jpg',
  },
  {
    key: 'tigre', name: 'Tigre', type: 'besta', size: 'Grande', cr: '1',
    ac: 12, hp: 37, speed: { walk: '12m' },
    abilities: { FOR: 17, DES: 15, CON: 14, INT: 3, SAB: 12, CAR: 8 },
    senses: 'visão no escuro 18m, Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '1d10+3', damageType: 'perfurante', notes: null },
      { name: 'Garra', bonus: 5, damage: '1d8+3', damageType: 'cortante', notes: 'Bote: se o tigre se mover pelo menos 6m em linha reta até a criatura e acertar a Garra no mesmo turno, o alvo faz um teste de resistência de Força CD 13 ou fica caído. Se cair, o tigre pode fazer um ataque de Mordida contra ele como ação bônus.' },
    ],
    traits: [T.keenSmell],
    familiar: false, emoji: '🐅', photo: 'tigre.jpg',
  },
  {
    key: 'leao', name: 'Leão', type: 'besta', size: 'Grande', cr: '1',
    ac: 12, hp: 26, speed: { walk: '15m' },
    abilities: { FOR: 17, DES: 15, CON: 13, INT: 3, SAB: 12, CAR: 8 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '1d8+3', damageType: 'perfurante', notes: null },
      { name: 'Garra', bonus: 5, damage: '1d6+3', damageType: 'cortante', notes: 'Bote: se o leão se mover pelo menos 6m em linha reta até a criatura e acertar a Garra no mesmo turno, o alvo faz um teste de resistência de Força CD 13 ou fica caído. Se cair, o leão pode fazer um ataque de Mordida contra ele como ação bônus.' },
    ],
    traits: [
      T.keenSmell,
      T.packTactics,
      { name: 'Salto com Corrida', text: 'Com 3m de corrida, salta até 7,5m em distância.' },
    ],
    familiar: false, emoji: '🦁', photo: 'leao.jpg',
  },
  {
    key: 'hiena-gigante', name: 'Hiena Gigante', type: 'besta', size: 'Grande', cr: '1',
    ac: 12, hp: 45, speed: { walk: '15m' },
    abilities: { FOR: 16, DES: 14, CON: 14, INT: 2, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '2d6+3', damageType: 'perfurante', notes: null },
    ],
    traits: [
      { name: 'Rompante', text: 'Quando reduz uma criatura a 0 PV com um ataque corpo a corpo no seu turno, pode usar uma ação bônus para se mover até metade do deslocamento e fazer um ataque de Mordida.' },
    ],
    familiar: false, emoji: '🐕', photo: 'hiena-gigante.jpg',
  },
  {
    key: 'aguia-gigante', name: 'Águia Gigante', type: 'besta', size: 'Grande', cr: '1',
    ac: 13, hp: 26, speed: { walk: '3m', fly: '24m' },
    abilities: { FOR: 16, DES: 17, CON: 13, INT: 8, SAB: 14, CAR: 10 },
    senses: 'Percepção passiva 14',
    multiattack: 'Faz dois ataques: um de Bico e um de Garras.',
    attacks: [
      { name: 'Bico', bonus: 5, damage: '1d6+3', damageType: 'perfurante', notes: null },
      { name: 'Garras', bonus: 5, damage: '2d6+3', damageType: 'cortante', notes: null },
    ],
    traits: [
      T.keenSight,
      { name: 'Idiomas', text: 'Fala Águia Gigante; entende Comum e Auran, mas não fala essas línguas.' },
    ],
    familiar: false, emoji: '🦅', photo: 'aguia-gigante.jpg',
  },
  {
    key: 'sapo-gigante', name: 'Sapo Gigante', type: 'besta', size: 'Grande', cr: '1',
    ac: 11, hp: 39, speed: { walk: '6m', swim: '12m' },
    abilities: { FOR: 15, DES: 13, CON: 13, INT: 2, SAB: 10, CAR: 3 },
    senses: 'visão no escuro 9m, Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1d10+2', damageType: 'perfurante', notes: 'Mais 1d10 de dano venenoso. O alvo fica agarrado (CD 13 para escapar). Enquanto estiver agarrado, fica impedido, e o sapo não pode morder outro alvo.' },
      { name: 'Engolir', bonus: 4, damage: '1d10+2', damageType: 'perfurante', notes: 'Ataque de Mordida (com o veneno) contra um alvo Médio ou menor que ele esteja agarrando. Se acertar, o alvo é engolido e o agarrão termina: fica cego e impedido, tem cobertura total e sofre 3d6 de dano ácido no início de cada turno do sapo. Só um alvo engolido por vez. Se o sapo morrer, o alvo sai usando 1,5m de movimento e fica caído.' },
    ],
    traits: [
      T.amphibious,
      { name: 'Salto Parado', text: 'Salta até 6m em distância e até 3m em altura, com ou sem corrida.' },
    ],
    familiar: false, emoji: '🐸', photo: 'sapo-gigante.jpg',
  },

  // ---- ND 2 -----------------------------------------------------------------
  {
    key: 'urso-polar', name: 'Urso Polar', type: 'besta', size: 'Grande', cr: '2',
    ac: 12, hp: 42, speed: { walk: '12m', swim: '9m' },
    abilities: { FOR: 20, DES: 10, CON: 16, INT: 2, SAB: 13, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: 'Faz dois ataques: um de Mordida e um de Garras.',
    attacks: [
      { name: 'Mordida', bonus: 7, damage: '1d8+5', damageType: 'perfurante', notes: null },
      { name: 'Garras', bonus: 7, damage: '2d6+5', damageType: 'cortante', notes: null },
    ],
    traits: [T.keenSmell],
    familiar: false, emoji: '🐻‍❄️', photo: 'urso-polar.jpg',
  },
  {
    key: 'tigre-dentes-de-sabre', name: 'Tigre-dentes-de-sabre', type: 'besta', size: 'Grande', cr: '2',
    ac: 12, hp: 52, speed: { walk: '12m' },
    abilities: { FOR: 18, DES: 14, CON: 15, INT: 3, SAB: 12, CAR: 8 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 6, damage: '1d10+5', damageType: 'perfurante', notes: null },
      { name: 'Garra', bonus: 6, damage: '2d6+5', damageType: 'cortante', notes: 'Bote: se o tigre se mover pelo menos 6m em linha reta até a criatura e acertar a Garra no mesmo turno, o alvo faz um teste de resistência de Força CD 14 ou fica caído. Se cair, o tigre pode fazer um ataque de Mordida contra ele como ação bônus.' },
    ],
    traits: [T.keenSmell],
    familiar: false, emoji: '🐅', photo: 'tigre-dentes-de-sabre.jpg',
  },
  {
    key: 'plesiossauro', name: 'Plesiossauro', type: 'besta', size: 'Grande', cr: '2',
    ac: 13, hp: 68, speed: { walk: '6m', swim: '12m' },
    abilities: { FOR: 18, DES: 15, CON: 16, INT: 2, SAB: 12, CAR: 5 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 6, damage: '3d6+4', damageType: 'perfurante', notes: 'Alcance 3m.' },
    ],
    traits: [
      { name: 'Prender a Respiração', text: 'Consegue prender a respiração por 1 hora.' },
    ],
    familiar: false, emoji: '🦕', photo: 'plesiossauro.jpg',
  },
  {
    key: 'alossauro', name: 'Alossauro', type: 'besta', size: 'Grande', cr: '2',
    ac: 13, hp: 51, speed: { walk: '18m' },
    abilities: { FOR: 19, DES: 13, CON: 17, INT: 2, SAB: 12, CAR: 5 },
    senses: 'Percepção passiva 15',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 6, damage: '2d10+4', damageType: 'perfurante', notes: null },
      { name: 'Garra', bonus: 6, damage: '1d8+4', damageType: 'cortante', notes: 'Bote: se o alossauro se mover pelo menos 9m em linha reta até a criatura e acertar a Garra no mesmo turno, o alvo faz um teste de resistência de Força CD 13 ou fica caído. Se cair, o alossauro pode fazer um ataque de Mordida contra ele como ação bônus.' },
    ],
    traits: [],
    familiar: false, emoji: '🦖', photo: 'alossauro.jpg',
  },
  {
    key: 'rinoceronte', name: 'Rinoceronte', type: 'besta', size: 'Grande', cr: '2',
    ac: 11, hp: 45, speed: { walk: '12m' },
    abilities: { FOR: 21, DES: 8, CON: 15, INT: 2, SAB: 12, CAR: 6 },
    senses: 'Percepção passiva 11',
    multiattack: null,
    attacks: [
      { name: 'Chifrada', bonus: 7, damage: '2d8+5', damageType: 'contundente', notes: 'Investida: se o rinoceronte se mover pelo menos 6m em linha reta até o alvo e acertar no mesmo turno, causa 2d8 de dano contundente extra e o alvo, se for uma criatura, faz um teste de resistência de Força CD 15 ou fica caído.' },
    ],
    traits: [],
    familiar: false, emoji: '🦏', photo: 'rinoceronte.jpg',
  },
  {
    key: 'alce-gigante', name: 'Alce Gigante', type: 'besta', size: 'Enorme', cr: '2',
    ac: 14, hp: 42, speed: { walk: '18m' },
    abilities: { FOR: 19, DES: 16, CON: 14, INT: 7, SAB: 14, CAR: 10 },
    senses: 'Percepção passiva 14',
    multiattack: null,
    attacks: [
      { name: 'Marrada', bonus: 6, damage: '2d6+4', damageType: 'contundente', notes: 'Alcance 3m. Investida: se o alce se mover pelo menos 6m em linha reta até o alvo e acertar no mesmo turno, causa 2d6 de dano extra e o alvo, se for uma criatura, faz um teste de resistência de Força CD 14 ou fica caído.' },
      { name: 'Cascos', bonus: 6, damage: '4d8+4', damageType: 'contundente', notes: 'Só contra uma criatura caída.' },
    ],
    traits: [
      { name: 'Idiomas', text: 'Fala Alce Gigante; entende Comum, Élfico e Silvestre, mas não fala essas línguas.' },
    ],
    familiar: false, emoji: '🦌', photo: 'alce-gigante.jpg',
  },
  {
    key: 'cobra-constritora-gigante', name: 'Cobra Constritora Gigante', type: 'besta', size: 'Enorme', cr: '2',
    ac: 12, hp: 60, speed: { walk: '9m', swim: '9m' },
    abilities: { FOR: 19, DES: 14, CON: 12, INT: 1, SAB: 10, CAR: 3 },
    senses: 'percepção às cegas 3m, Percepção passiva 12',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 6, damage: '2d6+4', damageType: 'perfurante', notes: 'Alcance 3m.' },
      { name: 'Constrição', bonus: 6, damage: '2d8+4', damageType: 'contundente', notes: 'O alvo fica agarrado (CD 16 para escapar). Enquanto estiver agarrado, fica impedido, e a cobra não pode usar Constrição em outro alvo.' },
    ],
    traits: [],
    familiar: false, emoji: '🐍', photo: 'cobra-constritora-gigante.jpg',
  },

  // ---- Familiares (Encontrar Familiar) ---------------------------------------
  {
    key: 'morcego', name: 'Morcego', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 12, hp: 1, speed: { walk: '1,5m', fly: '9m' },
    abilities: { FOR: 2, DES: 15, CON: 8, INT: 2, SAB: 12, CAR: 4 },
    senses: 'percepção às cegas 18m, Percepção passiva 11',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 0, damage: '1', damageType: 'perfurante', notes: null },
    ],
    traits: [T.echolocation, T.keenHearing],
    familiar: true, emoji: '🦇', photo: 'morcego.jpg',
  },
  {
    key: 'gato', name: 'Gato', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 12, hp: 2, speed: { walk: '12m', climb: '9m' },
    abilities: { FOR: 3, DES: 15, CON: 10, INT: 3, SAB: 12, CAR: 7 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Garras', bonus: 0, damage: '1', damageType: 'cortante', notes: null },
    ],
    traits: [T.keenSmell],
    familiar: true, emoji: '🐈', photo: 'gato.jpg',
  },
  {
    key: 'caranguejo', name: 'Caranguejo', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 11, hp: 2, speed: { walk: '6m', swim: '6m' },
    abilities: { FOR: 2, DES: 11, CON: 10, INT: 1, SAB: 8, CAR: 2 },
    senses: 'percepção às cegas 9m, Percepção passiva 9',
    multiattack: null,
    attacks: [
      { name: 'Pinça', bonus: 0, damage: '1', damageType: 'contundente', notes: null },
    ],
    traits: [T.amphibious],
    familiar: true, emoji: '🦀', photo: 'caranguejo.jpg',
  },
  {
    key: 'sapo', name: 'Sapo', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 11, hp: 1, speed: { walk: '6m', swim: '6m' },
    abilities: { FOR: 1, DES: 13, CON: 8, INT: 1, SAB: 8, CAR: 3 },
    senses: 'visão no escuro 9m, Percepção passiva 11',
    multiattack: null,
    attacks: [],
    traits: [
      T.amphibious,
      { name: 'Salto Parado', text: 'Salta até 3m em distância e até 1,5m em altura, com ou sem corrida.' },
    ],
    familiar: true, emoji: '🐸', photo: 'sapo.jpg',
  },
  {
    key: 'falcao', name: 'Falcão', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 13, hp: 1, speed: { walk: '3m', fly: '18m' },
    abilities: { FOR: 5, DES: 16, CON: 8, INT: 2, SAB: 14, CAR: 6 },
    senses: 'Percepção passiva 14',
    multiattack: null,
    attacks: [
      { name: 'Garras', bonus: 5, damage: '1', damageType: 'cortante', notes: null },
    ],
    traits: [T.keenSight],
    familiar: true, emoji: '🦅', photo: 'falcao.jpg',
  },
  {
    key: 'lagarto', name: 'Lagarto', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 10, hp: 2, speed: { walk: '6m', climb: '6m' },
    abilities: { FOR: 2, DES: 11, CON: 10, INT: 1, SAB: 8, CAR: 3 },
    senses: 'visão no escuro 9m, Percepção passiva 9',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 0, damage: '1', damageType: 'perfurante', notes: null },
    ],
    traits: [],
    familiar: true, emoji: '🦎', photo: 'lagarto.jpg',
  },
  {
    key: 'polvo', name: 'Polvo', type: 'besta', size: 'Pequeno', cr: '0',
    ac: 12, hp: 3, speed: { walk: '1,5m', swim: '9m' },
    abilities: { FOR: 4, DES: 15, CON: 11, INT: 3, SAB: 10, CAR: 4 },
    senses: 'visão no escuro 9m, Percepção passiva 12',
    multiattack: null,
    attacks: [
      { name: 'Tentáculos', bonus: 4, damage: '1', damageType: 'contundente', notes: 'O alvo fica agarrado (CD 10 para escapar).' },
    ],
    traits: [
      { name: 'Prender a Respiração', text: 'Fora d\'água, consegue prender a respiração por 30 minutos.' },
      { name: 'Camuflagem Subaquática', text: 'Vantagem em testes de Destreza (Furtividade) feitos debaixo d\'água.' },
      T.waterBreathing,
      { name: 'Nuvem de Tinta', text: 'Ação, recarrega após um descanso curto ou longo. Debaixo d\'água, solta uma nuvem de tinta de 1,5m de raio ao redor de si. A área fica com escuridão densa por 1 minuto (uma correnteza forte pode dispersá-la). Depois de soltar a tinta, pode usar Disparada como ação bônus.' },
    ],
    familiar: true, emoji: '🐙', photo: 'polvo.jpg',
  },
  {
    key: 'coruja', name: 'Coruja', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 11, hp: 1, speed: { walk: '1,5m', fly: '18m' },
    abilities: { FOR: 3, DES: 13, CON: 8, INT: 2, SAB: 12, CAR: 7 },
    senses: 'visão no escuro 36m, Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Garras', bonus: 3, damage: '1', damageType: 'cortante', notes: null },
    ],
    traits: [T.flyby, T.keenHearingSight],
    familiar: true, emoji: '🦉', photo: 'coruja.jpg',
  },
  {
    // SRD lists the Poisonous Snake at CR 1/8 (not 0); kept accurate on purpose.
    key: 'cobra-venenosa', name: 'Cobra Venenosa', type: 'besta', size: 'Miúdo', cr: '1/8',
    ac: 13, hp: 2, speed: { walk: '9m', swim: '9m' },
    abilities: { FOR: 2, DES: 16, CON: 11, INT: 1, SAB: 10, CAR: 3 },
    senses: 'percepção às cegas 3m, Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '1', damageType: 'perfurante', notes: 'O alvo faz um teste de resistência de Constituição CD 10: sofre 2d4 de dano venenoso se falhar, ou metade se passar.' },
    ],
    traits: [],
    familiar: true, emoji: '🐍', photo: 'cobra-venenosa.jpg',
  },
  {
    key: 'peixe-quipper', name: 'Peixe Quipper', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 13, hp: 1, speed: { walk: '0m', swim: '12m' },
    abilities: { FOR: 2, DES: 16, CON: 9, INT: 1, SAB: 7, CAR: 2 },
    senses: 'visão no escuro 18m, Percepção passiva 8',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '1', damageType: 'perfurante', notes: null },
    ],
    traits: [
      { name: 'Frenesi Sanguinário', text: 'Vantagem nas jogadas de ataque corpo a corpo contra qualquer criatura que não esteja com todos os PV.' },
      T.waterBreathing,
    ],
    familiar: true, emoji: '🐟', photo: 'peixe-quipper.jpg',
  },
  {
    key: 'rato', name: 'Rato', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 10, hp: 1, speed: { walk: '6m' },
    abilities: { FOR: 2, DES: 11, CON: 9, INT: 2, SAB: 10, CAR: 4 },
    senses: 'visão no escuro 9m, Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 0, damage: '1', damageType: 'perfurante', notes: null },
    ],
    traits: [T.keenSmell],
    familiar: true, emoji: '🐀', photo: 'rato.jpg',
  },
  {
    key: 'corvo', name: 'Corvo', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 12, hp: 1, speed: { walk: '3m', fly: '15m' },
    abilities: { FOR: 2, DES: 14, CON: 8, INT: 2, SAB: 12, CAR: 6 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Bico', bonus: 4, damage: '1', damageType: 'perfurante', notes: null },
    ],
    traits: [
      { name: 'Imitação', text: 'Imita sons simples que já ouviu, como alguém sussurrando, um bebê chorando ou um animal guinchando. Quem ouve percebe a imitação com um teste de Sabedoria (Intuição) CD 10.' },
    ],
    familiar: true, emoji: '🐦‍⬛', photo: 'corvo.jpg',
  },
  {
    key: 'cavalo-marinho', name: 'Cavalo-marinho', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 11, hp: 1, speed: { walk: '0m', swim: '6m' },
    abilities: { FOR: 1, DES: 12, CON: 8, INT: 1, SAB: 10, CAR: 2 },
    senses: 'Percepção passiva 10',
    multiattack: null,
    attacks: [],
    traits: [T.waterBreathing],
    familiar: true, emoji: '🐠', photo: 'cavalo-marinho.jpg',
  },
  {
    key: 'aranha', name: 'Aranha', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 12, hp: 1, speed: { walk: '6m', climb: '6m' },
    abilities: { FOR: 2, DES: 14, CON: 8, INT: 1, SAB: 10, CAR: 2 },
    senses: 'visão no escuro 9m, Percepção passiva 10',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 4, damage: '1', damageType: 'perfurante', notes: 'O alvo faz um teste de resistência de Constituição CD 9 ou sofre 1d4 de dano venenoso.' },
    ],
    traits: [T.spiderClimb, T.webSense, T.webWalker],
    familiar: true, emoji: '🕷️', photo: 'aranha.jpg',
  },
  {
    key: 'doninha', name: 'Doninha', type: 'besta', size: 'Miúdo', cr: '0',
    ac: 13, hp: 1, speed: { walk: '9m' },
    abilities: { FOR: 3, DES: 16, CON: 8, INT: 2, SAB: 12, CAR: 3 },
    senses: 'Percepção passiva 13',
    multiattack: null,
    attacks: [
      { name: 'Mordida', bonus: 5, damage: '1', damageType: 'perfurante', notes: null },
    ],
    traits: [T.keenHearingSmell],
    familiar: true, emoji: '🦡', photo: 'doninha.jpg',
  },
];

const BY_KEY = new Map(BEASTS.map((b) => [b.key, b]));

function findBeast(key) {
  return BY_KEY.get(String(key));
}

module.exports = { BEASTS, findBeast };
