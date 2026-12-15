# Plano — Portal de Vagas e conta única do candidato

Data: 2026-12-15 · Status: **aprovado** · Fases 1 e 2 implementadas e validadas no localhost (regras em `docs/modulos/portal-de-vagas.md`) · Fase 3 não iniciada

Este documento é a fonte de verdade do Portal de Vagas do `gesint-site` e da conta única do candidato.
Quem for implementar uma fase lê o documento inteiro antes, segue as decisões fechadas sem reabri-las
e mantém as regras gerais do repositório (`AGENTS.md` e `.agents/rules/*.mdc`). Depois de pronto, as
regras que valem ficam em `docs/modulos/portal-de-vagas.md`.

---

## 1. Objetivo

Duas vitrines, uma conta:

| Onde | O que mostra | Layout |
|---|---|---|
| **Página de carreiras da empresa** — `https://{slug}.gesint.com.br/careers` (ERP, já existe) | só as vagas daquela empresa e, para o candidato logado, só as candidaturas nela | o configurado pela empresa no editor |
| **Portal de Vagas** — `https://www.gesint.com.br/vagas` (`gesint-site`, novo) | vagas de todas as empresas que usam o Gesint, busca e filtros; para o candidato logado, todas as candidaturas dele | o do site |

O candidato tem **uma conta Gesint** (login com Google) que vale nas duas vitrines. O login acontece
sempre num lugar só: `www.gesint.com.br/vagas/entrar`.

A candidatura (envio do currículo, experiências, consentimento) **já existe** e é reaproveitada: o
Portal de Vagas envia para a mesma rota do ERP da empresa dona da vaga.

---

## 2. Decisões fechadas (respostas do usuário em 2026-12-15)

| # | Decisão |
|---|---|
| D1 | A página de carreiras de cada empresa continua no ERP, com o layout dela e só os dados dela. O Portal de Vagas no site é outra vitrine, geral. |
| D2 | Login do candidato centralizado em um lugar só e uma conta única para todas as empresas. |
| D3 | Toda vaga publicada entra no Portal de Vagas por padrão. O cadastro da vaga ganha o canal **Vagas Gesint**, marcado de início; o RH desmarca para tirar. A vaga também pode ser **confidencial** (a empresa não aparece). |
| D4 | Os dados de cada candidatura continuam só no schema da empresa. Cada empresa segue controladora dos dados do candidato que se candidatou a ela (LGPD). A conta global guarda só identidade e vínculos. |
| D5 | A pré-admissão (documentos, CPF, dados pessoais) é da empresa: continua só no portal da empresa, no ERP. O Portal de Vagas mostra que existe uma pendência e leva para lá. |

---

## 3. O que já existe (reaproveitar)

- `gesint-backend`, `modules/careers`:
  - `site/` — `GET /api/v1/public/careers` (página + vagas), `GET /{slug}` (vaga), `POST /{slug}/applications`
    (candidatura multipart). Tenant pelo host / `X-Tenant-Slug`.
  - `candidateportal/` — conta `candidate_account` **por tenant**, login e-mail/senha e Google (ID token),
    `/me`, candidaturas, linha do tempo (`CandidatePortalTimeline`), desistir, proposta, pré-admissão.
  - `integration/` — `CareersPlatformGateway` / `CareersVacancy` (vaga pública já com modalidade, contrato,
    senioridade, faixa salarial, local, data de publicação).
- `rh/person/jobvacancy` — `JobVacancy` com `workModality` (PRESENCIAL, HIBRIDO, REMOTO), `contractType`
  (CLT, PJ, ESTAGIO, TEMPORARIO, FREELANCER), `seniorityLevel`, `salary`/`salaryMax`, `affirmativePcd`,
  `candidateReturnSlaBusinessDays`, `publishGoogleJobs`, `targetBoards`.
- `gesint-frontend`, `modules/careers` — página da empresa, página da vaga, portal do candidato.
- `gesint-site` — padrão BFF do Portal do Colaborador: telas leem por um `data.ts` só de servidor, ações por
  Route Handlers em `src/app/api/**`, sessão em cookies `httpOnly`.

---

## 4. Arquitetura

### 4.1 Schema de plataforma `talent` (padrão novo — justificativa)

Hoje todo dado do `gesint-backend` vive no schema de um cliente. A conta única do candidato e o índice
de vagas de todas as empresas **não pertencem a nenhum cliente**, então não cabem num schema de tenant.

- Schema novo `talent`, no mesmo banco, **dono: `gesint-backend`**, com um Flyway próprio
  (`db/talent`, histórico em `talent.flyway_schema_history`), no mesmo modelo do schema `site` do `gesint-site`.
- Entra na lista de schemas que nunca são tenant (backend, Admin e `NON_TENANT_SCHEMAS` do site).
- Não entra no catálogo de tabelas de tenant nem no sync de schema.

Tabelas:

| Tabela | Conteúdo | Dado pessoal |
|---|---|---|
| `candidate_identity` | id, e-mail normalizado, `google_sub` (único), nome, criado em, último acesso, situação, pedido de exclusão | e-mail e nome |
| `candidate_tenant_link` | identity → (client_id, `candidate_account.id` do tenant), criado em | não |
| `job_board_listing` | cópia **só dos campos públicos** da vaga, empresa (ou "Confidencial"), cidade/UF, filtros, `tsvector` de busca, publicada em, expira em | não |
| `candidate_saved_job` | vagas salvas pelo candidato | não |
| `candidate_job_alert` | alertas de vaga (busca salva + frequência) | não |
| `candidate_login_handoff` | código de uso único para levar o login do site ao portal da empresa | não |

O índice `job_board_listing` é atualizado quando a vaga é publicada, alterada, despublicada ou fechada
(evento após commit), mais uma reconciliação periódica sobre `findAllReadyTenants()`. A busca nunca
varre os schemas dos clientes em tempo de requisição.

### 4.2 Login centralizado

- Login com Google pelo fluxo **authorization code + PKCE, no servidor** (`gesint-site` → Google →
  `gesint-site`), com `state` e `nonce`. O ID token é validado no `gesint-backend` (assinatura, `aud`, `iss`,
  `exp`, `email_verified`).
- Um único redirect autorizado no Google: `https://www.gesint.com.br/api/vagas/google/callback` (em dev,
  `http://localhost:3002/...`). Os subdomínios das empresas **não** precisam ser cadastrados no Google.
- **Portal da empresa**: o botão "Entrar" leva para `www.gesint.com.br/vagas/entrar?empresa={slug}`.
  Depois do login, o site gera um **código de uso único** (60 s, preso ao tenant) e redireciona para
  `https://{slug}.gesint.com.br/careers/portal/retorno?code=...`. O ERP troca o código no backend por um
  token de candidato daquele tenant. O destino só pode ser um tenant ativo conhecido (sem open redirect).
- Login por e-mail e senha do candidato: mantido só enquanto houver contas antigas; novas contas são pelo Google.
- Contas por tenant que já existem são vinculadas à identidade no primeiro login com o mesmo e-mail verificado.

### 4.3 Tokens e sessão

- Token de **identidade** (`ROLE_CANDIDATE_IDENTITY`): vale só em `/api/v1/talent/**` (Portal de Vagas).
- Token de **candidato do tenant** (`ROLE_CANDIDATE`, já existe): vale só em `/api/v1/candidate-portal/**` do tenant.
- No site, os tokens ficam em cookies `httpOnly`, `Secure`, `SameSite=Lax`, nunca no JavaScript; o navegador
  só fala com o `gesint-site`.

### 4.4 Candidatura pelo Portal de Vagas

O site chama a rota de candidatura do tenant dono da vaga (`POST /api/v1/public/careers/{slug}/applications`
com `X-Tenant-Slug`), com o token de identidade. O backend cria ou reaproveita a `candidate_account` do tenant
e grava o vínculo em `candidate_tenant_link`. Regra, validação e IA de currículo continuam as mesmas.

### 4.5 "Minhas candidaturas" no Portal de Vagas

`GET /api/v1/talent/applications` percorre **só os vínculos do candidato** (`candidate_tenant_link`) e, em
cada tenant, chama o mesmo service da linha do tempo (`CandidatePortalService`). Volta: empresa, vaga,
etapa atual, linha do tempo, se há proposta ou pré-admissão pendente (com link para o portal da empresa).
Nunca volta nota da IA, parecer de entrevista, comentário interno nem outros candidatos.

---

## 5. Portal de Vagas no site — telas

Rotas em `gesint-site/src/app/vagas/**`, componentes em `src/components/job-board/`, classes `.jb-*` sobre
os tokens do site; dados por `src/job-board/data.ts` (só servidor) e ações por `src/app/api/vagas/**`.

| Rota | Conteúdo |
|---|---|
| `/vagas` | busca (cargo ou palavra-chave + cidade/UF), filtros, lista paginada, ordenação |
| `/vagas/{empresa}/{vaga}` | página da vaga, candidatura, compartilhar, vagas parecidas, JSON-LD `JobPosting` |
| `/vagas/empresa/{slug}` | vagas daquela empresa no layout do site (link para a página de carreiras da empresa) |
| `/vagas/entrar` | login com Google (e retorno ao portal da empresa quando vier de lá) |
| `/vagas/minhas-candidaturas` | todas as candidaturas, etapa e linha do tempo |
| `/vagas/salvas` | vagas salvas |
| `/vagas/alertas` | alertas de vaga por e-mail |
| `/vagas/conta` | dados da conta, consentimentos, baixar meus dados, excluir conta |

### Filtros (referência: LinkedIn, Indeed, Gupy, Catho, InfoJobs, Glassdoor)

- cargo / palavra-chave (título, descrição, requisitos; busca sem acento);
- local: cidade e UF; "remoto" ignora o local;
- modelo de trabalho: presencial, híbrido, remoto;
- tipo de contrato: CLT, PJ, estágio, temporário, freelancer;
- senioridade: júnior, pleno, sênior;
- faixa salarial (mínimo) e "só com salário informado";
- data de publicação: últimas 24 h, 3 dias, 7 dias, 30 dias;
- vaga afirmativa PcD;
- empresa;
- ordenação: mais relevantes, mais recentes, maior salário.

Os filtros ficam na URL (`/vagas?q=analista&uf=GO&modelo=remoto`): dá para compartilhar e o Google indexa.
A URL nunca leva dado pessoal.

### Extras do benchmark

- **Vagas salvas** e **alertas por e-mail** (diário ou semanal, com descadastro em um clique).
- **Candidatura rápida**: com conta, reaproveita o último currículo e as experiências; o candidato revisa antes.
- **Andamento claro**: etapa atual, data da última atualização e o prazo de retorno da empresa
  (`candidateReturnSlaBusinessDays`: "a empresa costuma responder em até 5 dias úteis").
- **Já me candidatei**: a lista e a página da vaga mostram o selo quando o candidato já se candidatou.
- **Vagas parecidas** e **outras vagas da empresa** na página da vaga.
- **SEO**: JSON-LD `JobPosting` (Google for Jobs) respeitando `publishGoogleJobs`, `sitemap.xml` das vagas,
  URL canônica, Open Graph para compartilhar.
- **Acessibilidade**: navegação por teclado, contraste nos dois temas, texto simples.
- **Vaga encerrada**: a página continua no ar com "vaga encerrada" e vagas parecidas (não vira 404 de cara).

---

## 6. Segurança e LGPD

- **Minimização**: `job_board_listing` só tem campos que já são públicos na página da vaga. Nada de
  recrutador, entrevistadores, requisição, centro de custo, candidatos, notas ou IDs internos (a URL usa slugs).
- **Confidencial**: vaga confidencial não guarda nem devolve nome, logo, CNPJ ou slug da empresa.
- **Isolamento**: o id do candidato sai sempre do token; nenhuma rota aceita id de candidato ou de conta na
  requisição. "Minhas candidaturas" só lê tenants com vínculo do próprio candidato.
- **Controlador por empresa**: a candidatura só existe no schema da empresa; o consentimento é por empresa e por
  candidatura (o texto de privacidade da empresa é mostrado antes de enviar).
- **Direitos do titular** (LGPD art. 18): baixar meus dados (identidade + lista de candidaturas) e excluir conta.
  Excluir a conta apaga identidade, vínculos, vagas salvas e alertas; cada empresa é avisada para tratar a
  candidatura conforme a política dela.
- **Sessão**: cookies `httpOnly`/`Secure`/`SameSite=Lax`; refresh rotativo; sair derruba a sessão no backend.
- **CSRF**: toda ação do site é `POST` com checagem de `Origin`; `GET` nunca altera nada.
- **Abuso**: limite por IP e por conta no login, na candidatura, nos alertas e na busca; honeypot no formulário;
  arquivo de currículo com tipo e tamanho verificados pelo conteúdo (PDF/DOCX), nunca servido de volta como página.
- **Enumeração**: respostas iguais para "conta não existe" e "senha errada"; slugs de vaga não sequenciais.
- **Cabeçalhos**: CSP sem `unsafe-eval`, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Logs**: sem e-mail, nome, CPF, currículo ou token; só ids e correlação.
- **Open redirect**: o retorno do login só vai para tenant ativo conhecido, montado no servidor.

---

## 7. Fases

| Fase | Entrega | Depende de |
|---|---|---|
| **1. Vitrine** | schema `talent`, `job_board_listing` + sincronização, canal "Vagas Gesint" e "confidencial" na vaga, `/vagas` com busca e filtros, página da vaga, empresa, SEO, candidatura anônima (como hoje) | — |
| **2. Conta única** | `candidate_identity`, login Google centralizado (código + PKCE), vínculo das contas antigas, "Minhas candidaturas" e andamento, selo "já me candidatei", candidatura com conta | Client ID do Google |
| **3. Portal da empresa no login único** | botão Entrar do portal da empresa vai para o site, código de uso único, retorno ao ERP; login antigo por senha só para contas existentes | Fase 2 |
| **4. Engajamento e LGPD** | vagas salvas, alertas por e-mail, baixar meus dados, excluir conta | Fase 2 |

Validação de cada fase: testes de backend, typecheck/lint, e no navegador em light e dark, com vaga fake no
localhost para a listagem e a candidatura.

---

## 8. O que depende do usuário

- **Fase 2**: criar no Google Cloud um **OAuth Client ID (aplicação web)** e cadastrar os redirects
  `http://localhost:3002/api/vagas/google/callback` e `https://www.gesint.com.br/api/vagas/google/callback`.
  O Client ID e o secret vão para o `.env` (nunca no repositório).
- **Deploy**: o schema `talent` é criado pelo `gesint-backend` na subida; a ordem de deploy no Coolify não muda.

## Notas de implementação

- **Fase 1**: índice em `talent.job_board_listing`, atualizado depois do commit de cada vaga (empresa resolvida
  no Admin; o tenant sintético `dev-public` reconcilia tudo) e reconciliado a cada 10 minutos. O site guarda as
  leituras por 30 s (`JOBS_CACHE`): vaga que vira confidencial ou empresa bloqueada some do site nesse prazo.
- **Fase 2**: `talent.candidate_identity`, `candidate_session` (sessão revogável, 30 dias) e
  `candidate_identity_link`. O site faz o login com Google (código + PKCE + `state` + `nonce`, secret só no
  servidor) e o backend confere o ID token, inclusive o nonce. A sessão vai do site ao backend no cabeçalho
  `X-Talent-Session`, nunca em `Authorization`. O vínculo com cada empresa nasce só pelo e-mail verificado pelo
  Google (no login, em todas as empresas prontas; e depois de cada candidatura com a conta). O mesmo Client ID
  fica no site (`GOOGLE_OAUTH_CLIENT_ID`) e no backend (`GOOGLE_CLIENT_ID`).
