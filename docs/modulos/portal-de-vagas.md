# Portal de Vagas

Vitrine geral de vagas em `www.gesint.com.br/vagas`, com as vagas de todas as empresas que usam o Gesint, e a
conta única do candidato (login com Google), que mostra em um lugar só todas as candidaturas e a etapa de cada uma.

- **Tela**: `gesint-site` (BFF). O site não guarda regra nem dado do candidato; só consome o `gesint-backend`.
- **API e regras**: `gesint-backend`, pacote `br.com.gesint.modules.talent` (`jobboard/` vitrine, `account/` conta,
  `shared/` peças comuns).
- **Candidatura**: é a mesma da página de carreiras da empresa (`CareersSiteService`), gravada no schema da
  empresa dona da vaga.
- Plano, decisões e fases: `docs/analise/plano-portal-de-vagas-2026-12-15.md`.

## Duas vitrines, uma conta

| Onde | Mostra |
|---|---|
| `https://{slug}.gesint.com.br/careers` (ERP) | só as vagas daquela empresa, com o layout dela |
| `https://www.gesint.com.br/vagas` (site) | vagas de todas as empresas, com busca e filtros |

- Os dados de cada candidatura ficam **só no schema da empresa**. Cada empresa é controladora dos dados de quem se
  candidatou a ela (LGPD). O schema `talent` guarda apenas o índice público das vagas, a identidade da conta e os
  vínculos.
- A pré-admissão (documentos, CPF, dados pessoais) continua só no portal da empresa. O Portal de Vagas apenas avisa
  que existe uma pendência e leva para lá.

## Vaga no Portal de Vagas

No cadastro da vaga (RH › Vagas), em publicação:

- **Vagas Gesint** (`job_vacancy.job_board`): marcado por padrão. Desmarcado, a vaga sai do portal e continua na
  página de carreiras da empresa.
- **Confidencial** (`job_vacancy.confidential`): a empresa não aparece em lugar nenhum do portal (nome, logo,
  slug, link da empresa). O aviso de privacidade da candidatura usa a versão `padrao-confidencial-v1`, que diz que
  a empresa se identifica no contato do processo.
- **UF e cidade** (`state_code`, `city_name`): alimentam o filtro de local.

Entra no portal a vaga publicada, com `job_board = true`, de empresa pronta (`READY`), não bloqueada e não inativa.

## Índice (`talent.job_board_listing`)

- Guarda **só campos que já são públicos** na página da vaga. Vaga confidencial não guarda nome, logo nem slug da
  empresa.
- Atualização: `JobBoardIndexTriggers` reindexa a empresa depois do commit de cada alteração de vaga
  (`JobVacancyChangedEvent`), resolvendo a empresa no Admin; e reconcilia todas a cada 10 minutos
  (`gesint.talent.job-board.refresh-ms`). Empresa que deixou de ser elegível some do índice na reconciliação.
- Exclusão física da empresa no Admin (`ClientPurgeService`) apaga as linhas dela em `talent.job_board_listing` e
  `talent.candidate_identity_link`.

## API pública (`/api/v1/public/talent`)

Fora da resolução de tenant (`TenantResolutionFilter` ignora o prefixo). Nenhuma resposta leva id interno
(empresa, vaga, candidato); a vaga é identificada pelo `publicSlug`.

| Rota | Uso |
|---|---|
| `GET /jobs` | busca: `q`, `uf`, `city`, `workModality`, `contractType`, `seniorityLevel`, `salaryMin`, `withSalary`, `postedWithinDays`, `affirmativePcd`, `company`, `sort`, `page`, `size` |
| `GET /jobs/{publicSlug}` | detalhe da vaga, aviso de privacidade e vagas parecidas |
| `POST /jobs/{publicSlug}/applications` | candidatura (multipart), encaminhada ao tenant da vaga |
| `GET /locations` | UFs e cidades com vaga, para o filtro |
| `GET /companies/{companySlug}` e `/logo` | página da empresa no portal (nunca para vaga confidencial) |
| `POST /account/google` | troca o ID token do Google (com o `nonce`) por uma sessão |
| `POST /account/logout` | revoga a sessão |
| `GET /account/me` | nome e e-mail da conta |
| `GET /account/applications` | candidaturas da conta em todas as empresas, com a etapa |

Regras da busca:

- Filtros só por lista fechada (`PRESENCIAL/HIBRIDO/REMOTO`, `CLT/PJ/ESTAGIO/TEMPORARIO/FREELANCER`,
  `JUNIOR/PLENO/SENIOR`, publicada em 1, 3, 7 ou 30 dias, ordem `relevancia/recentes/salario`). Valor fora da
  lista é ignorado, não dá erro.
- Texto livre sem curingas do `LIKE` e comparação sem acento.
- Página de no máximo 50 itens e até a página 200.

## Candidatura

- Mesmo fluxo e mesma validação da página de carreiras: currículo PDF, DOC ou DOCX até 10 MB, conferido pelos
  bytes do arquivo (não pela extensão); ou experiências informadas sem currículo.
- Origem gravada na candidatura: `referral_source = portal-de-vagas-gesint`.
- Limite de 10 candidaturas por IP por hora (`JobBoardApplyRateLimiter`).
- No site: campo isca contra robôs (preenchido, finge sucesso e não grava) e recusa de POST de outra origem.
- **Com conta**: o e-mail da candidatura é sempre o da conta (o backend sobrescreve o que vier no formulário) e o
  vínculo com a empresa é criado logo depois.

## Aviso de nova candidatura no ERP

- Toda candidatura nova (página de carreiras da empresa ou Portal de Vagas) cria a notificação
  `JOB_APPLICATION_RECEIVED` na caixa do RH, na filial da vaga, visível só para quem tem
  `jobvacancyapplication:read`. O clique abre Vagas (o Kanban de cada vaga).
- Tempo real por SSE em `GET /api/v1/notifications/stream` (`NotificationStreamHub`): depois do commit, quem
  pode ver a notificação recebe só o tipo dela; o sino busca o conteúdo pela API de sempre e mostra um aviso na
  tela. Pulsação a cada 25 s, conexão renovada a cada 10 min (permissões conferidas de novo), até 5 abas por
  usuário. O polling de 60 s do sino continua como garantia.
- SSE e não WebSocket: usa o mesmo caminho do assistente (sem configuração de servidor) e o token vai em
  `Authorization`, nunca na URL. As conexões ficam na memória da instância: com mais de uma instância do
  backend, o aviso precisa de um canal compartilhado (ex.: LISTEN/NOTIFY do Postgres).

## Conta do candidato

Tabelas em `talent`: `candidate_identity` (id do Google, e-mail, nome, situação), `candidate_session` e
`candidate_identity_link` (conta ↔ candidato de cada empresa).

- **Login só com Google**, sempre em `www.gesint.com.br/vagas/entrar`. O site faz o fluxo de código com PKCE
  (S256), `state` conferido em tempo constante e `nonce`; o secret do OAuth fica só no servidor do site. O backend
  confere o ID token no Google, exige e-mail verificado, a audiência do nosso Client ID e o mesmo `nonce`.
- Limite de 20 logins por IP a cada 10 minutos.
- **Sessão**: 30 dias, revogável no servidor (`Sair` revoga). Token próprio (`type = talent_session`, principal
  `talent`). Vai do site ao backend no cabeçalho `X-Talent-Session`, **nunca** em `Authorization`: o filtro de JWT
  do ERP só aceita `type = access`, então a sessão do candidato nunca vira acesso de empresa.
- No navegador a sessão é o cookie `httpOnly` `gesint_vagas_sessao` (`SameSite=Lax`, `Secure` em produção). O
  cookie temporário do login (`gesint_vagas_oauth`, 10 min) fica restrito a `/api/vagas/google`.
- O retorno depois do login só aceita caminhos do próprio portal (`/vagas...`); qualquer outro vira
  `/vagas/minhas-candidaturas`.
- **Vínculo com as empresas só pelo e-mail verificado pelo Google**: no login, em todas as empresas prontas; e
  depois de cada candidatura feita com a conta. Candidatura feita antes com o mesmo e-mail aparece; com outro
  e-mail, não.
- A conta guarda só nome, e-mail e o id da conta Google. Excluir a empresa apaga os vínculos com ela; a conta fica,
  porque é do candidato.

### Minhas candidaturas

- Mostra vaga, empresa (ou "Empresa confidencial"), local, data e as etapas Recebida › Triagem › Entrevista ›
  Resultado, com o resultado quando houver.
- Proposta pendente: aviso com link para o portal da empresa (`CandidatePortalTimeline.offerPending`, a mesma regra
  do portal da empresa). Vaga confidencial não tem link.
- Empresa que falhar na consulta é pulada; as outras aparecem.

## Site (BFF)

| Caminho | O que é |
|---|---|
| `/vagas` | busca, filtros e resultados; link "Entrar para acompanhar candidaturas" / "Minhas candidaturas" |
| `/vagas/[slug]` | vaga, JSON-LD `JobPosting`, candidatura. Com conta: formulário com nome e e-mail da conta; já candidatado, a etapa no lugar do formulário e o botão "Ver minha candidatura" |
| `/vagas/empresa/[slug]` | vagas de uma empresa |
| `/vagas/entrar` | login com Google (`noindex`) |
| `/vagas/minhas-candidaturas` | candidaturas da conta (`noindex`) |
| `/api/vagas/[slug]/candidatura` | envia a candidatura ao backend |
| `/api/vagas/google` e `/google/callback` | início e retorno do OAuth |
| `/api/vagas/sair` | encerra a sessão (POST, mesma origem) |

- Código: telas em `src/app/(site)/vagas/**`, componentes em `src/components/job-board/`, visual em classes
  `.jb-*` do `globals.css`, chamadas ao backend em `src/server/job-board/` (só servidor).
- Leituras públicas ficam em cache por 30 s (`JOBS_CACHE`): vaga que vira confidencial ou empresa bloqueada some
  do site nesse prazo. Dados da conta nunca entram em cache.

## Configuração

| App | Variável |
|---|---|
| `gesint-backend` | `GOOGLE_CLIENT_ID` (só confere o token; não usa o secret) |
| `gesint-site` | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `SITE_URL` |

Cliente OAuth "Aplicativo da Web" no Google Cloud, com redirecionamento para
`{SITE_URL}/api/vagas/google/callback` (localhost:3002 e www.gesint.com.br). Enquanto o app do Google estiver em
teste, só os usuários de teste cadastrados conseguem entrar.

## Ainda não

- Fase 3: o portal de carreiras de cada empresa passar a usar a conta única.
- Fase 4: vagas salvas, alertas, baixar meus dados e excluir a conta.
