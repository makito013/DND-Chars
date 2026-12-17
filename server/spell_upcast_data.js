// Per-slot-level effect texts ("At Higher Levels", PHB 2014; XGE/TCE where the
// catalog marks it). Keys are the EXACT spell `name` used in spell_catalog/spells.
//   null                      -> no benefit from a higher slot
//   { text(n), delta(n, b) }  -> text = full effect at slot n (short, fits a button);
//                                delta = what changed versus the base level b (null if nothing)
// Texts never embed numbers derived from the character (use "mod. de conjuração").
const { conjureAnimalsOptions } = require('./rules/beasts');

const plural = (count, one, many) => (count === 1 ? one : many);
const meters = (x) => String(x).replace('.', ',');
const plusDice = (count, die) => `+${count}${die}`;
const plusTargets = (k) => `+${k} ${plural(k, 'alvo', 'alvos')}`;

// Spell whose effect grows linearly with k = slots above its own `base` level.
function scaling(base, textFn, deltaFn) {
  return {
    text: (n) => textFn(Math.max(0, n - base), n),
    delta: (n, b) => (n > b ? deltaFn(n - b, n) : null),
  };
}

// Spell whose effect changes in steps: `valueAt(n)` gives the tier value; delta only
// appears when the tier differs from the base level's tier.
function tiered(valueAt, textFn, deltaFn) {
  return {
    text: (n) => textFn(valueAt(n)),
    delta: (n, b) => (n > b && valueAt(n) !== valueAt(b) ? deltaFn(valueAt(n), valueAt(b)) : null),
  };
}

// Summon spells: 1 de ND 2, 2 de ND 1, 4 de ND 1/2 ou 8 de ND 1/4, times a multiplier.
const MULTIPLIER_WORD = { 2: 'o dobro', 3: 'o triplo', 4: 'o quádruplo' };
function summonText(options) {
  const parts = options.map((o) => `${o.count} de ND ${o.cr}`);
  return `${parts.slice(0, -1).join(', ')} ou ${parts[parts.length - 1]}`;
}
function summonEntry(multiplierAt, noun) {
  const base = conjureAnimalsOptions(3);
  return tiered(
    multiplierAt,
    (mult) => summonText(base.map((o) => ({ cr: o.cr, count: o.count * mult }))),
    (mult) => `${MULTIPLIER_WORD[mult]} de ${noun}`,
  );
}

const bane = scaling(1, (k) => `Até ${3 + k} criaturas subtraem 1d4 em ataques e resistências`, plusTargets);
const hunterDuration = (n) => (n >= 5 ? '24 horas' : n >= 3 ? '8 horas' : '1 hora');

const UPCAST = {
  // ---- Class feature spent with a spell slot (Paladino) ----
  'Destruição Divina': {
    text: (n) => `${Math.min(1 + n, 5)}d8 radiante · +1d8 vs. mortos-vivos/corruptores`,
    delta: (n, b) => (n > b ? `+${Math.min(1 + n, 5) - 2}d8` : null),
  },

  // ---- Level 1 ----
  'Bencao': scaling(1, (k) => `Até ${3 + k} criaturas somam 1d4 em ataques e resistências`, plusTargets),
  'Maldicao (Bane)': bane,
  'Perdicao': bane,
  'Comando': scaling(1, (k) => `Comanda ${1 + k} ${plural(1 + k, 'criatura', 'criaturas')}`, plusTargets),
  'Duelo Compelido': null,
  'Curar Ferimentos': scaling(1, (k) => `Cura ${1 + k}d8 + mod. de conjuração`, (k) => plusDice(k, 'd8')),
  'Palavra Curativa': scaling(1, (k) => `Cura ${1 + k}d4 + mod. de conjuração`, (k) => plusDice(k, 'd4')),
  'Detectar o Bem e o Mal': null,
  'Detectar Magia': null,
  'Detectar Veneno e Doenca': null,
  'Favor Divino': null,
  'Heroismo': scaling(1, (k) => `${1 + k} ${plural(1 + k, 'criatura imune', 'criaturas imunes')} a medo, com PV temporários`, plusTargets),
  'Marca da Punicao': null,
  'Destruicao Colerica': null,
  'Chama Punitiva': scaling(1, (k) => `+${1 + k}d6 de fogo no acerto (queima 1d6 por turno)`, (k) => plusDice(k, 'd6')),
  'Trovao Punitivo': null,
  'Protecao contra o Bem e o Mal': null,
  'Purificar Comida e Bebida': null,
  'Escudo da Fe': null,
  'Sono (Sleep)': scaling(1, (k) => `Afeta ${5 + 2 * k}d8 PV de criaturas`, (k) => plusDice(2 * k, 'd8')),
  'Marca do Cacador': tiered(hunterDuration, (d) => `Concentração até ${d}`, (d) => `dura até ${d}`),
  'Absorver Elementos': scaling(1, (k) => `Resistência e +${1 + k}d6 no próximo corpo a corpo`, (k) => plusDice(k, 'd6')),
  'Amizade Animal': scaling(1, (k) => `Enfeitiça ${1 + k} ${plural(1 + k, 'besta', 'bestas')}`, plusTargets),
  'Enfeiticar Pessoa': scaling(1, (k) => `Enfeitiça ${1 + k} ${plural(1 + k, 'humanoide', 'humanoides')}`, plusTargets),
  'Criar ou Destruir Agua': scaling(1,
    (k) => `Até ${40 * (1 + k)} litros ou chuva em cubo de ${meters(9 + 1.5 * k)}m`,
    (k) => `+${40 * k} litros ou +${meters(1.5 * k)}m no cubo`),
  'Enredar': null,
  'Constricao': null,
  'Fogo das Fadas': null,
  'Nevoa Obscurecente': scaling(1, (k) => `Neblina com ${6 + 6 * k}m de raio`, (k) => `+${6 * k}m de raio`),
  'Bom Fruto': null,
  'Faca de Gelo': scaling(1, (k) => `1d10 perfurante + ${2 + k}d6 de frio na explosão`, (k) => plusDice(k, 'd6')),
  'Salto': null,
  'Passos Longos': scaling(1, (k) => `${1 + k} ${plural(1 + k, 'criatura', 'criaturas')} com +3m de deslocamento`, plusTargets),
  'Falar com Animais': null,
  'Onda Trovejante': scaling(1, (k) => `${2 + k}d8 sonoro e empurra 3m`, (k) => plusDice(k, 'd8')),
  'Tremor de Terra': scaling(1, (k) => `${1 + k}d6 de concussão e derruba`, (k) => plusDice(k, 'd6')),
  'Vinculo Bestial (Beast Bond)': null,
  'Armadilha (Snare)': null,

  // ---- Level 2 ----
  'Ajuda': scaling(2, (k) => `Até 3 criaturas ganham +${5 + 5 * k} PV máximos e atuais`, (k) => `+${5 * k} PV`),
  'Marca Flamejante': scaling(2, (k) => `+${2 + k}d6 radiante no acerto`, (k) => plusDice(k, 'd6')),
  'Encontrar Corcel': null,
  'Restauracao Menor': null,
  'Localizar Objeto': null,
  'Arma Magica': tiered((n) => (n >= 6 ? 3 : n >= 4 ? 2 : 1), (b) => `Arma mágica +${b}`, (b, b0) => `+${b - b0} no bônus`),
  'Protecao contra Veneno': null,
  'Zona da Verdade': null,
  'Vinculo Protetor (Warding Bond)': null,
  'Mensageiro Animal': scaling(2, (k) => `Mensageiro viaja por até ${24 + 48 * k} horas`, (k) => `+${48 * k} horas`),
  'Pele de Arvore': null,
  'Sentido Animal (Beast Sense)': null,
  'Visao no Escuro': null,
  'Realcar Atributo': scaling(2, (k) => `Afeta ${1 + k} ${plural(1 + k, 'criatura', 'criaturas')}`, plusTargets),
  'Encontrar Armadilhas': null,
  'Lamina de Fogo': tiered((n) => 3 + Math.floor(Math.max(0, n - 2) / 2),
    (d) => `${d}d6 de fogo por ataque`, (d, d0) => plusDice(d - d0, 'd6')),
  'Esfera Flamejante': scaling(2, (k) => `${2 + k}d6 de fogo`, (k) => plusDice(k, 'd6')),
  'Rajada de Vento': null,
  'Esquentar Metal': scaling(2, (k) => `${2 + k}d8 de fogo`, (k) => plusDice(k, 'd8')),
  'Imobilizar Pessoa': scaling(2, (k) => `Paralisa ${1 + k} ${plural(1 + k, 'humanoide', 'humanoides')}`, plusTargets),
  'Passo Nebuloso': null,
  'Localizar Animais ou Plantas': null,
  'Raio Lunar': scaling(2, (k) => `${2 + k}d10 radiante`, (k) => plusDice(k, 'd10')),
  'Passos sem Pegadas': null,
  'Crescimento de Espinhos': null,
  'Espirito de Cura (Healing Spirit)': scaling(2, (k) => `Cura ${1 + k}d6 por entrada no espírito`, (k) => plusDice(k, 'd6')),
  'Garra de Terra de Maximilian': null,
  'Prender ao Solo (Earthbind)': null,
  "Sopro de Dragao (Dragon's Breath)": scaling(2, (k) => `Sopro de ${3 + k}d6 elemental`, (k) => plusDice(k, 'd6')),
  'Vento Protetor (Warding Wind)': null,

  // ---- Level 3 ----
  'Aura de Vitalidade': null,
  'Marca Cegante': null,
  'Criar Comida e Agua': null,
  'Manto do Cruzado': null,
  'Luz do Dia': null,
  'Dissipar Magia': scaling(3, (k, n) => `Encerra sem teste magias de nível até ${n}`,
    (k) => `+${k} ${plural(k, 'nível', 'níveis')} sem teste`),
  'Arma Elemental': tiered((n) => (n >= 7 ? 3 : n >= 5 ? 2 : 1),
    (t) => `Arma +${t} e +${t}d4 de dano elemental`, (t, t0) => `+${t - t0} e +${t - t0}d4`),
  'Circulo Magico': scaling(3, (k) => `Dura ${1 + k} ${plural(1 + k, 'hora', 'horas')}`, (k) => `+${k} ${plural(k, 'hora', 'horas')}`),
  'Remover Maldicao': null,
  'Reviver': null,
  'Relampago Convocado (Call Lightning)': scaling(3, (k) => `Raio de ${3 + k}d10 elétrico`, (k) => plusDice(k, 'd10')),
  'Invocar Animais': summonEntry((n) => (n >= 9 ? 4 : n >= 7 ? 3 : n >= 5 ? 2 : 1), 'feras'),
  'Fingir Morte': null,
  'Fundir-se na Pedra': null,
  'Crescimento de Vegetacao': null,
  'Protecao contra Energia': null,
  'Tempestade de Granizo': null,
  'Falar com Plantas': null,
  'Respirar na Agua': null,
  'Andar sobre a Agua': null,
  'Muralha de Vento': null,
  'Terra em Erupcao (Erupting Earth)': scaling(3, (k) => `${3 + k}d12 de concussão`, (k) => plusDice(k, 'd12')),
  'Transferencia de Vida (Life Transference)': scaling(3, (k) => `Sofre ${4 + k}d8 necrótico; o alvo cura o dobro`, (k) => plusDice(k, 'd8')),
  'Onda de Mare (Tidal Wave)': null,

  // ---- Level 4 ----
  'Aura de Vida': null,
  'Aura de Pureza': null,
  'Banimento': scaling(4, (k) => `Bane ${1 + k} ${plural(1 + k, 'criatura', 'criaturas')}`, plusTargets),
  'Guarda contra a Morte': null,
  'Localizar Criatura': null,
  'Marca Vacilante': null,
  'Definhar': scaling(4, (k) => `${8 + k}d8 necrótico`, (k) => plusDice(k, 'd8')),
  'Confusao': scaling(4, (k) => `Esfera de ${meters(3 + 1.5 * k)}m de raio`, (k) => `+${meters(1.5 * k)}m de raio`),
  'Invocar Elementais Menores': summonEntry((n) => (n >= 8 ? 3 : n >= 6 ? 2 : 1), 'elementais'),
  'Invocar Seres da Floresta': summonEntry((n) => (n >= 8 ? 3 : n >= 6 ? 2 : 1), 'fadas'),
  'Controlar Agua': null,
  'Dominar Besta': tiered((n) => (n >= 7 ? '8 horas' : n === 6 ? '1 hora' : n === 5 ? '10 minutos' : '1 minuto'),
    (d) => `Concentração até ${d}`, (d) => `dura até ${d}`),
  'Liberdade de Movimento': null,
  'Inseto Gigante': null,
  'Cipo Agarrador': null,
  'Terreno Ilusorio': null,
  'Tempestade de Gelo': scaling(4, (k) => `${2 + k}d8 de concussão + 4d6 de frio`, (k) => plusDice(k, 'd8')),
  'Metamorfose': null,
  'Moldar Pedra': null,
  'Pele Petrea (Stoneskin)': null,
  'Muralha de Fogo': scaling(4, (k) => `${5 + k}d8 de fogo`, (k) => plusDice(k, 'd8')),
  'Encanto de Monstro (Charm Monster)': scaling(4, (k) => `Enfeitiça ${1 + k} ${plural(1 + k, 'criatura', 'criaturas')}`, plusTargets),
  'Guardiao da Natureza (Guardian of Nature)': null,
  'Esfera Aquosa (Watery Sphere)': null,
};

module.exports = { UPCAST };
