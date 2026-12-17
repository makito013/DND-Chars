# Feras em jogo e botão "Usar" magia: design

Data: 2026-10-25 · Personagens: Mato Verde/Kael (Druida, Círculo da Lua, nível 5) e Biorn (Paladino, Juramento da Vingança, nível 5).

## Intenção e o porquê

Na mesa, o grupo precisou consultar um papel para saber os dados do bicho em que o Mato Verde se transformou: os ataques, a CA, quanto de vida ainda tinha e o tamanho (para saber se ele cabe num canto). O Invocar Animais, que ele acabou de ganhar no nível 5, vai ter o mesmo problema, e com vários bichos ao mesmo tempo.

Objetivo: a ficha substitui o papel. O jogador escolhe o bicho numa lista, o bicho fica "em jogo" num cartão flutuante com tudo o que se consulta durante o combate, e a vida é controlada ali mesmo. Junto com isso, toda magia ganha um botão **Usar** que já desconta o espaço de magia e, quando há mais de um nível possível, mostra o que muda em cada nível antes de escolher. O Biorn ganha o mesmo botão, inclusive para a Destruição Divina.

## Objetivos

1. **Lista de escolha de feras**, igual para Forma Selvagem e Invocar Animais. Cada item mostra foto, nome, tamanho, ND, CA, PV e um resumo do ataque. A lista já vem filtrada pela regra (ver "Regras de filtragem").
2. **Cartão flutuante "em jogo"** (opção B validada): fica por cima da ficha, num canto, e pode ser minimizado. Minimizado, vira uma bolinha com a **foto do bicho** e uma etiqueta **TRANSF.** (transformação) ou **INVOC.** (invocação). Na transformação a bolinha mostra a vida atual. Na invocação, a quantidade (ex.: ×4). O cartão aberto também mostra a etiqueta "TRANSFORMAÇÃO" ou "INVOCAÇÃO".
3. **Conteúdo do cartão:** foto, nome, tamanho, CA, deslocamentos (andar, nadar, escalar, voar), ataques (bônus de acerto, dano, tipo de dano, efeitos como derrubar com CD), habilidades especiais (ex.: Táticas de Matilha, Faro Aguçado), vida atual com botões − e +. Um "ver mais" mostra o bloco completo de estatísticas (atributos, sentidos, todas as habilidades).
4. **Invocação em grupo (opção A validada):** um cartão só para o grupo. CA, ataques e habilidades aparecem uma vez. Embaixo, uma linha de vida por bicho (Lobo 1, Lobo 2...), com − e +. Bicho em 0 PV fica riscado.
5. **Transformação e invocação ao mesmo tempo:** o Mato Verde pode estar transformado e com uma invocação ativa. As duas bolinhas e os dois cartões coexistem.
6. **Botão Usar em toda magia que gasta espaço**, para os dois personagens. Truques não têm botão.
7. **Escolha do nível do espaço:** se só um nível de espaço é possível (só existe esse nível com espaço livre, ou é o único nível em que a magia pode ser lançada), desconta direto. Se mais de um, abre um modal com um botão por nível. Cada botão mostra quantos espaços restam naquele nível e **o efeito naquele nível**, com o que ele acrescenta em relação ao nível base (ex.: "Nível 2 · Cura 2d8 + mod. de Carisma (+1d8)"). Níveis sem espaço livre aparecem desativados.
8. **Destruição Divina** (Biorn) usa o mesmo fluxo de escolha do nível: 2d8 radiante no nível 1, +1d8 por nível acima do 1º, até o máximo de 5d8; +1d8 extra contra mortos-vivos e corruptores (mostrar como observação, não como escolha).
9. **Concentração:** o app lembra em qual magia o personagem está concentrado e mostra isso na ficha, com um botão para encerrar. Ao usar outra magia de concentração, o modal avisa: "Você está concentrado em X. Lançar esta magia encerra X." Quando a concentração acaba (encerrada à mão, trocada por outra ou por descanso longo), a invocação ligada a ela também acaba.
10. **Texto de nível superior** ("o que muda por nível") para todas as magias do catálogo (`spell_catalog`, hoje até nível 4) e para as magias que os personagens já têm, porque as magias são trocadas com frequência.
11. **Fotos reais** dos animais, de bancos de imagem livres (Wikimedia Commons ou equivalente com licença livre), baixadas e guardadas no projeto para funcionar sem internet na mesa. Para dinossauros e bichos fantásticos (ex.: Aranha Gigante), usar a foto real mais próxima ou uma ilustração de licença livre. Registrar autor e licença de cada imagem num arquivo de créditos.
12. **Estado salvo no servidor:** transformação, invocação (com a vida de cada bicho) e concentração ficam no banco, então aparecem iguais no PC e no tablet (depois de recarregar, já que o app não tem tempo real).

## Fluxos

### Forma Selvagem (Mato Verde)
1. No recurso "Forma Selvagem", um botão **Virar** abre a lista de feras filtrada pelo nível dele.
2. Escolher um bicho gasta 1 uso do recurso e abre o cartão de transformação com a vida cheia do bicho.
3. A vida do bicho é controlada no cartão. Ao chegar a 0, o cartão avisa: voltar à forma normal e descontar o dano que sobrou na vida do Mato Verde. **Esse desconto é feito à mão** pelo jogador na vida do personagem.
4. "Voltar à forma normal" encerra o cartão.
5. Se não houver uso de Forma Selvagem disponível, o botão Virar fica desativado.

### Invocar Animais (Mato Verde)
1. Toca em **Usar** na magia. Escolhe o espaço (hoje só existe o de 3º nível; nos níveis 5 e 7 de espaço o número de bichos dobra e triplica, respectivamente).
2. Escolhe a opção: 1 de ND 2, 2 de ND 1, 4 de ND ½ ou 8 de ND ¼ (multiplicada pelo nível do espaço).
3. Escolhe o bicho na lista daquele ND.
4. O espaço é descontado, a concentração passa a ser Invocar Animais e abre o cartão do grupo com N linhas de vida.
5. "Encerrar invocação" encerra o cartão e a concentração. Encerrar a concentração por outro caminho encerra o cartão também.

### Companheiro Selvagem (Mato Verde)
O traço "Companheiro Selvagem" (Tasha) gasta 1 uso de Forma Selvagem, como ação, para conjurar Encontrar Familiar sem componentes materiais. O familiar é feérico, dura horas iguais à metade do nível de druida e some ao cair a 0 PV. Só pode haver um familiar por vez: invocar outro substitui o atual. Confirmado pelo Bruno: ele usa isso na mesa e quer o familiar como cartão de invocação.
1. Um botão **Invocar familiar** (no recurso Forma Selvagem ou no traço) abre a lista das formas de familiar permitidas por Encontrar Familiar: morcego, gato, caranguejo, sapo, falcão, lagarto, polvo, coruja, cobra venenosa, peixe (quipper), rato, corvo, cavalo-marinho, aranha e doninha.
2. Escolher gasta 1 uso de Forma Selvagem e abre um cartão **INVOCAÇÃO** de um bicho só, com a etiqueta "Familiar". Ele é feérico (não besta), não ataca, mas pode usar a ação Ajudar e entregar magias de toque.
3. O cartão do familiar não depende de concentração. Ele coexiste com a transformação e com o Invocar Animais.
4. "Dispensar familiar" encerra o cartão. Invocar um familiar com outro ativo avisa e substitui o anterior. A duração em horas não é controlada (ver Não objetivos).

### Usar magia (Biorn e Mato Verde)
1. Toca em **Usar**.
2. Se for magia de concentração e já houver outra ativa, aparece o aviso no topo do modal.
3. Escolhe o nível (ou desconta direto quando só há um nível possível).
4. O espaço é descontado e, se for de concentração, ela é registrada.

## Regras de filtragem das feras

- **Forma Selvagem, Círculo da Lua:** ND máximo 1 até o nível 5 de druida; a partir do nível 6, nível de druida / 3 (arredondado para baixo). Formas com deslocamento de natação só a partir do nível 4; com voo, só a partir do nível 8. Só feras (tipo "besta").
- **Invocar Animais:** só feras, por ND exato da opção escolhida (¼, ½, 1, 2). Voo e natação liberados.
- **Lista:** o mestre libera qualquer bicho que a regra permita (sem restrição de "já ter visto"). A curadoria é de **6 a 8 feras comuns por ND** (¼, ½, 1, 2), incluindo as três formas que já estão na ficha (Urso Pardo, Lobo Atroz, Aranha Gigante). Preferir as mais úteis em combate e variedade (terrestre, nadadora, voadora).
- Estatísticas pelo Monster Manual 2014 / SRD 5.1 (o jogo usa as regras de 2014). As estatísticas das três formas atuais na tabela `wild_shapes` estão parcialmente erradas (ex.: Urso Pardo com 2d6+5 nas duas armas); a fonte da verdade passa a ser o bestiário novo.

## Restrições

- Stack existente: Node + Express + `node:sqlite` em `server/`, React + Vite em `client/`. Sem dependências novas sem necessidade.
- Convenções do projeto (ver `agentes/CONTEXTO.md`): toda mutação devolve o personagem completo; dados de referência ficam em tabela própria populada por arquivo de dados (como `spell_catalog`/`spell_catalog_data.js`); mudanças de dado no banco real são feitas por **script de migração idempotente** em `server/migrations/` e espelhadas em `server/seed.js`; **nunca** rodar `npm run seed` no banco real (apaga o progresso de jogo). Descrições não embutem números derivados de nível ou atributo.
- Sem testes automatizados no projeto: validação por `npm run build` e uso real no navegador.
- Tem que funcionar bem no tablet e no celular (largura estreita). O cartão flutuante não pode cobrir a ficha inteira de forma permanente.
- Funciona sem internet (as fotos ficam no projeto).

## Não objetivos

- Rolar dados.
- Controlar iniciativa ou turnos.
- Calcular dano automaticamente, inclusive o dano que transborda da forma selvagem para o personagem.
- Controlar a duração da Forma Selvagem (horas) ou da magia (minutos).
- Tempo real entre dispositivos (continua precisando recarregar).
- Invocações do Biorn (ele não tem).
- Botão de remover magia da ficha (hoje só existe Trocar e Adicionar). Fica de fora desta rodada.

## Antiobjetivos (falharia mesmo funcionando)

- Continuar precisando do papel durante o combate.
- Estatística errada no cartão: é pior que o papel, porque o jogador confia na tela.
- Fluxo lento: virar bicho ou lançar magia não pode levar mais que poucos toques.
- Cartão que atrapalha: precisa minimizar fácil e não pode esconder a ficha sem jeito de tirar.
- Gastar espaço de magia por engano sem conseguir desfazer.

## Decisões que são palpite meu (validadas no resumo, mas não pedidas por ele)

- Truques não têm botão Usar.
- Concentração encerrada encerra a invocação ligada a ela.
- Descanso longo encerra concentração, transformação e invocações.
- Desfazer um gasto por engano: os marcadores de espaço de magia já existentes na ficha continuam clicáveis para devolver o espaço, e o recurso Forma Selvagem já tem o botão +. Isso basta como "desfazer".
- Se o jogador estiver transformado, os botões Usar continuam ativos, mas o modal avisa que em Forma Selvagem não é possível lançar magias (a concentração continua valendo). Na mesa, o mestre pode deixar.
- Minimizado ou aberto é estado **por dispositivo** (salvo no navegador), não no servidor: no PC o cartão pode ficar aberto e no tablet minimizado.
- O painel atual de "Formas Selvagens" (tabela `wild_shapes`, só leitura) é substituído pela lista nova vinda do bestiário. O campo `wildShapes` dos passos do guia de level-up, criado hoje para o nível 6 do Druida, fica sem uso: remover o tratamento dele e ajustar o texto do passo "Novas formas na ficha" do guia de nível 6 (as formas passam a aparecer sozinhas na lista pelo filtro de nível).

- Quando o personagem tem um recurso de uso gratuito da magia (ex.: "Passo Nebuloso (Fey Touched)" do Mato Verde), o modal do Usar oferece também "Uso gratuito", que desconta o recurso em vez do espaço. No Biorn, Passo Nebuloso é magia de Juramento sem uso gratuito.
- Magias com `ritual` ganham no modal a opção "Como ritual (sem gastar espaço, +10 minutos)".
- Em Invocar Animais, todos os bichos do grupo são da mesma fera.
- Virar outro bicho estando transformado troca a forma e gasta mais 1 uso.

## O que fica para quem constrói

- Formato da tabela do bestiário e do arquivo de dados.
- Formato do "texto de nível superior" por magia. O requisito é só o modal conseguir mostrar, para cada nível disponível, o efeito naquele nível e o acréscimo em relação ao nível base. Magias sem ganho ao subir de nível mostram que o efeito é o mesmo.
- Desenho exato dos endpoints, desde que sigam as convenções do projeto.
- Posição e animação do cartão flutuante, respeitando a largura de celular.
- Escolha exata das 6 a 8 feras por ND e das fotos.
