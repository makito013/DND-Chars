// Seed inicial com os dados REAIS extraidos dos 4 arquivos HTML de referencia.
// Rode com: node server/seed.js  (recria as tabelas e repopula do zero).
const { db, initSchema, transaction } = require('./db');
const { CATALOG } = require('./spell_catalog_data');
const { DEFAULT_SEEN_BEASTS } = require('./seen_beasts_data');

initSchema(); // cria as tabelas antes de preparar os statements abaixo

// ---------------------------------------------------------------------------
// Helpers de insercao
// ---------------------------------------------------------------------------
function resetDb() {
  const tables = ['seen_beasts', 'active_effects', 'levelup_guide', 'wild_shapes', 'lore', 'traits', 'resources',
    'items', 'spell_slots', 'spells', 'spell_catalog', 'skills', 'saves', 'abilities', 'characters'];
  db.exec('PRAGMA foreign_keys = OFF;');
  for (const t of tables) db.exec(`DELETE FROM ${t};`);
  db.exec(`DELETE FROM sqlite_sequence;`);
  db.exec('PRAGMA foreign_keys = ON;');
}

const insertChar = db.prepare(`INSERT INTO characters
  (name, nickname, race, klass, subclass, level, background, alignment, xp, prof_bonus,
   icon, color, size, ac, ac_source, initiative, speed, hp_max, hp_current, hp_temp,
   hit_die, hit_dice_total, hit_dice_used, con_mod, spell_ability, spell_dc, spell_attack,
   spells_prepared_max, passive_perception, passive_investigation,
   prof_armor, prof_weapons, prof_tools, prof_languages, cp, sp, ep, gp, pp, sort_order)
  VALUES
  (@name,@nickname,@race,@klass,@subclass,@level,@background,@alignment,@xp,@prof_bonus,
   @icon,@color,@size,@ac,@ac_source,@initiative,@speed,@hp_max,@hp_current,@hp_temp,
   @hit_die,@hit_dice_total,@hit_dice_used,@con_mod,@spell_ability,@spell_dc,@spell_attack,
   @spells_prepared_max,@passive_perception,@passive_investigation,
   @prof_armor,@prof_weapons,@prof_tools,@prof_languages,@cp,@sp,@ep,@gp,@pp,@sort_order)`);

const insAbility = db.prepare(`INSERT INTO abilities (character_id,code,score,modifier,sort_order) VALUES (?,?,?,?,?)`);
const insSave = db.prepare(`INSERT INTO saves (character_id,ability_code,proficient,value,sort_order) VALUES (?,?,?,?,?)`);
const insSkill = db.prepare(`INSERT INTO skills (character_id,name,ability_code,proficient,value,note,sort_order) VALUES (?,?,?,?,?,?,?)`);
const insSpell = db.prepare(`INSERT INTO spells
  (character_id,name,level,school,casting_time,range,components,duration,concentration,ritual,save_dc,description,known,prepared,always_prepared,sort_order)
  VALUES (@cid,@name,@level,@school,@casting_time,@range,@components,@duration,@concentration,@ritual,@save_dc,@description,@known,@prepared,@always_prepared,@sort_order)`);
const insSlot = db.prepare(`INSERT INTO spell_slots (character_id,level,total,used) VALUES (?,?,?,?)`);
const insItem = db.prepare(`INSERT INTO items (character_id,name,category,quantity,stats,description,sort_order) VALUES (?,?,?,?,?,?,?)`);
const insResource = db.prepare(`INSERT INTO resources (character_id,name,description,current,max,unit,recharge,sort_order) VALUES (?,?,?,?,?,?,?,?)`);
const insTrait = db.prepare(`INSERT INTO traits (character_id,category,name,description,sort_order) VALUES (?,?,?,?,?)`);
const insLore = db.prepare(`INSERT INTO lore (character_id,field,label,content,sort_order) VALUES (?,?,?,?,?)`);
const insWild = db.prepare(`INSERT INTO wild_shapes (character_id,name,hp,ac,speed,notes,sort_order) VALUES (?,?,?,?,?,?,?)`);
const insGuide = db.prepare(`INSERT INTO levelup_guide (klass,level,title,steps_json) VALUES (?,?,?,?)`);
const insCatalog = db.prepare(`INSERT INTO spell_catalog
  (klass,name,level,school,casting_time,range,components,duration,concentration,ritual,save_dc,description)
  VALUES (@klass,@name,@level,@school,@casting_time,@range,@components,@duration,@concentration,@ritual,@save_dc,@description)`);

// Catalogo oficial (Bloco 3): magias de Paladino e Druida ate nivel 4 de magia.
function seedSpellCatalog() {
  for (const s of CATALOG) {
    insCatalog.run({
      klass: s.klass,
      name: s.name,
      level: s.level ?? 0,
      school: s.school ?? null,
      casting_time: s.casting_time ?? null,
      range: s.range ?? null,
      components: s.components ?? null,
      duration: s.duration ?? null,
      concentration: s.concentration ? 1 : 0,
      ritual: s.ritual ? 1 : 0,
      save_dc: s.save_dc ?? null,
      description: s.description ?? null,
    });
  }
}

// pequenos helpers de default de magia
function spell(cid, s, i) {
  return insSpell.run({
    cid,
    name: s.name,
    level: s.level ?? 0,
    school: s.school ?? null,
    casting_time: s.casting_time ?? null,
    range: s.range ?? null,
    components: s.components ?? null,
    duration: s.duration ?? null,
    concentration: s.concentration ? 1 : 0,
    ritual: s.ritual ? 1 : 0,
    save_dc: s.save_dc ?? null,
    description: s.description ?? null,
    known: s.known === false ? 0 : 1,
    prepared: s.prepared ? 1 : 0,
    always_prepared: s.always_prepared ? 1 : 0,
    sort_order: i,
  });
}

// ===========================================================================
// PERSONAGEM 1 — BIORN DORFLEX (Paladino Leonin, Juramento da Vinganca, Nv3)
// ===========================================================================
function seedBiorn() {
  const cid = insertChar.run({
    name: 'Biorn Dorflex', nickname: 'Biorn',
    race: 'Leonin', klass: 'Paladino', subclass: 'Juramento da Vinganca', level: 3,
    background: 'Soldado', alignment: 'Neutro e Bom', xp: 900, prof_bonus: 2,
    icon: '🦁', color: '#b91c1c', size: 'Medio',
    ac: 16, ac_source: 'Cota de Malha', initiative: 0, speed: '10,5m',
    hp_max: 29, hp_current: 29, hp_temp: 0,               // PV maximo = 29 (decisao validada)
    hit_die: 'd10', hit_dice_total: 3, hit_dice_used: 0, con_mod: 2,
    spell_ability: 'Carisma', spell_dc: 12, spell_attack: 4, spells_prepared_max: 3,
    passive_perception: 11, passive_investigation: 9,
    prof_armor: 'Leves, Medias, Pesadas, Escudos',
    prof_weapons: 'Simples e Marciais',
    prof_tools: 'Xadrez Tridimensional',
    prof_languages: 'Comum, Leonin',
    cp: 0, sp: 0, ep: 0, gp: 0, pp: 0,                    // HTML mostra "-3 PO" (estouro de orcamento, nao moeda real)
    sort_order: 1,
  }).lastInsertRowid;

  // Atributos
  [['FOR', 16, 3], ['DES', 10, 0], ['CON', 14, 2], ['INT', 8, -1], ['SAB', 12, 1], ['CAR', 15, 2]]
    .forEach((a, i) => insAbility.run(cid, a[0], a[1], a[2], i));

  // Salvaguardas
  [['FOR', 0, 3], ['DES', 0, 0], ['CON', 0, 2], ['INT', 0, -1], ['SAB', 1, 3], ['CAR', 1, 4]]
    .forEach((s, i) => insSave.run(cid, s[0], s[1], s[2], i));

  // Pericias
  [
    ['Acrobacia', 'DES', 0, 0, null], ['Arcanismo', 'INT', 0, -1, null],
    ['Atletismo', 'FOR', 1, 5, null], ['Atuacao', 'CAR', 0, 2, null],
    ['Enganacao', 'CAR', 0, 2, null], ['Furtividade', 'DES', 0, 0, 'Desvantagem (armadura pesada)'],
    ['Historia', 'INT', 0, -1, null], ['Intimidacao', 'CAR', 1, 4, null],
    ['Intuicao', 'SAB', 0, 1, null], ['Investigacao', 'INT', 0, -1, null],
    ['Lidar com Animais', 'SAB', 0, 1, null], ['Medicina', 'SAB', 0, 1, null],
    ['Natureza', 'INT', 0, -1, null], ['Percepcao', 'SAB', 1, 3, null],
    ['Persuasao', 'CAR', 0, 2, null], ['Prestidigitacao', 'DES', 0, 0, null],
    ['Religiao', 'INT', 0, -1, null], ['Sobrevivencia', 'SAB', 1, 3, null],
  ].forEach((s, i) => insSkill.run(cid, s[0], s[1], s[2], s[3], s[4], i));

  // Espacos de magia (Paladino Nv3 = 3 de nivel 1)
  insSlot.run(cid, 1, 3, 0);

  // Magias
  const biornSpells = [
    // sempre preparadas (Juramento da Vinganca)
    { name: 'Perdicao', level: 1, school: 'Encantamento', casting_time: 'Acao', range: '9 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Carisma (Constituicao do alvo)',
      always_prepared: true, prepared: true,
      description: 'Ate 3 criaturas a escolha rolam 1d4 a menos em jogadas de ataque e testes de resistencia enquanto a magia durar.' },
    { name: 'Marca do Cacador', level: 1, school: 'Adivinhacao', casting_time: 'Acao Bonus', range: '27 metros',
      components: 'V, S', duration: 'Concentracao, ate 1 hora', concentration: true,
      always_prepared: true, prepared: true,
      description: 'Marca uma criatura. Voce causa +1d6 de dano em cada acerto de arma contra ela e tem vantagem para rastrea-la.' },
    // preparadas (do dia)
    { name: 'Duelo Compelido', level: 1, school: 'Encantamento', casting_time: 'Acao Bonus', range: '9 metros',
      components: 'V', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Carisma 12 (Sabedoria)', prepared: true,
      description: 'O alvo deve passar em teste de Sabedoria (CD 12) ou fica compelido a permanecer perto de voce; tem desvantagem em ataques contra outros e nao pode se afastar voluntariamente.' },
    { name: 'Curar Ferimentos', level: 1, school: 'Evocacao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S', duration: 'Instantanea', prepared: true,
      description: 'Uma criatura tocada recupera 1d8 + seu modificador de conjuracao (+2) de pontos de vida.' },
    { name: 'Comando', level: 1, school: 'Encantamento', casting_time: 'Acao', range: '18 metros',
      components: 'V', duration: '1 rodada', save_dc: 'Carisma 12 (Sabedoria)', prepared: true,
      description: 'Alvo em 18m deve passar em teste de Sabedoria (CD 12) ou obedece uma palavra de comando de 1 palavra (Aproxime, Fuja, Ajoelhe, Solte, Pare) no proximo turno.' },
    // conhecidas alternativas mencionadas no guia completo (nao preparadas)
    { name: 'Destruicao Colerica', level: 1, school: 'Evocacao', casting_time: 'Acao Bonus', range: 'Pessoal',
      components: 'V', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Carisma 12 (Sabedoria)', prepared: false,
      description: 'O proximo acerto com a arma causa +1d6 de dano psiquico; o alvo deve passar em Sabedoria ou fica Amedrontado de voce.' },
    { name: 'Protecao contra o Bem e o Mal', level: 1, school: 'Abjuracao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S, M', duration: 'Concentracao, ate 10 minutos', concentration: true, prepared: false,
      description: 'Mortos-vivos, fadas, corruptores e elementais tem desvantagem para atacar o alvo protegido e nao podem possui-lo nem amedronta-lo.' },
  ];
  // No modelo atual (lista + trocar) a tabela `spells` guarda so o que o
  // personagem tem de fato; "conhecidas nao preparadas" do modelo antigo
  // nao entram mais (truques e sempre-preparadas continuam sempre).
  biornSpells.filter((s) => s.level === 0 || s.prepared === true || s.always_prepared === true)
    .forEach((s, i) => spell(cid, s, i));

  // Itens
  [
    ['Espadao Sagrado', 'Arma (Duas Maos)', 1, '2d6+3 Cortante', 'Pesada, Duas Maos. Presente da Igreja de Lathander. Estilo Armas Grandes: relanca 1s e 2s no dano.'],
    ['Cota de Malha (Chain Mail)', 'Armadura Pesada', 1, 'CA 16', 'Armadura pesada: CA 16 fixa, não soma Destreza. Exige FOR 13; abaixo disso perde 3m de deslocamento. Desvantagem em testes de Furtividade. Vestir leva 10 minutos e tirar leva 5, então não dá para colocar às pressas numa emboscada durante o descanso.'],
    ['Simbolo Sagrado de Lathander', 'Foco Magico', 1, '—', 'Foco magico para conjurar magias paladinas.'],
    ['Roupas de Frio Severo', 'Equipamento', 1, '—', 'Evita Exaustao em regioes gelidas.'],
    ['Estacas de Madeira', 'Equipamento', 5, '—', 'Com malho: para imobilizar/finalizar vampiros.'],
    ['Kit de Curandeiro', 'Equipamento', 1, '10 usos', 'Estabiliza aliados caidos sem gastar magia.'],
    ['Racoes de Viagem', 'Consumivel', 4, '—', 'Comida seca para 4 dias.'],
  ].forEach((it, i) => insItem.run(cid, it[0], it[1], it[2], it[3], it[4], i));

  // Recursos de classe
  [
    ['Cura pelas Maos', 'Você tem uma reserva de energia curativa que se renova a cada descanso longo, com um total de PV igual ao seu nível de paladino x 5. Como uma ação, você pode tocar uma criatura e distribuir PV dessa reserva para restaurar seus pontos de vida, até o máximo restante na reserva. Alternativamente, pode gastar 5 PV da reserva para curar o alvo de uma doença ou neutralizar um veneno que o afeta (esses 5 PV não restauram vida, só removem a condição). Não funciona em mortos-vivos nem construtos.', 15, 15, 'PV', 'long'],
    ['Canalizar Divindade', 'Sua conexao divina permite canalizar energia para efeitos magicos. Voce tem 1 uso no nivel 3 (recupera em descanso curto ou longo). O Juramento da Vinganca oferece duas opcoes: Inimizade Jurada (acao bonus) — marca uma criatura que voce possa ver em 3m; por 1 minuto voce tem vantagem em todas as jogadas de ataque contra ela (termina se ela cair inconsciente ou morrer); e Abjurar Inimigo (acao) — escolhe uma criatura em 18m; ela faz um teste de resistencia de Sabedoria (mortos-vivos e corruptores tem desvantagem). Falhando, fica amedrontada e com deslocamento 0 por 1 minuto; passando, apenas fica com metade do deslocamento nesse periodo.', 2, 2, 'usos', 'both'],
    ['Rugido Assustador (Leonin)', 'Traço racial Leonin. Como uma ação bônus, você pode soltar um rugido especialmente ameaçador. Criaturas de sua escolha a até 3 metros de você que podem ouvi-lo devem ter sucesso em um teste de resistência de Sabedoria ou ficar com medo de você até o final de seu próximo turno. A CD do teste de resistência é igual a 8 + seu bônus de proficiência + seu modificador de Constituição. Depois de usar essa característica, você não pode usá-la novamente até terminar um descanso curto ou longo.', 1, 1, 'usos', 'both'],
    ['Sentido Divino', 'A presenca de um mal sobrenatural agride seus sentidos. Como uma acao, ate o fim do seu proximo turno, voce sente a localizacao (mas nao a identidade) de qualquer celestial, corruptor ou morto-vivo a ate 18m que nao esteja atras de cobertura total, e detecta se ha lugares ou objetos consagrados ou profanados por perto. Voce pode usar este traco um numero de vezes igual a 1 + seu modificador de Carisma (3 usos), recuperando todos apos um descanso longo.', 3, 3, 'usos', 'long'],
  ].forEach((r, i) => insResource.run(cid, r[0], r[1], r[2], r[3], r[4], r[5], i));

  // Tracos
  [
    ['race', 'Rugido Assustador', 'Como uma ação bônus, você pode soltar um rugido especialmente ameaçador. Criaturas de sua escolha a até 3 metros de você que podem ouvi-lo devem ter sucesso em um teste de resistência de Sabedoria ou ficar com medo de você até o final de seu próximo turno. A CD do teste de resistência é igual a 8 + seu bônus de proficiência + seu modificador de Constituição. Depois de usar essa característica, você não pode usá-la novamente até terminar um descanso curto ou longo.'],
    ['race', 'Garras Formidaveis', 'Armas naturais: 1d4 + mod. de FOR de dano Cortante. Ataque = mod. de FOR + bônus de proficiência.'],
    ['race', 'Visao no Escuro', '18 metros.'],
    ['race', 'Deslocamento Leonin', '10,5 metros por turno.'],
    ['class', 'Sentido Divino', 'Detecta presencas fortes de mortos-vivos, corruptores e celestiais proximos.'],
    ['class', 'Cura pelas Maos', 'Reserva de PV = nível de paladino x 5 (atualiza a cada level-up). Toque para curar ou gastar 5 PV para remover doença/veneno.'],
    ['class', 'Estilo de Luta: Armas Grandes', 'Ao rolar 1 ou 2 no dado de dano de arma de duas maos, relance e use o novo resultado.'],
    ['class', 'Destruicao Divina (Divine Smite)', 'Ao acertar corpo a corpo, gaste 1 espaco de magia: +2d8 Radiante (+3d8 contra mortos-vivos/corruptores).'],
    ['subclass', 'Inimizade Jurada (Canalizar Divindade)', 'AB: marca uma criatura em 3m. Por 1 minuto, vantagem em TODOS os ataques contra ela.'],
    ['subclass', 'Abjurar Inimigo (Canalizar Divindade)', 'Acao: alvo fica paralisado de medo, deslocamento 0. Mortos-vivos tem desvantagem para resistir.'],
    ['homebrew', 'A Bola de Pelo (Homebrew)', 'No inicio do combate role 1d20 (AB): <=8 comeca a engasgar. Acao: role 1d20, 12+ cuspir. Enquanto falhar, fica Incapacitado. (Regra de referencia; rolagem manual.)'],
  ].forEach((t, i) => insTrait.run(cid, t[0], t[1], t[2], i));

  // Lore
  [
    ['appearance', 'Aparencia', 'Altura: 2,20 m · Peso: 120 kg · Olhos: Azuis.\nLeonin de porte colossal, com juba grande e reluzente que emoldura um rosto de predador. Sua estatura e massa intimidam antes mesmo de ele falar.'],
    ['personality', 'Tracos de Personalidade', 'Sou orgulhoso e imponente — fui feito para intimidar. Mas por baixo da juba e da armadura, ainda sou um gato nervoso que engasga com bola de pelo no pior momento possivel.\nNao suporto figuras de autoridade arrogantes; meu primeiro instinto e humilha-las com uma peca ou engano.'],
    ['ideals', 'Ideais', 'Expurgo: Os mortos-vivos sao uma abominacao contra o ciclo natural. Lathander me escolheu para purgar essa escuridao. Os fins justificam os meios.\nJustica Implacavel: Nao existe piedade para quem traz trevas.'],
    ['bonds', 'Vinculos', 'A Tribo exilou-o por ouvir a voz de um deus; parte dele ainda quer provar que estavam errados.\nLathander e a Igreja de Elturel deram proposito. O Espadao e um presente divino.\nO Espadao Sagrado e seu juramento em forma de aco.'],
    ['flaws', 'Fraquezas', 'Enganador compulsivo com os arrogantes, mesmo quando e perigoso.\nNervosismo felino: engasga com bola de pelo no inicio de cada batalha.\nSenso moral rigido e inflexivel, baseado no proprio codigo.'],
    ['history', 'Historia', 'Cresceu em uma tribo de guerreiros Leoninos que rejeitam a adoracao a deuses. Desde filhote, Lathander sussurrava em sua mente, escolhendo-o para expurgar a abominacao dos Mortos-Vivos. Ao aceitar o chamado, foi exilado e viajou ate Elturel, a Cidade Sagrada, onde a Igreja ja o aguardava por visoes profeticas. La foi treinado, canalizou sua raiva em proposito divino e recebeu o Espadao Sagrado da ordem.'],
    ['allies', 'Aliados e Organizacoes', 'Igreja de Lathander (Elturel): a ordem que o treinou e guarda visoes sobre seu destino.\nA Tribo Leonina: exilou-o, mas ainda e seu povo — vinculos indiretos e nao resolvidos.'],
    ['notes', 'Anotacoes de Sessao', ''],
  ].forEach((l, i) => insLore.run(cid, l[0], l[1], l[2], i));

  return cid;
}

// ===========================================================================
// PERSONAGEM 2 — MATO VERDE / KAEL (Druida Humano Variante, Circulo da Lua, Nv3)
// ===========================================================================
function seedKael() {
  const cid = insertChar.run({
    name: 'Mato Verde', nickname: 'Matinho / Kael',
    race: 'Humano Variante', klass: 'Druida', subclass: 'Circulo da Lua', level: 3,
    background: 'Guardiao do Pantano', alignment: 'Neutro', xp: 900, prof_bonus: 2,
    icon: '🌿', color: '#15803d', size: 'Medio',
    ac: 14, ac_source: 'Couro + Des', initiative: 3, speed: '9m',
    hp_max: 24, hp_current: 24, hp_temp: 0,
    hit_die: 'd8', hit_dice_total: 3, hit_dice_used: 0, con_mod: 2,
    spell_ability: 'Sabedoria', spell_dc: 13, spell_attack: 5, spells_prepared_max: 6,
    passive_perception: 15, passive_investigation: 10,
    prof_armor: 'Leves, Medias (nao-metalicas), Escudos',
    prof_weapons: 'Simples, Cimitarras, Foices, Bordoes',
    prof_tools: 'Kit de Herbalismo',
    prof_languages: 'Comum, Druidico (secreto), Silvestre',
    cp: 0, sp: 0, ep: 0, gp: 0, pp: 0,
    sort_order: 2,
  }).lastInsertRowid;

  [['FOR', 8, -1], ['DES', 16, 3], ['CON', 14, 2], ['INT', 10, 0], ['SAB', 16, 3], ['CAR', 10, 0]]
    .forEach((a, i) => insAbility.run(cid, a[0], a[1], a[2], i));

  [['FOR', 0, -1], ['DES', 0, 2], ['CON', 0, 2], ['INT', 1, 2], ['SAB', 1, 5], ['CAR', 0, 0]]
    .forEach((s, i) => insSave.run(cid, s[0], s[1], s[2], i));

  [
    ['Acrobacia', 'DES', 0, 3, null], ['Arcanismo', 'INT', 0, 0, null],
    ['Atletismo', 'FOR', 0, -1, null], ['Atuacao', 'CAR', 0, 0, null],
    ['Enganacao', 'CAR', 0, 0, null], ['Furtividade', 'DES', 0, 3, null],
    ['Historia', 'INT', 0, 0, null], ['Intimidacao', 'CAR', 0, 0, null],
    ['Intuicao', 'SAB', 0, 3, null], ['Investigacao', 'INT', 0, 0, null],
    ['Lidar com Animais', 'SAB', 1, 5, null], ['Medicina', 'SAB', 1, 5, null],
    ['Natureza', 'INT', 1, 2, null], ['Percepcao', 'SAB', 1, 5, null],
    ['Persuasao', 'CAR', 0, 0, null], ['Prestidigitacao', 'DES', 0, 3, null],
    ['Religiao', 'INT', 0, 0, null], ['Sobrevivencia', 'SAB', 1, 5, null],
  ].forEach((s, i) => insSkill.run(cid, s[0], s[1], s[2], s[3], s[4], i));

  // Espacos de magia (Druida Nv3: 4 de nivel 1, 2 de nivel 2)
  insSlot.run(cid, 1, 4, 0);
  insSlot.run(cid, 2, 2, 0);

  const kaelSpells = [
    // Truques
    { name: 'Produzir Chamas', level: 0, school: 'Conjuracao', casting_time: 'Acao', range: '18 metros',
      components: 'V, S', duration: '10 minutos', save_dc: 'Ataque +5',
      description: 'Uma chama surge na mao, ilumina a area e pode ser arremessada: ataque a distancia +5, 1d8 de dano de Fogo. Escala com o nivel.' },
    { name: 'Consertar', level: 0, school: 'Transmutacao', casting_time: '1 minuto', range: 'Toque',
      components: 'V, S', duration: 'Instantanea',
      description: 'Repara uma quebra ou rasgo em um objeto (elo de corrente, chave, flecha, roupa). Vital para manter equipamento improvisado.' },
    // Nivel 1 preparadas
    { name: 'Enfeiticar Pessoa', level: 1, school: 'Encantamento', casting_time: 'Acao', range: '9 metros',
      components: 'V, S', duration: '1 hora', concentration: false, save_dc: 'Sabedoria 13', prepared: true,
      description: 'Um humanoide em 9m deve passar em teste de Sabedoria (CD 13) ou fica enfeiticado, tratando voce como conhecido amigavel por 1 hora.' },
    { name: 'Palavra Curativa', level: 1, school: 'Evocacao', casting_time: 'Acao Bonus', range: '18 metros',
      components: 'V', duration: 'Instantanea', prepared: true,
      description: 'Uma criatura a distancia recupera 1d4 + modificador de conjuracao (+3) de pontos de vida. Otimo para reerguer aliados caidos.' },
    { name: 'Onda Trovejante', level: 1, school: 'Evocacao', casting_time: 'Acao', range: 'Pessoal (cubo 4,5m)',
      components: 'V, S', duration: 'Instantanea', save_dc: 'Constituicao 13', prepared: true,
      description: 'Uma onda de forco trovejante: cada criatura no cubo de 4,5m faz teste de Constituicao (CD 13). Falha: 2d8 de dano Sonoro e empurrada 3m; sucesso: metade e nao e empurrada.' },
    { name: 'Constricao', level: 1, school: 'Transmutacao', casting_time: 'Acao', range: '18 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Forca 13', prepared: true,
      description: 'Ervas e cipos brotam em area de 6m; a area vira terreno dificil e criaturas devem passar em Forca (CD 13) ou ficam agarradas/imoveis.' },
    { name: 'Salto', level: 1, school: 'Transmutacao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S, M', duration: '1 minuto', prepared: true,
      description: 'A distancia de salto da criatura tocada triplica por 1 minuto.' },
    // Nivel 1 conhecidas nao preparadas
    { name: 'Curar Ferimentos', level: 1, school: 'Evocacao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S', duration: 'Instantanea', prepared: false,
      description: 'Uma criatura tocada recupera 1d8 + modificador de conjuracao (+3) de pontos de vida.' },
    { name: 'Fogo das Fadas', level: 1, school: 'Evocacao', casting_time: 'Acao', range: '18 metros',
      components: 'V', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Destreza 13', prepared: false,
      description: 'Objetos e criaturas em cubo 6m ficam delineados por luz; ataques contra eles tem vantagem e invisiveis sao revelados.' },
    { name: 'Bom Fruto', level: 1, school: 'Conjuracao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S', duration: 'Instantanea', prepared: false,
      description: 'Cria 10 bagas magicas; cada uma cura 1 PV e alimenta uma criatura por 1 dia. Duram 24 horas.' },
    { name: 'Absorver Elementos', level: 1, school: 'Abjuracao', casting_time: 'Reacao', range: 'Pessoal',
      components: 'S', duration: '1 rodada', prepared: false,
      description: 'Reacao ao sofrer dano de acido, frio, fogo, raio ou trovao: resistencia a esse dano; no proximo ataque corpo a corpo, +1d6 do mesmo tipo.' },
    { name: 'Falar com Animais', level: 1, school: 'Adivinhacao', casting_time: 'Acao', range: 'Pessoal',
      components: 'V, S', duration: '10 minutos', ritual: true, prepared: false,
      description: 'Voce consegue compreender e se comunicar verbalmente com bestas por 10 minutos.' },
    { name: 'Nevoa Obscurecente', level: 1, school: 'Conjuracao', casting_time: 'Acao', range: '36 metros',
      components: 'V, S', duration: 'Concentracao, ate 1 hora', concentration: true, prepared: false,
      description: 'Cria uma esfera de neblina densa (6m de raio) que bloqueia totalmente a visao. Area fica fortemente obscurecida.' },
    { name: 'Passos Longos', level: 1, school: 'Transmutacao', casting_time: 'Acao Bonus', range: 'Pessoal',
      components: 'V, S', duration: '1 hora', prepared: false,
      description: 'Seu deslocamento aumenta em 3m por 1 hora.' },
    // Fey Touched (encantamento)
    { name: 'Passo Nebuloso', level: 2, school: 'Conjuracao', casting_time: 'Acao Bonus', range: 'Pessoal',
      components: 'V', duration: 'Instantanea', prepared: true, always_prepared: true,
      description: 'Teleporte instantaneo ate 9m para um ponto visivel. Concedido pelo talento Fey Touched: 1x/dia gratis (recupera em descanso longo); usos extras gastam 1 espaco de nivel 2.' },
    // Nivel 2 preparada
    { name: 'Crescimento de Espinhos', level: 2, school: 'Transmutacao', casting_time: 'Acao', range: '45 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 10 minutos', concentration: true, prepared: true,
      description: 'Area de 6m de raio vira espinhos: terreno dificil e 2d4 de dano Perfurante para cada 1,5m percorrido. Velocidade reduzida a metade.' },
    // Nivel 2 conhecidas nao preparadas
    { name: 'Raio Lunar', level: 2, school: 'Evocacao', casting_time: 'Acao', range: '36 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Constituicao 13', prepared: false,
      description: 'Coluna de luz prateada (1,5m): 2d10 de dano Radiante (metade se passar em Constituicao). Move a coluna 18m/turno como acao. Dano dobrado contra metamorfos.' },
    { name: 'Esfera Flamejante', level: 2, school: 'Conjuracao', casting_time: 'Acao', range: '18 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Destreza 13', prepared: false,
      description: 'Uma esfera de fogo de 1,5m que voce move 9m/turno; causa 2d6 de dano de Fogo (metade se passar em Destreza) a quem encostar ou terminar perto.' },
    { name: 'Esquentar Metal', level: 2, school: 'Transmutacao', casting_time: 'Acao', range: '18 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Constituicao 13', prepared: false,
      description: 'Um objeto metalico fica em brasa: 2d8 de dano de Fogo imediato e a cada turno como acao bonus; quem segura pode largar ou ter desvantagem em ataques.' },
    { name: 'Imobilizar Pessoa', level: 2, school: 'Encantamento', casting_time: 'Acao', range: '18 metros',
      components: 'V, S, M', duration: 'Concentracao, ate 1 minuto', concentration: true, save_dc: 'Sabedoria 13', prepared: false,
      description: 'Um humanoide deve passar em Sabedoria (CD 13) ou fica Paralisado. Ataques corpo a corpo a 1,5m sao criticos automaticos.' },
    { name: 'Passos sem Pegadas', level: 2, school: 'Abjuracao', casting_time: 'Acao', range: 'Pessoal (raio 9m)',
      components: 'V, S, M', duration: 'Concentracao, ate 1 hora', concentration: true, prepared: false,
      description: 'Voce e aliados proximos ganham +10 em Furtividade e nao deixam rastros por 1 hora.' },
    { name: 'Pele de Arvore', level: 2, school: 'Transmutacao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S, M', duration: 'Concentracao, ate 1 hora', concentration: true, prepared: false,
      description: 'A pele da criatura tocada endurece: a CA passa a ser no minimo 16 por 1 hora.' },
    { name: 'Visao no Escuro', level: 2, school: 'Transmutacao', casting_time: 'Acao', range: 'Toque',
      components: 'V, S, M', duration: '8 horas', prepared: false,
      description: 'A criatura tocada ganha visao no escuro de 18m por 8 horas.' },
  ];
  // No modelo atual (lista + trocar) a tabela `spells` guarda so o que o
  // personagem tem de fato; "conhecidas nao preparadas" do modelo antigo
  // nao entram mais (truques e sempre-preparadas continuam sempre).
  kaelSpells.filter((s) => s.level === 0 || s.prepared === true || s.always_prepared === true)
    .forEach((s, i) => spell(cid, s, i));

  [
    ['Armadura de Couro', 'Armadura Leve', 1, 'CA 11 + Des', 'Ajustada a uma crianca. Total mobilidade.'],
    ['Besta Leve', 'Arma a Distancia', 1, '1d8+3 Perfurante', 'Alcance 24m/96m. Municao: 20 estacas de madeira esculpidas a mao.'],
    ['Bordao (Cajado)', 'Arma Simples / Foco', 1, '1d6 (1d8) Concussao', 'Versatil. Raiz de mangue negra; serve de Foco Druidico.'],
    ['Armadilha de Caca', 'Equipamento', 1, '1d4 dano', 'Inimigo preso nao anda ate passar em Forca (CD 13).'],
    ['Kit de Curandeiro', 'Equipamento', 1, '10 usos', 'Estabiliza aliados caidos sem gastar magia.'],
    ['Racoes de Viagem', 'Consumivel', 4, '—', 'Comida seca para 4 dias.'],
    ['Saco de Dormir', 'Equipamento', 1, '—', 'Para descansar em campo.'],
  ].forEach((it, i) => insItem.run(cid, it[0], it[1], it[2], it[3], it[4], i));

  // Recursos (Forma Selvagem recarrega em curto E longo — decisao 6)
  [
    ['Forma Selvagem', 'Como uma acao bonus, voce pode assumir magicamente a forma de uma besta que ja tenha visto. Voce tem 2 usos, recuperados em um descanso curto ou longo. No Circulo da Lua o ND maximo e 1 ate o nivel 5; a partir do nivel 6 passa a ser nivel de druida / 3 (arredondado para baixo). Formas com deslocamento de natacao estao liberadas desde o nivel 4; formas com voo, so a partir do nivel 8. Voce mantem seu alinhamento, personalidade, INT/SAB/CAR e a capacidade de falar apenas se a forma permitir. Ganha os PV e Dados de Vida da besta; ao chegar a 0 PV na forma, volta a sua forma normal com os PV que tinha antes de se transformar (o dano excedente transborda). Pode permanecer transformado por horas iguais a metade do seu nivel de druida.', 2, 2, 'usos', 'both'],
    ['Passo Nebuloso (Fey Touched)', 'Concedido pelo talento Toque Feerico (Fey Touched). Voce pode conjurar Passo Nebuloso uma vez de graca, sem gastar espaco de magia, recuperando esse uso apos um descanso longo. Passo Nebuloso: como acao bonus, voce se envolve em uma nevoa prateada e se teleporta ate 9m para um espaco desocupado que possa ver. Alem deste uso gratuito, voce ainda pode conjura-la normalmente gastando um espaco de magia de nivel 2 ou superior.', 1, 1, 'usos', 'long'],
  ].forEach((r, i) => insResource.run(cid, r[0], r[1], r[2], r[3], r[4], r[5], i));

  [
    ['race', 'Talento Feerico (Fey Touched)', '+1 SAB (ja incluido). Aprende Passo Nebuloso 1x/dia gratis + 1 magia de Encantamento/Adivinhacao.'],
    ['race', 'Pericia Extra', 'Proficiencia adicional em Sobrevivencia.'],
    ['class', 'Forma Selvagem (Circulo da Lua)', 'Vira fera como ação bônus, 2x por descanso curto ou longo. ND máximo: 1 até o nível 5 e nível de druida / 3 a partir do 6. Formas que nadam desde o nível 4, que voam só a partir do 8. Usa os PV da fera; ao chegar a 0 volta à forma normal e o dano que sobrar passa para você.'],
    ['class', 'Companheiro Selvagem (Tasha)', 'Gasta 1 uso de Forma Selvagem para invocar um Familiar magico por horas.'],
    ['class', 'Conjuracao Druidica', 'Conhece toda a lista de druida; prepara mod. de Sabedoria + nível de druida magias por dia (mínimo 1), trocando a cada descanso longo. Atributo: Sabedoria. Foco: Bordão.'],
    ['class', 'Lingua Druidica', 'Idioma secreto conhecido apenas por druidas.'],
    ['subclass', 'Forma Selvagem de Combate (Círculo da Lua)', 'Você assume a Forma Selvagem como ação bônus, em vez de ação. Enquanto estiver transformado, pode usar uma ação bônus para gastar um espaço de magia e recuperar 1d8 PV por nível do espaço gasto (espaço de 1º nível = 1d8, de 2º = 2d8, e assim por diante).\n\nExemplo de uso: em forma de urso e com pouca vida, você gasta um espaço de 2º nível como ação bônus, cura 2d8 e ainda ataca com a ação normal no mesmo turno.'],
  ].forEach((t, i) => insTrait.run(cid, t[0], t[1], t[2], i));

  // Formas selvagens de referencia (ND <= 1)
  [
    ['Urso Pardo', '34', '11', '12m', 'Garras 2d6+5 · Mordida 2d6+5 · 2 ataques/turno · FOR +5'],
    ['Lobo Atroz', '37', '14', '15m', 'Mordida 2d6+3 + Derruba (FOR CD13) · Vantagem em grupo'],
    ['Aranha Gigante', '26', '14', '9m', 'Veneno (CON CD11) · Teia imobiliza · Anda em paredes'],
  ].forEach((w, i) => insWild.run(cid, w[0], w[1], w[2], w[3], w[4], i));

  [
    ['appearance', 'Aparencia', 'Altura: 1,38 m · Peso: 32 kg · Idade: 10 anos.\nPequeno e esguio, pele clara manchada de lama seca. Os cabelos tem raizes e galhos reais entrelacados aos fios, de coloracao verde-clara. Veste trapos de capa nobre e partes de armaduras de aventureiros caidos, cinto de canhamo com dentes de crocodilo. Empunha um cajado de raiz de mangue negra que pulsa com a seiva da floresta.'],
    ['personality', 'Tracos de Personalidade', 'Age de forma brutal para o "bem maior", aceitando que um mal menor as vezes e necessario.\nFala de vida e morte com a naturalidade de uma crianca, o que frequentemente assusta adultos.'],
    ['ideals', 'Ideais', 'Equilibrio Natural: os ciclos da floresta precisam ser protegidos acima dos individuos.\nBem Maior: o mal menor as vezes e necessario para evitar o mal maior.'],
    ['bonds', 'Vinculos', 'O Pantano Solar foi seu lar e treinamento.\nConfia mais em animais do que em humanos.'],
    ['flaws', 'Fraquezas', 'Fala de morte com naturalidade, alienando aliados.\nCom 10 anos, age por impulso infantil em crises.\nDificuldade em se conectar com adultos.'],
    ['history', 'Historia', 'Na campanha anterior, herois coletaram a Seiva Solar de Mirradel. Eloy pediu a seiva prometendo impedir uma velha de acabar com o mundo, mas seu plano era trazer uma deusa para "purgar a maldade", mesmo que inocentes morressem. Os herois o impediram e Eloy sumiu. Kael foi encontrado jovem e treinado no Pantano Solar para ser o proximo Guardiao. Com o sumico de Eloy e a destruicao do equilibrio do lugar, ficou sem rumo. Agora perambula entre adultos buscando um novo proposito.'],
    ['allies', 'Aliados e Organizacoes', 'Druida Torin: guardiao da Floresta de Vesperia; referencia e possivel mentor.\nFauna do Pantano Solar: Kael conhece e interage com os animais daquela regiao de forma unica.'],
    ['notes', 'Anotacoes de Sessao', ''],
  ].forEach((l, i) => insLore.run(cid, l[0], l[1], l[2], i));

  return cid;
}

// ===========================================================================
// GUIA DE LEVEL-UP (data-driven, por classe + nivel alvo)
// Tipos de passo suportados pelo frontend:
//   info      -> {title, body, trait?}              (texto explicativo; `trait` opcional =
//               {category, name, description} vira entrada em Tracos & Caracteristicas)
//   hp        -> {title, body, average, dice}       (input de novo PV maximo)
//   choice    -> {title, body, options:[...]}       (radio de opcoes; guardado como nota)
//   spells    -> {title, body, spells:[{...}]}      (checkbox para adicionar magias conhecidas)
//               ou {title, body, suggested:[names]} (sem lista fixa; escolha livre no catalogo -
//                Fase 2 do frontend consome `suggested` para destacar sugestoes no modal)
//   slots     -> {title, body, slots:[{level,total}]} (aplica novos totais de espaco)
//   resource  -> {title, body, resourceName, max}   (ajusta max de um recurso existente)
//   checklist -> {title, items:[...]}               (lembrete)
// O passo do tipo hp/slots/spells/resource tem efeito no POST /levelup, assim como o campo `trait`
// de qualquer passo; o resto e informativo. O POST tambem recalcula sozinho o que soma o bonus de
// proficiencia (salvaguardas/pericias proficientes, CD/ataque de magia, passivos).
// ===========================================================================
function seedLevelupGuides() {
  const guides = [
    // ---------------- PALADINO ----------------
    ['Paladino', 4, 'Nivel 4 — Aumento de Atributo', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d10 + 2 (CON) e some ao PV maximo. Media fixa: +8 PV.', average: 8, dice: '1d10+2' },
      { type: 'choice', title: 'Aumento de Atributo (ASI) ou Talento', body: 'Escolha uma opcao. Recomendado: +1 CAR (15->16) e +1 FOR (16->17) para destravar o mod +3 de Carisma.', options: [
        '+2 em um atributo', '+1 em dois atributos (rec.: CAR e FOR)', 'Talento: Fey Touched (+1 CAR + Misty Step)', 'Talento: Great Weapon Master (+10 dano)', 'Talento: outro (anotar)'] },
      { type: 'info', title: 'Magias Preparadas', body: 'Se o mod de CAR subiu para +3, agora prepara CAR(+3) + metade do nivel (2) = 5 magias/dia. Espacos continuam 3 de Nivel 1.' },
      { type: 'spells', title: 'Novas Magias do Juramento', body: 'Seu Juramento da Vinganca abre novas opcoes de magia neste nivel. Escolha as que fizerem mais sentido para a sua mesa:', suggested: ['Bencao', 'Escudo da Fe', 'Favor Divino'] },
      { type: 'resource', title: 'Cura pelas Maos', body: 'Atualiza a reserva para 20 PV (Nivel x 5).', resourceName: 'Cura pelas Maos', max: 20 },
      { type: 'checklist', title: 'Checklist', items: ['Rolei/somei o PV', 'Escolhi ASI ou Talento', 'Atualizei modificadores/pericias/salvaguardas afetados', 'Atualizei magias preparadas', 'Escolhi nova magia do Juramento (Bencao / Escudo da Fe / Favor Divino)', 'Cura pelas Maos = 20'] },
    ]],
    ['Paladino', 5, 'Nivel 5 — Ataque Extra (Power Spike!)', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d10 + 2 (media +8).', average: 8, dice: '1d10+2' },
      { type: 'info', title: 'Bonus de Proficiencia sobe (+2 -> +3)', body: 'Seu bonus de proficiencia subiu de +2 para +3. Ele entra em TUDO em que voce e proficiente: ataques corpo a corpo, ataques a distancia, ataque com magia, salvaguardas proficientes e pericias proficientes. A CD das suas magias usa a mesma conta: 8 + bonus de proficiencia + mod. de Carisma.\n\nExemplo: um ataque de espada que antes somava +2 de proficiencia agora soma +3, e o mesmo vale para cada pericia marcada como proficiente na ficha. Refaca essas contas linha por linha antes de seguir para o proximo passo.' },
      { type: 'info', title: 'Ataque Extra', body: 'Quando voce usa a acao Atacar no seu turno, agora faz DOIS ataques em vez de um. Isso vale so para a acao Atacar: nao multiplica ataques de oportunidade nem ataques bonus vindos de outras fontes. Destruicao Divina pode ser aplicada em qualquer acerto com arma que cause dano, e cada uso gasta 1 espaco de magia — o limite real e quantos espacos voce ainda tem, nao quantos ataques fez.\n\nExemplo: voce ataca duas vezes e acerta as duas. Pode gastar 1 espaco para aplicar Destruicao Divina no primeiro acerto e mais 1 no segundo, mas ai ja foram dois dos seus espacos do dia.', trait: { category: 'class', name: 'Ataque Extra', description: 'Quando você usa a ação Atacar no seu turno, faz dois ataques em vez de um. Vale só para a ação Atacar: ataque de oportunidade e ataque bônus (como o do Great Weapon Master) continuam sendo um cada. Destruição Divina pode ser aplicada em cada acerto, gastando 1 espaço de magia por uso.\n\nExemplo de uso: você ataca duas vezes com o espadão. Pode decidir o -5/+10 do Great Weapon Master ataque a ataque, e se o primeiro golpe derrubar o inimigo, o segundo pode ir em outro alvo ao alcance.' } },
      { type: 'slots', title: 'Novos Espacos de Magia', body: 'Desbloqueia magias de 2o nivel.', slots: [{ level: 1, total: 4 }, { level: 2, total: 2 }] },
      { type: 'spells', title: 'Novas Magias do Juramento (automaticas)', body: 'Estas magias sao sempre preparadas: elas nao ocupam vaga no seu limite diario de magias preparadas. Diferente das magias normais, que voce escolhe e troca a cada descanso longo, estas ficam fixas na ficha por causa do Juramento da Vinganca. Para lancar basta ter um espaco de magia livre do nivel delas ou maior.\n\nExemplo: o alvo principal e um humanoide — voce gasta um espaco de 2o nivel em Imobilizar Pessoa sem ter usado nenhuma escolha de magia preparada nela, e guarda Passo Nebuloso para escapar de um cerco com a acao bonus.', spells: [
        { name: 'Imobilizar Pessoa', level: 2, school: 'Encantamento', concentration: true, always_prepared: true, prepared: true, description: 'Paralisa um humanoide (Sabedoria CD). Ataques corpo a corpo a 1,5m sao criticos automaticos.' },
        { name: 'Passo Nebuloso', level: 2, school: 'Conjuracao', always_prepared: true, prepared: true, description: 'AB: teleporte 9m para ponto visivel.' } ] },
      { type: 'resource', title: 'Cura pelas Maos', body: 'A reserva de Cura pelas Maos vale sempre nivel de paladino x 5 pontos de vida, e ela so recarrega em um descanso longo. Voce gasta pontos dessa reserva tocando um alvo, na quantidade que quiser, ate zerar.\n\nExemplo: refaca a conta com o seu nivel novo e anote o total. Se voce curar 12 pontos numa luta, o que sobrar continua disponivel ate o proximo descanso longo.', resourceName: 'Cura pelas Maos', max: 25 },
      { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Proficiencia +3 aplicada em tudo', 'Anotei Ataque Extra', 'Espacos: 4 de Nv1 e 2 de Nv2', 'Adicionei Imobilizar Pessoa e Passo Nebuloso', 'Cura pelas Maos = 25'] },
    ]],
    ['Paladino', 6, 'Nivel 6 — Aura de Protecao', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d10 + 2 (media +8).', average: 8, dice: '1d10+2' },
      { type: 'info', title: 'Aura de Protecao', body: 'Voce e aliados a 3m ganham bonus igual ao seu mod de CAR em TODAS as salvaguardas (aura passiva, sempre ativa).', trait: { category: 'class', name: 'Aura de Proteção', description: 'Enquanto você estiver consciente, você e criaturas amigáveis a até 3 metros de você somam o seu modificador de Carisma (mínimo +1) em todos os testes de resistência. A aura é passiva e sempre ativa: não gasta ação nem recurso.\n\nExemplo de uso: o aliado ao seu lado precisa passar num teste de Sabedoria contra medo e soma o seu mod. de Carisma ao resultado. Ficar perto do grupo em lutas contra conjuradores faz muita diferença.' } },
      { type: 'resource', title: 'Cura pelas Maos', body: 'Atualiza para 30 PV.', resourceName: 'Cura pelas Maos', max: 30 },
      { type: 'info', title: 'Magias Preparadas', body: 'Com CAR +3: prepara ate 6 magias/dia. Espacos sem mudanca (4 de Nv1, 2 de Nv2).' },
      { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Anotei Aura de Protecao', 'Magias preparadas = 6', 'Cura pelas Maos = 30'] },
    ]],
    ['Paladino', 7, 'Nivel 7 — Perseguidor Implacavel', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d10 + 2 (media +8).', average: 8, dice: '1d10+2' },
      { type: 'slots', title: 'Espacos de Magia', body: 'Ganha mais um espaco de 2o nivel.', slots: [{ level: 1, total: 4 }, { level: 2, total: 3 }] },
      { type: 'info', title: 'Perseguidor Implacavel', body: 'Ao acertar um ataque de oportunidade, move ate metade do deslocamento sem provocar ataques de oportunidade.', trait: { category: 'subclass', name: 'Perseguidor Implacável', description: 'Quando você acerta uma criatura com um ataque de oportunidade, pode se mover até metade do seu deslocamento logo após o ataque, como parte da mesma reação. Esse movimento não provoca ataques de oportunidade.\n\nExemplo de uso: o inimigo tenta fugir de você; você acerta o ataque de oportunidade e anda atrás dele na hora, ficando colado para atacar de novo no seu turno.' } },
      { type: 'resource', title: 'Cura pelas Maos', body: 'Atualiza para 35 PV.', resourceName: 'Cura pelas Maos', max: 35 },
      { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Anotei Perseguidor Implacavel', 'Espacos Nv2 = 3', 'Cura pelas Maos = 35'] },
    ]],
    ['Paladino', 8, 'Nivel 8 — Segundo Aumento de Atributo', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d10 + 2 (media +8).', average: 8, dice: '1d10+2' },
      { type: 'choice', title: 'ASI ou Talento', body: 'Segundo ASI. Sugestoes: +2 FOR, Great Weapon Master ou Sentinel.', options: ['+2 em um atributo', '+1 em dois atributos', 'Talento: Great Weapon Master', 'Talento: Sentinel', 'Talento: outro (anotar)'] },
      { type: 'resource', title: 'Cura pelas Maos', body: 'Atualiza para 40 PV.', resourceName: 'Cura pelas Maos', max: 40 },
      { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Escolhi ASI ou Talento', 'Atualizei derivados', 'Cura pelas Maos = 40'] },
    ]],

    // ---------------- DRUIDA ----------------
    ['Druida', 4, 'Nivel 4 — Atributo + Truque + Mais Magias', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d8 + 2 (CON). Media fixa: +7 PV.', average: 7, dice: '1d8+2' },
      { type: 'spells', title: 'Truque Extra', body: 'Druidas ganham 1 truque adicional. Sugestoes:', spells: [
        { name: 'Orientacao', level: 0, school: 'Adivinhacao', description: '+1d4 em um teste de atributo. Concentracao, 1 min.' },
        { name: 'Resistencia', level: 0, school: 'Abjuracao', description: '+1d4 em um teste de resistencia. Concentracao, 1 min.' } ] },
      { type: 'spells', title: 'Nova Magia Preparada', body: 'Sua capacidade de magias preparadas subiu para 8. Escolha uma magia nova de nivel 1 ou 2 da lista de druida:', suggested: ['Raio Lunar', 'Restauracao Menor', 'Esfera Flamejante'] },
      { type: 'choice', title: 'ASI ou Talento', body: 'Recomendado: +2 SAB (16->18) sobe CD para 14, ataque +6 e prepara 8 magias/dia.', options: ['+2 Sabedoria (recomendado)', 'Talento: War Caster', 'Talento: Resiliente (CON)', 'Outro (anotar)'] },
      { type: 'info', title: 'Magias Preparadas', body: 'Se SAB subiu para +4: prepara SAB(4) + nivel (4) = 8 magias/dia. Espacos: 4 de Nv1, 3 de Nv2.' },
      { type: 'slots', title: 'Espacos de Magia', body: 'Ganha um espaco de 2o nivel.', slots: [{ level: 1, total: 4 }, { level: 2, total: 3 }] },
      { type: 'checklist', title: 'Checklist', items: ['Rolei/somei PV', 'Escolhi truque extra', 'Escolhi nova magia preparada', 'Escolhi ASI ou Talento', 'Atualizei magias preparadas'] },
    ]],
    ['Druida', 5, 'Nivel 5 — Magias de Nivel 3 (Grande Salto!)', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d8 + 2 (media +7).', average: 7, dice: '1d8+2' },
      { type: 'info', title: 'Bonus de Proficiencia +3', body: 'Seu bonus de proficiencia subiu de +2 para +3 e entra em TUDO em que voce e proficiente: ataques, salvaguardas proficientes e pericias proficientes. A CD das suas magias usa a conta 8 + bonus de proficiencia + mod. de Sabedoria, e o bonus de ataque com magia e bonus de proficiencia + mod. de Sabedoria.\n\nExemplo: uma pericia proficiente que somava +2 de proficiencia agora soma +3. Refaca a CD e o ataque magico da ficha usando as formulas acima, em vez de copiar o numero antigo.' },
      { type: 'slots', title: 'Espacos de Magia', body: 'Desbloqueia magias de 3o nivel.', slots: [{ level: 1, total: 4 }, { level: 2, total: 3 }, { level: 3, total: 2 }] },
      { type: 'spells', title: 'Magias de Nivel 3 desbloqueadas', body: 'Voce desbloqueou magias de 3o nivel. O druida nao "aprende" uma lista fixa: ele prepara magias a cada descanso longo, na quantidade mod. de Sabedoria + nivel de druida, escolhendo da lista inteira da classe. Marque abaixo as que quiser deixar anotadas na ficha como suas opcoes de 3o nivel — o recomendado e comecar com pelo menos 2.\n\nExemplo: voce prepara Relampago Convocado hoje e a sessao vira uma exploracao sem combate. No proximo descanso longo voce troca por Crescimento de Vegetacao sem perder nada — as duas continuam disponiveis para preparar.', spells: [
        { name: 'Relampago Convocado (Call Lightning)', level: 3, school: 'Conjuracao', concentration: true, description: 'Cria uma nuvem de tempestade; como acao, invoca um raio de 3d10 Eletrico numa coluna (teste de Destreza reduz a metade), repetivel a cada turno. Concentracao, ate 10 minutos.' },
        { name: 'Invocar Animais', level: 3, school: 'Conjuracao', concentration: true, description: 'Convoca feras feericas que obedecem seus comandos: 8 de ND 1/4, 4 de ND 1/2, 2 de ND 1 ou 1 de ND 2. Concentracao, ate 1 hora.' },
        { name: 'Crescimento de Vegetacao', level: 3, school: 'Transmutacao', description: 'Instantanea, sem concentracao: faz plantas crescerem numa area de 30m, que vira terreno dificil, ou enriquece meio quilometro de terra por 1 ano.' },
        { name: 'Muralha de Vento', level: 3, school: 'Evocacao', concentration: true, description: 'Parede de vento forte de ate 15m: quem atravessa faz teste de Forca ou sofre 3d8 Concussao, e projeteis pequenos disparados a distancia sao desviados. Concentracao, ate 1 minuto.' } ] },
      { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Proficiencia +3', 'Espacos de Nv3 anotados', 'Escolhi magias de Nv3'] },
    ]],
    ['Druida', 6, 'Nivel 6 — Ataque Primitivo e Formas de ND 2', [
      { type: 'hp', title: 'Pontos de Vida', body: 'Role 1d8 + 2 (media +7).', average: 7, dice: '1d8+2' },
      { type: 'info', title: 'Formas Selvagens de ND 2', body: 'No Circulo da Lua, a partir do nivel 6 o ND maximo da Forma Selvagem passa a ser nivel de druida / 3 (arredondado para baixo), o que libera feras de ND 2. As outras restricoes continuam: formas que nadam ja estao liberadas desde o nivel 4, mas formas que voam so no nivel 8. Este nivel NAO tem Aumento de Atributo para druida (o proximo e no nivel 8).\n\nExemplo: em vez do Urso Pardo (ND 1), voce pode virar Urso Polar ou Tigre-dentes-de-sabre, com mais PV e dano. Na agua, o Plesiossauro e a melhor opcao.' },
      { type: 'info', title: 'Novas formas na lista', body: 'As feras de ND 2 passam a aparecer sozinhas na lista do botao Virar da Forma Selvagem, filtradas pelo seu nivel. O Urso Polar e o tanque, o Tigre-dentes-de-sabre causa mais dano quando consegue correr ate o alvo, e o Plesiossauro so vale a pena dentro da agua.\n\nExemplo: o combate comeca com o inimigo a uns 8 metros. Vire Tigre-dentes-de-sabre como acao bonus no turno seguinte, corra em linha reta e use o Bote para derruba-lo e morder de novo.' },
      { type: 'info', title: 'Ataque Primitivo', body: 'Seus ataques em forma de fera passam a contar como magicos para superar resistencia e imunidade a ataques e dano nao magicos. O dano rolado nao muda: so impede que o inimigo corte o dano pela metade (ou ignore) por ele ser "nao magico".\n\nExemplo: lobisomens resistem a dano de armas comuns. Em forma de urso, suas garras agora causam dano cheio neles.', trait: { category: 'subclass', name: 'Ataque Primitivo (Círculo da Lua)', description: 'Seus ataques em forma de fera contam como mágicos para superar resistência e imunidade a ataques e dano não mágicos. O dano rolado não muda: o inimigo só deixa de cortar o dano pela metade (ou ignorá-lo) por ele ser "não mágico".\n\nExemplo de uso: lobisomens resistem a dano de armas comuns. Em forma de urso, suas garras agora causam dano cheio neles.' } },
      { type: 'slots', title: 'Espacos de Magia', body: 'Ganha mais um espaco de 3o nivel.', slots: [{ level: 1, total: 4 }, { level: 2, total: 3 }, { level: 3, total: 3 }] },
      { type: 'spells', title: 'Nova Magia Preparada', body: 'Voce prepara mod. de Sabedoria + nivel de druida magias por dia, entao cabe uma magia a mais a partir de agora. Escolha uma da lista de druida, de qualquer nivel que voce ja consiga lancar.\n\nExemplo: Dissipar Magia acaba com uma magia inimiga ativa; Respirar na Agua deixa o grupo inteiro explorar debaixo d\'agua por 24 horas.', suggested: ['Dissipar Magia', 'Protecao contra Energia', 'Respirar na Agua'] },
      { type: 'checklist', title: 'Checklist', items: ['PV atualizado', 'Anotei Ataque Primitivo', 'Formas de ND 2 na lista (sem voo ate o nivel 8)', 'Espacos: 4 de Nv1, 3 de Nv2 e 3 de Nv3', 'Escolhi a magia preparada extra'] },
    ]],
  ];
  for (const [klass, level, title, steps] of guides) {
    insGuide.run(klass, level, title, JSON.stringify(steps));
  }
}

// Bichos que cada personagem ja viu (Forma Selvagem / Invocar Animais / familiar).
function seedSeenBeasts() {
  const ins = db.prepare('INSERT OR IGNORE INTO seen_beasts (character_id, beast_key) VALUES (?, ?)');
  for (const [name, keys] of Object.entries(DEFAULT_SEEN_BEASTS)) {
    const c = db.prepare('SELECT id FROM characters WHERE name=?').get(name);
    if (c) keys.forEach((k) => ins.run(c.id, k));
  }
}

// ---------------------------------------------------------------------------
function run() {
  transaction(() => {
    resetDb();
    seedBiorn();
    seedKael();
    seedLevelupGuides();
    seedSpellCatalog();
    seedSeenBeasts();
  });
  const n = db.prepare('SELECT COUNT(*) c FROM characters').get().c;
  const s = db.prepare('SELECT COUNT(*) c FROM spells').get().c;
  const g = db.prepare('SELECT COUNT(*) c FROM levelup_guide').get().c;
  const cat = db.prepare('SELECT COUNT(*) c FROM spell_catalog').get().c;
  console.log(`Seed concluido: ${n} personagens, ${s} magias, ${g} guias de level-up, ${cat} magias no catalogo.`);
}

run();
