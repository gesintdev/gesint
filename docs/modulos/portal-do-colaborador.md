# Portal do Colaborador

Área do colaborador em `www.gesint.com.br/colaborador`. Reúne o que a empresa registra sobre ele (ponto, férias,
afastamentos, holerites, dados cadastrais) e é o diferencial de transparência do Gesint. O registro de ponto é um
dos módulos do portal.

- **Tela**: `gesint-site` (BFF). O site não guarda regra nem dado; só consome o `gesint-backend`.
- **API, regras e login**: `gesint-backend`, pacote `br.com.gesint.modules.collaboratorportal`.
- **Aplicativo futuro**: mesma API, outra tela.
- Plano e fases: `docs/analise/plano-portal-do-colaborador-2026-12-11.md`.

## Acesso

- **Empresa**: identificada pelo **código da empresa** (`admin.client.company_code`, 9 dígitos), enviado no header
  `X-Tenant-Slug`. O site guarda esse código no aparelho.
- **Primeiro acesso**: código da empresa + código do colaborador (`collaborator.access_code`) + data de nascimento.
  O colaborador define um **PIN de 6 dígitos** (sem dígitos iguais, sem sequência, diferente da data de nascimento
  em `ddMMaa`).
- **Dia a dia**: código da empresa + CPF + PIN. O erro é sempre o mesmo ("CPF ou PIN inválidos"), sem dizer qual
  dos dois errou.
- **Bloqueio**: 5 erros seguidos bloqueiam por 15 min, depois 1 h, depois 24 h. Erro de data de nascimento no
  primeiro acesso também conta. Além disso, 30 falhas em 15 min pelo mesmo IP são recusadas.
- **Sessão**: uma por aparelho, válida por 90 dias e renovada a cada uso. O refresh token é rotativo; reuso de um
  token antigo derruba a sessão. Trocar o PIN desconecta os outros aparelhos. Colaborador inativo perde a sessão
  na próxima renovação.
- **RH no ERP**: o cadastro do colaborador mostra o bloco **Portal do Colaborador** (situação, último acesso,
  aparelhos conectados, código da empresa e código do colaborador para entregar). **Redefinir acesso** apaga o PIN,
  desbloqueia e desconecta todos os aparelhos; o colaborador refaz o primeiro acesso. Ver exige
  `collaborator:read`; redefinir exige `collaborator:write`.

Tabelas por tenant: `collaborator_portal_account` (auditada, sem o hash do PIN nem os contadores) e
`collaborator_portal_session`.

## APIs do portal

- O token do colaborador (`ROLE_COLLABORATOR`) só vale nas rotas liberadas ao portal. Por padrão é
  `/api/v1/collaborator-portal/**`; todo o resto do ERP o recusa.
- **Reaproveitar antes de criar.** Para cada necessidade, nesta ordem:
  1. **Endpoint do Client que já é do próprio usuário** (resolve o colaborador de quem está logado, sem
     `collaboratorId` na requisição): liberar ao portal, ensinando a resolução do colaborador atual a aceitar o
     principal do portal. A liberação é por rota, explícita, no `SecurityConfig`.
  2. **Endpoint do ERP que serve o RH** (exige permissão como `attendance:read` ou aceita qualquer
     `collaboratorId`): não liberar. O portal ganha uma rota fina que chama o **mesmo service** já existente com o
     colaborador do token. A regra de negócio não é copiada.
  3. **Nada cobre**: rota nova no portal, documentada aqui.
- O `collaboratorId` sai sempre do token (`CollaboratorPortalSecurity.requirePrincipal()`), nunca do corpo, da
  query ou do path. É isso que garante que cada um vê só os próprios dados.
- Organização por sistema dentro do pacote: núcleo (auth, conta, sessão) na raiz; `gp/` (ponto), `rh/` (férias,
  afastamentos, cadastro), `dp/` (holerites, informes), cada um com `controller/`, `service/` e `dto/`. Rotas no
  mesmo formato: `/api/v1/collaborator-portal/attendance/...`, `/api/v1/collaborator-portal/payslips/...`.
- Um módulo só aparece no portal se a empresa contratou o sistema dele. O `/me` informa quais estão disponíveis.
- Só entra no portal o que já é definitivo para o colaborador: holerite de folha fechada, férias aprovadas,
  marcação registrada. Rascunho e análise interna do RH ficam fora.

## Rotas em uso

**Liberadas ao portal (item 1)**, em `CollaboratorPortalSecurity.SHARED_PATHS`. O colaborador sai do token:

| Rota | Uso no portal |
|---|---|
| `GET /api/v1/attendance-records/mobile/context` | marcações de hoje, escala do dia, se a empresa exige foto e localização |
| `GET /api/v1/attendance-records/mobile/records` | marcações do próprio colaborador |
| `GET /api/v1/attendance-records/mobile/submissions` | pedidos de ajuste e a resposta do RH |
| `POST /api/v1/attendance-records/submissions` | pedir ajuste de ponto (`TIME_ADJUSTMENT`) |
| `POST /api/v1/attendance-records/clock` | registrar sem foto (o portal usa a rota própria abaixo) |

Um `targetRecordId` de outro colaborador é ignorado no pedido de ajuste: o registro original só é buscado entre os
do próprio colaborador.

O pedido fica na filial do colaborador (o portal não tem filial ativa) e avisa na hora o sino do RH, só para quem tem
`attendancerequest:read` (ver `gestao-de-ponto.md`, Notificações).

**Rotas do portal (itens 2 e 3)**, em `/api/v1/collaborator-portal`:

| Rota | Service reaproveitado |
|---|---|
| `POST /attendance/clock` (multipart: `photo`, `latitude`, `longitude`, `accuracy`) | `clockForCollaborator`, com as regras de foto e localização da empresa; a selfie sobe por `uploadInternal` (o portal não tem `storage:write`). Foto JPG, PNG ou WebP até 5 MB. Horário do servidor. |
| `GET /attendance/timesheet?from&to` | `TimesheetService.details` (máx. 62 dias; padrão: mês atual) |
| `GET /attendance/hour-bank?from&to` | `HourBankService.statementInternal` |
| `GET /attendance/journey` | escala, 3 meses fechados e feriados nacionais dos próximos 120 dias |
| `GET /me/profile` | cadastro, admissão e saldo de férias (CPF mascarado) |
| `GET /documents` | holerites de folha **fechada** e arquivos da admissão (`CONTRACT`, `DOCUMENT`) |
| `GET /documents/payslips/{id}/pdf` | `PayslipPdfService.generatePdfInternal` |
| `GET /documents/files/{linkId}` | `StorageService.downloadInternal` |

Sem admissão concluída o colaborador ainda não entra na apuração: espelho e banco de horas voltam vazios, não 404.

## Site (BFF)

- O navegador só fala com `gesint-site`: telas em `src/app/colaborador/**` e ações em `src/app/api/colaborador/**`
  (entrar, primeiro acesso, sair, ponto, solicitações, PIN, aparelhos, downloads). Os dados das telas vêm de
  `src/collaborator-portal/data.ts` (só servidor).
- Sessão em cookies `httpOnly`: `gesint_cp_access` (8 min), `gesint_cp_refresh` e `gesint_cp_tenant` (código da
  empresa, enviado como `X-Tenant-Slug`). O `proxy.ts` renova o token antes da página quando o acesso venceu,
  uma vez só por refresh (o refresh é rotativo).
- Variável `API_INTERNAL_URL`: endereço do `gesint-backend` visto pelo servidor do site (padrão
  `http://localhost:8081`).

## Ainda não

- Pedidos de férias, afastamento e declaração pelo colaborador (o backend só recebe ajuste de ponto dele).
- Avisos da empresa e notificações para o colaborador.
- Mostrar só os módulos dos sistemas contratados.
