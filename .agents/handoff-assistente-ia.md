# Handoff — varredura do assistente de I.A. e da busca do header (em andamento)

## Pedido do usuário (resumo)
1. Ensinar o assistente interno tudo o que está implementado (onde fica, pra que serve, onde está a informação,
   por que não aparece, cálculos, erros), exceto o sistema Contabilidade.
2. Não quebrar regras existentes: permissões, sistema não contratado (apresenta como sistema a contratar,
   já implementado em `replyForUncontractedSystem`) e a regra "em desenvolvimento" da Contabilidade.
3. Pergunta sobre algo sem permissão de acesso → o assistente NÃO orienta.
4. Mapear na busca global do header o que falta, com os mesmos cuidados de permissão.
5. Melhorar o formulário do assistente (sugestões, ações, botões).
Regras: código em inglês (só texto de tela em PT); validação via `error` do input / SystemAlert / toast.

## Já feito (backend compila: `./mvnw -q -o compile`)
- `modules/root/assistant/security/AssistantAuthorities.java` (novo): `holds`, `holdsAny`.
- `AssistantSkill.requiredAnyAuthority()` (default vazio); `AssistantSkillRegistry` oculta e recusa skill sem permissão.
  Declarado em: ConsultAttendanceStatusSkill (attendance:read | attendancestatus:read; panorama exige
  attendance:read, métricas exigem attendancestatus:read), DiagnoseAttendanceListingSkill (attendance:read),
  DiagnoseVacationListingSkill (leave:read), SummarizeAdmissionSkill (admission:read | admission:pipeline).
  `tryDirect` das duas Diagnose* retorna null sem a permissão.
- `AssistantKnowledgeCatalogLoader.leadingHiddenItem(query)`: item fora do perfil que lidera a pergunta
  (score ≥ KEYWORD_HIT e ≥ melhor visível + 10). `AssistantChatService.chat` chama logo após
  `replyForUncontractedSystem` e responde `outOfProfileReply()`.
  ⚠ Verificar: `UncontractedSystemQuestion.keywordHit()` foi referenciado — confirmar que existe (compilou, então existe ou
  foi resolvido); escrever testes.
- `system-prompt.md`: regra de só orientar com o que vier de guide_flow/seções/skills + usar guide_flow para
  "onde fica / por que não aparece / cálculo / status / erro".
- Frontend: `shared/components/assistant/assistant-suggestions.ts` (novo, sugestões filtradas por permissão,
  sistemas do rail e sistema ativo) e `AssistantEmptyState.tsx` usando `suggestionsFor(...)`.
  Último comando (eslint --fix + tsc) não teve saída conferida: rodar `npx tsc --noEmit -p .` em gesint-frontend.

## Pendente
1. **Lacuna de permissão**: `AssistantChatService.systemInstruction` anexa `time-management.md` só checando
   PONTO contratado. Dividir o arquivo em seções com authority (ou mover para itens do catálogo) e anexar só
   as seções que o usuário pode ver. `toolsFor` também filtra só por contrato (agora o registry também filtra por permissão).
   Itens `gp-day-calculation` e `gp-clt-alerts` do catálogo estão SEM permission (vazamento) → attendance:read e
   attendancestatus:read. `cfg-preferences` está com attendance:read (errado — conferir rota real).
   Permissões de várias telas mudaram (V15–V17): attendancerequest, absencecalendar, attendancestatus,
   attendancesettings, medicalclinic, occupationalphysician, dpreport, rhreport, dataimport, 6 PDI → atualizar
   `permission` dos itens do catálogo (ex.: dp-occupational-exam-clinics ainda usa occupationalexam:read).
2. **Catálogo** (`gesint-backend/src/main/resources/assistant/knowledge-catalog.json`, hoje 36 itens):
   agentes de pesquisa estavam gerando itens em
   `C:\Users\NOVO-0000\AppData\Local\Temp\claude\s\342136596036\scratchpad\assistant-research\`
   (BRIEF.md com o schema; saídas dp.json/rh.json/gp.json/cfg.json e pastas dp-parts/rh-parts). A pasta é
   temporária: se não existir, refazer a pesquisa por sistema seguindo o schema dos itens existentes
   (um item por tela, `permission` exata da tela, guidance com "Pra que serve / Onde fica / Por que não aparece /
   Cálculo / Status / Erro"). Mesclar, validar JSON e garantir que todo item de tela tenha `permission`.
3. **Busca do header**: backend `modules/root/search/service/provider/*` só tem PERSON, ADMISSION, DEPARTMENT,
   JOB_POSITION (`SearchDocumentType`). Adicionar providers (cada um com `requiredAuthority`) para candidatos,
   vagas, requisições, usuários, clínicas, médicos etc.; ícones em `TYPE_ICONS` de
   `gesint-frontend/src/shared/components/search/GlobalSearchPalette.tsx`. A busca de menus usa
   `canAccessRoute` + `searchLabel` → adicionar sinônimos (keywords) às rotas. Considerar também filtrar
   provider por sistema contratado.
4. **UI do assistente** (ideias aprovadas pelo usuário): ações nas mensagens do assistente (copiar, gerar de
   novo, "tentar novamente" em erro), botão parar (AbortController → `apiFetchStream` já aceita `signal`),
   dica Shift+Enter. Arquivos: `AssistantTranscript.tsx`, `AssistantComposer.tsx`, `assistant-chat.tsx`
   (`deliverMessage`), `assistant.service.ts` (`chatStream`). Conferir no app, temas claro e escuro.
5. Testes: registry filtrando skills, `leadingHiddenItem`, e que o fluxo de sistema não contratado continua igual
   (`UncontractedSystemQuestionTest`, `ClockInAccessCatalogTest` existentes).
6. Ainda aguardando resposta do usuário: separar Férias × Afastamento (módulo `leave`).
7. Usuário precisa reiniciar o backend para aplicar V15–V17 (Rebuild limpa migrations antigas do target).
