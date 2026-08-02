# Estado do Pipeline — Validar fluxo de level-up (modal passo a passo) para Biorn e Mato Verde

Iniciado em: 2026-08-02
Perfil ativo: custom (1 ANÁLISE, 2 CLARIFICAÇÃO, 3 ARQUITETURA, 5 UX/UI, 6 TECH LEAD, 7 DESENVOLVIMENTO, 9 REVISÃO)

## Planejamento
- [x] 1. Analista — Validação (não feature nova) do LevelUpWizard já existente para Biorn e Kael subirem de 3→4. 7 ambiguidades levantadas: cobertura de `levelup_guide`/`spell_catalog` p/ nível 4 em ambas classes, se wizard já rodou ponta a ponta, HP por RNG vs input manual, nº real de magias novas por classe, se "choice" cobre feat além de ASI, features de subclasse do Círculo da Lua, e se "validar" é dry-run ou inclui executar o level-up de fato. Complexidade: Média.
- [x] 2. PO — Inspecionou código/DB reais e achou 3 bugs concretos (não previstos pelo Analista): (1) nível 4 do Biorn sem passo `spells` no `levelup_guide`; (2) recurso "Cura pelas Mãos" do Biorn sem passo de atualização no nível 4; (3) `POST /levelup` não atualiza `hit_dice_total`. Também achou texto garbled/conta errada no passo `info` do Kael nível 4. Triou as 7 ambiguidades do Analista: 4 resolvidas com evidência/decisão pragmática, 2 perguntas reais ficaram pro Bruno. MVP = corrigir os 3 bugs + dry-run ponta a ponta antes da mesa.
  Decisões do Bruno: (1) só dry-run — NÃO subir Biorn/Kael para nível 4 de verdade nesta sessão; (2) passo de magia do Biorn nível 4 usa catálogo livre (mesmo padrão do Kael), não sugestões curadas manualmente.
- [x] 3. Arquiteto — Aprovou a abordagem: bugs são furos de dado dentro do contrato já existente (`levelup_guide.steps_json`, tipos `info/hp/choice/spells/slots/resource/checklist`), não desvio arquitetural. Recomendou script de migração idempotente reusando `db.js`/`transaction()`, espelhado em `seed.js`; fix de `hit_dice_total` é código direto em `server.js`. Avaliação original: ciclo único (revista depois pelo TL — ver Fases).
- [x] 5. Designer — Revisão conceitual: propôs texto corrigido pro passo garbled do Kael; sugeriu affordances extras (indicador "Etapa X de Y", antes→depois de HP/recurso, tela de checklist final, magias sugeridas no catálogo).
  Decisão do Bruno: incluir TODAS as sugestões do Designer nesta rodada.
- [x] 6. TL — Leu o código real e dividiu o ciclo em 2 FASES (aumento de escopo não cabia mais em ciclo único). Achados extras: `SpellCatalogModal` já tem busca/ordenação; bug do Kael era sobre "magias preparadas" (textos contraditórios 6/7, correto seria 8); "Curar Ferimentos" não serve de sugestão pro Biorn (já conhecida) — substituir por Favor Divino.
  Decisões do Bruno: confirmado "8" pras magias preparadas do Kael nível 4; confirmado Favor Divino como 3ª sugestão (junto com Bênção e Escudo da Fé).

## Fases
- [x] Fase 1 — Dados e Backend — CONCLUÍDA (Dev → Revisor: ⚠️ APROVADO COM RESSALVAS, não bloqueante)
      Resumo do que foi entregue: `server/migrations/2026-08-02-levelup-guide-fixes.js` (idempotente, testado 3x pelo Revisor inclusive), `seed.js` espelhado (diff=0 confirmado pelo Revisor), `server.js` corrige `hit_dice_total` no POST /levelup. Migração rodada no `dnd.db` real; `characters.level`/`hit_dice_total` de Biorn/Kael continuam 3 (intocado, dry-run preservado). Servidor dev reiniciado e testado via HTTP real (GET /levelup) pelo Revisor.
      Ressalvas (não bloqueiam Fase 2, registradas): (1) checklist do Paladino/4 não menciona os novos steps (spells/resource) — inconsistente com o padrão dos níveis 5-8; (2) `server/migrations/` está criado em disco mas ainda não rastreado/adicionado no git (nada foi commitado nesta sessão).
- [x] Fase 2 — UX do Wizard (frontend) — CONCLUÍDA (Dev → Revisor: ⚠️ APROVADO COM RESSALVAS, não bloqueante)
      Resumo do que foi entregue: indicador "Etapa X de Y", before→after em hp/resource, badge "sugerida" no catálogo (Paladino E Druida, função unificada), tela de resumo sintética (`SummaryStep`), CSS de apoio, checklist do Paladino/4 corrigido (migração + seed.js). Build do client validado. Idempotência das 3 correções (2 da Fase 1 + checklist) reconfirmada pelo Revisor. Dry-run preservado (level=3 em ambos, confirmado 2x).
      Ressalvas: (1) checagem visual no browser pendente — extensão Chrome não conectada na chamada do Revisor, fica para o Orquestrador fazer; (2) `server/migrations/` continua não rastreado no git; (3) variável redundante cosmética; (4) zero testes automatizados no client (pré-existente).

## Próxima ação concreta
Checagem visual no browser NÃO foi possível (extensão Chrome não conectada nesta sessão, mesma limitação que o Revisor já tinha reportado). Pipeline encerrado com essa ressalva explícita para o Bruno confirmar manualmente. Servidor dev confirmado respondendo em `http://localhost:3000` com o build atualizado.
