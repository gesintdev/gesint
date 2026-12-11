# Plano — Gesint Ponto (plataforma do colaborador)

Data: 2026-12-11 · Status: **aprovado** · Fase em andamento: 0 e 1

Este documento é a fonte de verdade do projeto Gesint Ponto. Qualquer agente ou pessoa que for
implementar uma fase deve ler o documento inteiro antes de começar, seguir as decisões fechadas
sem reabri-las e manter as regras gerais do repositório (`AGENTS.md` e `.agents/rules/*.mdc`).

---

## 1. Objetivo

Dar ao colaborador uma plataforma própria para **registrar** o ponto, **acompanhar** os seus
registros e **solicitar ajustes**, sem depender de e-mail e sem ser usuário do ERP.

- Endereço: `https://www.gesint.com.br/ponto`, servido pelo `gesint-site`.
- Nome do produto (só em texto de tela): **Gesint Ponto**.
- Público: inclui colaboradores idosos e pessoas com pouca familiaridade com tecnologia. Toda
  decisão de UX parte disso: poucos campos, teclado numérico, linguagem simples.

A plataforma substitui:

- a página pública `https://{slug}.gesint.com.br/ponto` do `gesint-frontend`;
- o aplicativo mobile antigo (Gesint Tick / gommo-tick), que **não volta**. Um app novo será
  construído no futuro como "a mesma plataforma em forma de app", consumindo a mesma API.

---

## 2. Decisões fechadas

| # | Decisão |
|---|---|
| D1 | A UI fica no `gesint-site` (`/ponto`), com login **separado** do hub de acesso do site. |
| D2 | Toda regra, dado e autenticação ficam no `gesint-backend`. O site só renderiza e repassa chamadas (BFF). Nenhum backend novo. |
| D3 | A API é agnóstica de cliente: serve o site hoje e o app amanhã sem mudança. |
| D4 | A empresa é identificada pelo **código da empresa** (hoje `admin.client.mobile_login_code`, renomeado para `company_code` na fase 0). Não há busca entre empresas nem índice central de CPF. |
| D5 | O código da empresa trafega no header `X-Tenant-Slug`, que o `TenantResolver` já resolve por esse código antes de tentar o slug. |
| D6 | Primeiro acesso: código da empresa + código do colaborador + data de nascimento → define o PIN. |
| D7 | Login do dia a dia: código da empresa (lembrado no aparelho) + CPF + PIN. |
| D8 | PIN numérico de **6 dígitos**. "PIN" é só o segredo do colaborador; o código da empresa não é segredo e nunca é chamado de PIN. |
| D9 | Aparelho lembrado por **90 dias**, renovados a cada uso (sessão deslizante). |
| D10 | Bloqueio progressivo após **5 erros seguidos**: 15 min, depois 1 h, depois 24 h. Nunca permanente. |
| D11 | Esqueceu o PIN: o RH usa "Redefinir acesso" no ERP e o colaborador refaz o primeiro acesso. |
| D12 | Selfie obrigatória a cada batida (fase 2). |
| D13 | A conta do colaborador fica **no schema da empresa**, isolada de `app_user` e de `candidate_account`. |
| D14 | Nada novo leva o nome "mobile". Nomes existentes com "mobile" são renomeados ou removidos (ver §4). |
| D15 | Cada implementação tem a sua própria branch (ver §5). |

---

## 3. Glossário

| Termo na tela | Termo no código | O que é |
|---|---|---|
| Código da empresa | `companyCode` / `company_code` | 9 dígitos, único por cliente, em `admin.client`. Não é segredo. |
| Código do colaborador | `accessCode` / `collaborator.access_code` | 8 dígitos aleatórios + 1 dígito verificador (Luhn), único na empresa. Gerado quando a admissão fica apta (`AdmissionClockAccessService`). Usado só no primeiro acesso. |
| PIN | `pin` / `pin_hash` | Segredo de 6 dígitos definido pelo colaborador. Guardado com BCrypt. |
| Aparelho | `session` | Um navegador ou app com sessão lembrada. |

---

## 4. Nomenclatura

- Identificadores, colunas, tabelas, migrations e testes em inglês. Texto de tela em português.
- Módulo do backend: `br.com.gesint.modules.gp.collaboratorportal`. Classes com prefixo
  `CollaboratorPortal`.
- Tabelas: `collaborator_portal_account`, `collaborator_portal_session`.
- Rotas: `/api/v1/public/collaborator-portal/**` (sem token) e `/api/v1/collaborator-portal/**`
  (com token).
- Proibido criar nome novo com "mobile". Inventário do que existe hoje e destino:

| Item atual | Destino | Fase |
|---|---|---|
| `admin.client.mobile_login_code`, `MobileLoginCodeGenerator`, `mobileLoginCode` (admin) | `company_code`, `CompanyCodeGenerator`, `companyCode` | 0 |
| `AdminClientLookup.findByMobileLoginCode`, `findMobileLoginCodeByClientId`, `TenantResolver.resolveByMobileLoginCode`, `TenantInfoResponseDto.mobileLoginCode` | `findByCompanyCode`, `findCompanyCodeByClientId`, `resolveByCompanyCode`, `companyCode` | 0 |
| `AttendanceSourceEnum.MOBILE`, `AttendanceOccurrenceOriginEnum.MOBILE` (colunas varchar) | `COLLABORATOR_PORTAL`, com `UPDATE` dos registros em todos os schemas | 2 |
| `AttendanceRecordService.mobileContext/mobileRecords/mobileSubmissions`, `AttendanceMobileContextResponseDto` | Métodos por colaborador usados pelo portal; os antigos são removidos | 2 e 4 |
| `GET /api/v1/attendance-records/mobile/*`, `GET /api/v1/notifications/mobile` | Removidos | 4 |
| `AccountMobileAccessSection` (gesint-frontend) | Removida | 4 |

---

## 5. Branches e ordem

Cada fase (ou etapa) tem a sua branch. Merge em `develop` com commit
`merge: <branch> into develop (<resumo>)`, como no histórico do repositório.

| Ordem | Branch | Base | Pode ir para produção quando |
|---|---|---|---|
| — | `docs/gesint-ponto-plan` | `develop` | a qualquer momento |
| 0a | `refactor/company-code-expand` | `develop` | a qualquer momento |
| 0b | `refactor/company-code-contract` | `0a` | **depois** que 0a estiver em produção |
| 1 | `feat/gesint-ponto-access` | `0b` | depois de 0b |
| 2 | `feat/gesint-ponto-attendance-api` | `1` | depois de 1 |
| 3 | `feat/gesint-ponto-site` | `2` | depois de 2 |
| 4 | `chore/gesint-ponto-legacy-cleanup` | `3` | depois que o site estiver no ar e validado |

Deploy no Coolify sempre um app por vez, na ordem de `.agents/rules/gesint.mdc`:
`gesint-backend` → `gesint-admin-backend` → `gesint-frontend` → `gesint-admin-frontend` → `gesint-site`.

Tabelas novas do Client chegam aos tenants existentes pelo loop da própria migration e pelo
`TenantSchemaStructureSynchronizer` do admin-backend, que lê o `TenantSchemaTableCatalog`.

---

## 6. Fluxo do colaborador

```
Admissão aprovada (ERP)
  └─ código do colaborador gerado (já existe)
Entrega ao colaborador (RH): código da empresa + código do colaborador + endereço
  └─ presencial na fase 1; e-mail/WhatsApp ficam em aberto (§12)
Primeiro acesso em www.gesint.com.br/ponto
  └─ código da empresa + código do colaborador + data de nascimento → define PIN → entra
Dia a dia
  └─ [código da empresa lembrado] + CPF + PIN → bater ponto, histórico, ajustes
Esqueceu o PIN
  └─ RH: "Redefinir acesso" no ERP → volta ao primeiro acesso
Desligado / inativo
  └─ não entra; sessões caem na próxima renovação
```

---

## 7. Fase 0 — código da empresa sem "mobile"

O `gesint-backend` lê `admin.client.mobile_login_code` direto por JDBC e é publicado **antes**
do `gesint-admin-backend`. Renomear a coluna num único deploy derrubaria, entre um deploy e
outro, toda requisição que usa `X-Tenant-Slug` (o resolver tenta o código da empresa primeiro).
Por isso a troca é feita em duas etapas (expand/contract).

### 0a — `refactor/company-code-expand` (só admin)

- Migration do admin-backend: `V5__client_company_code.sql`
  - `ADD COLUMN company_code varchar(9)`, cópia de `mobile_login_code`, `SET NOT NULL`;
  - índice único `idx_client_company_code` (mesmo predicado do índice antigo);
  - trigger `BEFORE INSERT OR UPDATE` que copia `company_code` para `mobile_login_code`, para o
    `gesint-backend` ainda não alterado continuar lendo a coluna antiga.
- Entidade `Client`: campo `companyCode` → `company_code`. A coluna antiga não é mapeada.
- `MobileLoginCodeGenerator` → `CompanyCodeGenerator`; `ClientRepository.existsByCompanyCodeAndStatusNot`;
  `ClientService.generateUniqueCompanyCode`; `ClientResponseDto.companyCode`; `ClientMapper`.
- `gesint-admin-frontend`: `client.dto.ts` (`companyCode`) e o rótulo "Código do empregador" →
  "Código da empresa" em `ClientCadastro.tsx`.

### 0b — `refactor/company-code-contract`

- `gesint-backend`: `AdminClientLookup`/`JdbcAdminClientLookup` passam a ler `company_code`
  (`findByCompanyCode`, `findCompanyCodeByClientId`); `TenantResolver.resolveByCompanyCode`;
  `TenantInfoResponseDto.companyCode`; `AuthService`; comentários de `TenantResolutionFilter`,
  `PublicPontoService`, `Collaborator`, `CollaboratorAccessCodeGenerator`.
- `gesint-frontend`: `AccountMobileAccessSection` lê `companyCode` (o componente sai na fase 4).
- Migration do admin-backend: `V6__drop_client_mobile_login_code.sql` remove a trigger, a
  função, o índice e a coluna antigos.
- Ordem de deploy segura: backend (já lê `company_code`, que existe desde 0a) → admin-backend
  (remove a coluna antiga).

---

## 8. Fase 1 — acesso do colaborador (`feat/gesint-ponto-access`)

### 8.1 Banco (Client, `gesint-backend`)

Migration `V20__collaborator_portal_access.sql` (conferir o próximo número livre), no padrão de
`V13__job_position_behavioral_profile.sql`: cria em `public`, replica nos tenants existentes com
`CREATE TABLE ... (LIKE public.x INCLUDING ALL)` + FKs, e chama
`public.gesint_audit_sync_table('collaborator_portal_account')`. As duas tabelas entram no
`TenantSchemaTableCatalog` (admin) e no array `tenant_tables` de
`scripts/dev/seed-tenant-empresa-a.sql`.

`collaborator_portal_account` (auditada com Envers; `pin_hash` com `@NotAudited`)

| Coluna | Tipo | Regra |
|---|---|---|
| `id`, `code`, `status`, `created_*`, `updated_*` | padrão `AuditEntity` | |
| `collaborator_id` | uuid, FK `collaborator` | único entre não excluídos |
| `pin_hash` | varchar(100), nulo | nulo = aguardando primeiro acesso |
| `pin_set_at` | timestamptz, nulo | |
| `failed_attempts` | integer, default 0 | erros seguidos desde o último acerto ou bloqueio |
| `lock_level` | integer, default 0 | 0 nenhum, 1 = 15 min, 2 = 1 h, 3+ = 24 h |
| `locked_until` | timestamptz, nulo | |
| `last_login_at` | timestamptz, nulo | |

`collaborator_portal_session` (não auditada)

| Coluna | Tipo | Regra |
|---|---|---|
| `id`, `code`, `status`, `created_*`, `updated_*` | padrão | |
| `account_id` | uuid, FK `collaborator_portal_account` | índice |
| `device_label` | varchar(120) | ex.: "Chrome no Android", enviado pelo cliente |
| `refresh_jti` | varchar(64) | `jti` do refresh vigente; troca a cada renovação |
| `last_used_at` | timestamptz | |
| `last_ip` | varchar(64), nulo | |
| `expires_at` | timestamptz | agora + 90 dias, renovado a cada refresh |
| `revoked_at` | timestamptz, nulo | |
| `revoked_reason` | varchar(30), nulo | `LOGOUT`, `USER_REVOKED`, `PIN_CHANGED`, `HR_RESET`, `REUSE_DETECTED`, `COLLABORATOR_INACTIVE` |

Índice de apoio ao login por CPF (em `public` e nos tenants):
`idx_collaborator_cpf_digits ON collaborator ((regexp_replace(cpf, '\D', '', 'g')))
WHERE status <> 'DELETED'`. O CPF pode estar gravado com máscara (o cadastro direto copia o DTO).

### 8.2 Tokens (`JwtService`)

Constantes novas: `PRINCIPAL_COLLABORATOR = "collaborator"`,
`TYPE_COLLABORATOR_REFRESH = "collaborator_refresh"`, `CLAIM_COLLABORATOR_ID = "collaboratorId"`,
`CLAIM_SESSION_ID = "sessionId"`.

| Token | Claims | Validade |
|---|---|---|
| Acesso | `sub`=accountId, `principal`=collaborator, `type`=access, `collaboratorId`, `sessionId`, `tenantId`, `tenantSlug`, `jti`; `permissions` vazio | `gesint.security.jwt.access-token-minutes` |
| Renovação | `sub`=accountId, `principal`=collaborator, `type`=collaborator_refresh, `sessionId`, `jti`, `tenantId`, `tenantSlug` | `expires_at` da sessão (90 dias) |

Rotação: cada `refresh` gera um `jti` novo e grava em `session.refresh_jti`. Um refresh com `jti`
diferente do gravado indica reuso: a sessão é revogada com `REUSE_DETECTED` e a resposta é 401.

### 8.3 Segurança

- `CollaboratorPortalSecurity` (mesmo formato de `CandidatePortalSecurity`): `API_PREFIX =
  "/api/v1/collaborator-portal"`, `AUTHORITY = "ROLE_COLLABORATOR"`, `requirePrincipal()` que
  devolve `CollaboratorPortalPrincipal(accountId, collaboratorId, sessionId)`.
- `JwtAuthenticationFilter`: ramo próprio para `principal=collaborator`. Só autentica dentro do
  `API_PREFIX`; fora dele, limpa o contexto (como o candidato). Confere a empresa do token com
  `TenantAuthValidator.assertTokenMatchesCurrentTenant` e confere, por JDBC no schema do tenant
  (como `isTenantSessionRevoked`), que a sessão existe, não foi revogada e não expirou.
- `SecurityConfig`: `API_PREFIX + "/**"` exige `ROLE_COLLABORATOR`. As rotas de login ficam em
  `/api/v1/public/collaborator-portal/**`, já liberadas por `/api/v1/public/**`.
- Empresa por requisição: o cliente sempre manda `X-Tenant-Slug` com o código da empresa (login
  e primeiro acesso) ou com o `tenantSlug` devolvido no login (demais chamadas). O
  `TenantResolutionFilter` não muda.
- Limite por IP (`CollaboratorPortalRateLimiter`, em memória): 30 **falhas** de login ou primeiro
  acesso a cada 15 minutos por IP → 429 (acertos não contam). IP via `ClientAddressResolver` (primeiro valor de
  `X-Forwarded-For`). Na fase 3 o site **deve** repassar o IP real do colaborador nesse header.
  Reforço opcional de infraestrutura: regra de rate limit na Cloudflare para o mesmo caminho.

### 8.4 Endpoints

Sem token (`/api/v1/public/collaborator-portal`), sempre com `X-Tenant-Slug` = código da empresa:

| Método | Caminho | Corpo | Resposta |
|---|---|---|---|
| GET | `/company` | — | `{ companyName, tenantSlug }`; 404 se o código não existir. Serve para a tela confirmar a empresa. |
| POST | `/auth/first-access` | `{ collaboratorCode, birthDate, pin, deviceLabel }` | tokens (201) |
| POST | `/auth/login` | `{ cpf, pin, deviceLabel }` | tokens |
| POST | `/auth/refresh` | `{ refreshToken }` | tokens (refresh novo) |

Com token (`/api/v1/collaborator-portal`):

| Método | Caminho | Corpo | Resposta |
|---|---|---|---|
| POST | `/auth/logout` | — | 204, revoga a sessão atual (`LOGOUT`) |
| GET | `/me` | — | `{ collaboratorId, name, socialName, photoObjectId, companyName }` |
| PUT | `/me/pin` | `{ currentPin, newPin }` | 204, revoga as outras sessões (`PIN_CHANGED`) |
| GET | `/me/sessions` | — | lista `{ id, deviceLabel, createdAt, lastUsedAt, current }` |
| DELETE | `/me/sessions/{id}` | — | 204 (`USER_REVOKED`) |

Resposta de tokens: `{ accessToken, refreshToken, tokenType: "Bearer", expiresInSeconds,
refreshExpiresAt, tenantSlug, companyName, collaboratorName }`.

ERP (`/api/v1/collaborators/{id}/portal-access`):

| Método | Caminho | Permissão | Resposta |
|---|---|---|---|
| GET | `/portal-access` | `collaborator:read` | `{ status: NOT_ACTIVATED \| ACTIVE \| LOCKED, pinSetAt, lastLoginAt, activeSessions, lockedUntil, companyCode, collaboratorCode }` |
| POST | `/portal-access/reset` | `collaborator:write` | 200, mesmo corpo do GET (já atualizado) |

### 8.5 Regras

Primeiro acesso

1. Aplica o limite por IP.
2. Procura colaborador `ACTIVE` pelo código (só dígitos). Não achou, ou data de nascimento
   diferente → `COLLABORATOR_PORTAL_FIRST_ACCESS_INVALID` ("Dados de primeiro acesso inválidos.").
   Cada erro com código válido conta em `failed_attempts` da conta (a conta é criada sem PIN na
   primeira tentativa) e respeita o bloqueio.
3. Colaborador sem data de nascimento → "Cadastro incompleto. Procure o RH da sua empresa."
4. Conta já com PIN → "Seu acesso já foi criado. Entre com CPF e PIN ou peça ao RH para
   redefinir."
5. Valida o PIN (§ PIN), grava o hash, zera contadores e abre a sessão.

Login

1. Aplica o limite por IP.
2. CPF normalizado (só dígitos, 11). Procura colaborador `ACTIVE` pelo CPF normalizado.
3. Sem colaborador, sem conta ou conta sem PIN → roda `passwordEncoder.matches` contra um hash
   fixo (tempo de resposta igual) e responde `COLLABORATOR_PORTAL_INVALID_CREDENTIALS`
   ("CPF ou PIN inválidos. Após várias tentativas o acesso fica bloqueado por alguns minutos.").
4. Conta bloqueada (`locked_until` no futuro) → mesma mensagem genérica, sem testar o PIN.
   A mensagem nunca revela se o CPF trabalha na empresa.
5. PIN errado → `failed_attempts + 1`; ao chegar a 5: `lock_level + 1`, `locked_until` conforme
   D10, `failed_attempts = 0`.
6. PIN certo → zera `failed_attempts` e `lock_level`, grava `last_login_at`, cria a sessão.

Renovação

- Refresh válido, sessão ativa, `jti` igual ao gravado, colaborador ainda `ACTIVE` e conta com
  PIN. Colaborador inativo → revoga com `COLLABORATOR_INACTIVE`.

PIN

- Exatamente 6 dígitos. Recusa todos iguais (`111111`), sequência crescente ou decrescente
  (`123456`, `654321`) e a data de nascimento em `ddMMyy`.
  Mensagem: "Escolha um PIN de 6 números que não seja fácil de adivinhar."

Redefinir acesso (ERP)

- Apaga `pin_hash` e `pin_set_at`, zera contadores e bloqueio, revoga todas as sessões
  (`HR_RESET`). Fica no histórico de auditoria (Envers) da conta.

### 8.6 ERP (`gesint-frontend`)

No cadastro do colaborador (`CollaboratorFormClient`), bloco "Gesint Ponto": situação
("Aguardando primeiro acesso", "Ativo desde …", "Bloqueado até …"), último acesso, número de
aparelhos, código da empresa e código do colaborador para o RH entregar, e o botão
"Redefinir acesso" com confirmação em `Modal`. Segue `gesint-ui-system.mdc`, feedback de erro por
toast/`SystemAlert` e conferência rodando o app nos temas claro e escuro.

### 8.7 Arquivos

Novo módulo `gesint-backend/.../modules/gp/collaboratorportal/`:

- `auth/` `CollaboratorPortalSecurity`, `CollaboratorPortalPrincipal`, `CollaboratorPortalRateLimiter`
- `entity/` `CollaboratorPortalAccount`, `CollaboratorPortalSession`, `CollaboratorPortalSessionRevokeReason`
- `repository/` repositórios das duas entidades
- `dto/` requests e responses de §8.4
- `exception/` `CollaboratorPortalException`, `CollaboratorPortalExceptions`
- `lib/` `CollaboratorPortalPinPolicy`
- `service/` `CollaboratorPortalAuthService`, `CollaboratorPortalSessionService`,
  `CollaboratorPortalAccessService` (ERP)
- `controller/` `CollaboratorPortalPublicController`, `CollaboratorPortalController`

Também: `controller/CollaboratorPortalAccessController` (rotas do RH em
`/api/v1/collaborators/{id}/portal-access`).

Alterados: `JwtService`, `JwtAuthenticationFilter`, `SecurityConfig`, `CollaboratorRepository`
(busca por CPF normalizado), `AuthService` (usa `TenantCompanyCodeResolver`), `ClientAddressResolver`
(passou a público), `TenantSchemaTableCatalog` (admin), `scripts/dev/seed-tenant-empresa-a.sql`.
Novo: `core/tenant/TenantCompanyCodeResolver` (código da empresa do tenant atual, usado pelo login do
ERP e pelo portal).

Frontend do ERP: `src/modules/gp/collaboratorportal/` (dto, service, query, `CollaboratorPortalAccessSection`)
usado em `CollaboratorFormClient`; `DetailField` virou componente compartilhado em `shared/components/ui`.

### 8.8 Testes

- `CollaboratorPortalPinPolicyTest`: regras do PIN.
- `CollaboratorPortalAuthServiceTest`: primeiro acesso (sucesso, código errado, data errada, já
  ativado, sem data de nascimento); login (sucesso, CPF inexistente, PIN errado, bloqueio
  progressivo, conta bloqueada com PIN certo); refresh (rotação, reuso derruba a sessão,
  colaborador inativo); troca de PIN; reset do RH.
- Filtro: token do portal recusado fora do prefixo; token do ERP sem `ROLE_COLLABORATOR` recusado
  no prefixo; sessão revogada recusada.
- `CollaboratorPortalRateLimiterTest`.

### 8.9 Documentação

- `docs/modulos/gestao-de-ponto.md`: seção "Gesint Ponto — acesso do colaborador" com as regras de
  §8.5.

---
### 8.10 Situação

Fase 1 implementada na branch `feat/gesint-ponto-access` (commit `c1fcb8e9`). Notas da implementação:

- Com multiempresa desligado (`gesint.multi-tenant.enabled=false`, como nos testes de integração) o
  portal funciona sem empresa: `/company` não é exigido e a sessão fica no schema `public`.
- `CollaboratorPortalSessionRevokeReason` também tem `COLLABORATOR_INACTIVE`, usado no refresh quando
  o colaborador deixou de estar ativo.
- `pin_hash`, `failed_attempts`, `lock_level`, `locked_until` e `last_login_at` não vão para a trilha
  de auditoria (`@NotAudited`); ficam auditados a conta, o status e `pin_set_at` (quando o PIN foi definido ou apagado).
- No ERP, "Redefinir acesso" fica desabilitado enquanto o acesso está "Aguardando primeiro acesso".


## 9. Fase 2 — API de ponto do portal (`feat/gesint-ponto-attendance-api`)

- Endpoints em `/api/v1/collaborator-portal/me/...`: contexto do dia (escala, batidas de hoje,
  próxima batida), registros por período, bater ponto (multipart com selfie; geolocalização
  conforme configuração da empresa), solicitações de ajuste (listar e criar).
- Reaproveitar `AttendanceRecordService` (`clockForCollaborator`, `createAdjustmentRequest`,
  consultas) recebendo o `collaboratorId` do token. Extrair os métodos que hoje resolvem o
  colaborador por `AppUser` (`resolveCurrentCollaboratorId`) para versões que recebem o id.
- `AttendanceSourceEnum.MOBILE` e `AttendanceOccurrenceOriginEnum.MOBILE` → `COLLABORATOR_PORTAL`,
  com migration que atualiza os registros em `public` e em todos os tenants.
- Notificação de aprovação/recusa de ajuste para o colaborador sem `app_user` (hoje vai para o
  usuário do ERP vinculado). Conferir `SystemNotificationService` e criar o destino por
  colaborador.
- Atualizar `docs/modulos/gestao-de-ponto.md`.

## 10. Fase 3 — telas no site (`feat/gesint-ponto-site`)

- Rotas em `gesint-site/src/app/ponto/**` e handlers de servidor que chamam o `gesint-backend`
  (BFF). Tokens em cookie `httpOnly`, `Secure`, `SameSite=Lax`, separado do cookie do hub.
- Toda chamada ao backend envia `X-Tenant-Slug` e `X-Forwarded-For` com o IP real do colaborador.
- Telas: código da empresa (lembrado no aparelho), login (CPF + PIN com teclado numérico grande),
  primeiro acesso, início (bater ponto com câmera), histórico, ajustes, meus aparelhos, trocar PIN.
- Link "Gesint Ponto" no site.
- Atualizar `.agents/rules/gesint.mdc` (regra 4 do site institucional: o ponto público passa a
  morar no site) e as variáveis de ambiente do `gesint-site` no Coolify.

## 11. Fase 4 — limpeza (`chore/gesint-ponto-legacy-cleanup`)

- Remover `/api/v1/public/ponto` (`PublicPontoController`, `PublicPontoService` e DTOs) e a página
  `(public)/ponto` do `gesint-frontend` (redirecionar para `https://www.gesint.com.br/ponto`).
- Remover `/api/v1/attendance-records/mobile/*`, `/api/v1/notifications/mobile`,
  `AttendanceMobileContextResponseDto`, `AccountMobileAccessSection` e o login do ERP por código da
  empresa em `AuthService` (fluxo do app antigo), se nada mais usar.
- Atualizar o assistente (`ClockAccessCodeAssistant`, base de conhecimento) e os documentos.

## 12. Em aberto

- Envio do código ao colaborador por e-mail ou WhatsApp (na fase 1 a entrega é presencial, com os
  dados exibidos no cadastro do colaborador).
- Ponto sem internet no app futuro: o horário oficial continua sendo o do servidor; batida offline
  entraria como solicitação de ajuste.
