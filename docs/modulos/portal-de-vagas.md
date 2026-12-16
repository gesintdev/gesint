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
- **Só com conta** (site e página de carreiras da empresa): sem login, a vaga mostra "Entrar para se candidatar".
  O e-mail da candidatura é sempre o da conta, que é sempre verificado (Google ou código no e-mail); o backend
  sobrescreve o que vier no formulário. Assim ninguém se candidata com o e-mail de outra pessoa nem cai no cadastro
  de candidato de outra pessoa.
- Site: `POST /api/v1/public/talent/jobs/{slug}/applications` exige `X-Talent-Session`; o vínculo com a empresa
  é criado logo depois.
- Página de carreiras da empresa: `POST /api/v1/candidate-portal/applications/vacancy/{slug}` com o token do
  portal do candidato daquela empresa, que precisa ter o e-mail confirmado (conta antiga só com senha e sem e-mail
  confirmado recebe 403 e entra pela conta Gesint). O antigo `POST /api/v1/public/careers/{slug}/applications`
  responde 401.

## Avisos ao candidato por e-mail

- **Etapa**: cada coluna do Kanban (Configurações › Kanban do processo admissional) tem "Avisar o candidato".
  Quando o card entra numa coluna marcada, o candidato recebe um e-mail com o nome da etapa e o link do portal.
  Não repete o aviso da mesma coluna (`candidate_notified_column_key`). Coluna do sistema (Encerrados) não avisa:
  a reprovação tem o retorno próprio (RN-05).
- Mover o card também atualiza a etapa que o candidato vê: coluna de entrevista vira Entrevista; outra coluna vira
  Triagem. Proposta, contratação, reprovação e desistência seguem os fluxos próprios.
- **Vaga encerrada**: desativar ou excluir a vaga avisa, uma vez só (`vacancy_closed_notified_at`), quem ainda
  estava em andamento (Recebida, Triagem, Entrevista). Quem autorizou o banco de talentos fica nele até a data da
  autorização; quem não autorizou recebe o convite para autorizar no portal. Ninguém entra no banco de talentos
  sem autorização (LGPD). No ERP, a listagem de Vagas tem **Encerrar vaga** (desativa, status "Encerrada") e
  **Reabrir vaga**; vaga com candidatos não pode ser excluída, então encerrar é o caminho normal. Reabrir não
  reenvia o aviso a quem já foi avisado.
- O e-mail nunca leva notas, comentários, nota da IA nem motivo interno. Vaga confidencial não leva o nome nem o
  endereço da empresa: o link vai para "Minhas candidaturas" do site.
- Envio depois do commit, na fila de e-mail (`mailExecutor`); falha de envio fica no log e não trava o Kanban.

## Aviso de nova candidatura no ERP

- Toda candidatura nova (página de carreiras da empresa ou Portal de Vagas) cria a notificação
  `JOB_APPLICATION_RECEIVED` na caixa do RH, na filial da vaga, visível só para quem tem
  `jobvacancyapplication:read`. O clique abre Vagas (o Kanban de cada vaga).
- Tempo real por SSE em `GET /api/v1/notifications/stream` (`NotificationStreamHub`): depois do commit, quem
  pode ver a notificação recebe só o tipo dela; o sino busca o conteúdo pela API de sempre e mostra um balão
  pequeno logo abaixo do header (vale para toda notificação nova): a mais nova por cima, as anteriores empilhadas
  atrás com contador, fecha sozinho em 10 s (espera com o mouse em cima); o clique abre a tela do aviso.
  Pulsação a cada 25 s, conexão renovada a cada 10 min (permissões conferidas de novo), até 5 abas por usuário.
  O polling de 60 s do sino continua como garantia.
- SSE e não WebSocket: usa o mesmo caminho do assistente (sem configuração de servidor) e o token vai em
  `Authorization`, nunca na URL. As conexões ficam na memória da instância: com mais de uma instância do
  backend, o aviso precisa de um canal compartilhado (ex.: LISTEN/NOTIFY do Postgres).

## Conta do candidato

Tabelas em `talent`: `candidate_identity` (e-mail único, nome, id do Google e/ou hash da senha, situação),
`candidate_session`, `candidate_identity_link` (conta ↔ candidato de cada empresa) e `candidate_email_code`
(códigos de confirmação pendentes).

- **Entrar com Google ou com e-mail e senha**, sempre em `www.gesint.com.br/vagas/entrar`. Google e senha com o
  mesmo e-mail são a mesma conta.
- **Criar conta por e-mail** (`/vagas/cadastrar`): nome, e-mail e senha (8 a 72 caracteres, letras e números).
  O backend manda um código de 6 números ao e-mail; a conta só nasce quando o código é confirmado, e já entra.
  Código guardado só com hash (BCrypt), vale 10 minutos e 5 tentativas; reenvio depois de 1 minuto, até 5 códigos
  por hora para o mesmo e-mail. Se o e-mail já tem conta, a resposta é a mesma e o e-mail recebido diz para entrar
  (a tela não revela quais e-mails têm conta).
- **Esqueci minha senha** (`/vagas/senha`): código no e-mail e nova senha; encerra todas as outras sessões.
  Responde igual exista ou não a conta. Conta criada pelo Google também pode ganhar senha por aqui.
- Login por senha com resposta única ("E-mail ou senha incorretos") e o mesmo tempo para e-mail inexistente.
  Limites por IP: 10 envios de código e 30 conferências (login e código) a cada 10 minutos.
- Ações da conta só por `fetch` do próprio site (`/api/vagas/conta/**`, `Origin` obrigatório).
- No Google, o site faz o fluxo de código com PKCE
  (S256), `state` conferido em tempo constante e `nonce`; o secret do OAuth fica só no servidor do site. O backend
  confere o ID token no Google, exige e-mail verificado, a audiência do nosso Client ID e o mesmo `nonce`.
- Limite de 20 logins pelo Google por IP a cada 10 minutos.
- **Sessão**: 30 dias, revogável no servidor (`Sair` revoga). Token próprio (`type = talent_session`, principal
  `talent`). Vai do site ao backend no cabeçalho `X-Talent-Session`, **nunca** em `Authorization`: o filtro de JWT
  do ERP só aceita `type = access`, então a sessão do candidato nunca vira acesso de empresa.
- No navegador a sessão é o cookie `httpOnly` `gesint_vagas_sessao` (`SameSite=Lax`, `Secure` em produção). O
  cookie temporário do login (`gesint_vagas_oauth`, 10 min) fica restrito a `/api/vagas/google`.
- O retorno depois do login só aceita caminhos do próprio portal (`/vagas...`); qualquer outro vira
  `/vagas/minhas-candidaturas`.
- **Vínculo com as empresas só pelo e-mail verificado** (Google ou código): no login, em todas as empresas prontas; e
  depois de cada candidatura feita com a conta. Candidatura feita antes com o mesmo e-mail aparece; com outro
  e-mail, não.
- A conta guarda só nome, e-mail, o id da conta Google e/ou o hash da senha. Excluir a empresa apaga os vínculos com ela; a conta fica,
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
| `/vagas` | topo escuro com título e busca (cargo, cidade e UF), filtros numa linha de botões e vagas em grade (1 a 3 colunas, pela largura da tela) |
| `/vagas/[slug]` | topo com a vaga, salário e o botão de candidatura; abaixo, o conteúdo ao lado do resumo fixo. JSON-LD `JobPosting`, candidatura. Com conta: formulário com nome e e-mail da conta; já candidatado, a etapa no lugar do formulário e o botão "Ver minha candidatura" |
| `/vagas/empresa/[slug]` | vagas de uma empresa |
| `/vagas/entrar`, `/vagas/cadastrar`, `/vagas/senha` | entrar (Google ou e-mail), criar conta e nova senha (`noindex`) |
| `/vagas/minhas-candidaturas` | candidaturas da conta (`noindex`) |
| `/api/vagas/[slug]/candidatura` | envia a candidatura ao backend |
| `/api/vagas/google` e `/google/callback` | início e retorno do OAuth |
| `/api/vagas/sair` | encerra a sessão (POST, mesma origem) |

- Área própria com a carcaça do site: `src/app/vagas/layout.tsx` usa o cabeçalho do site (`SiteHeaderShell`, via
  `JobBoardHeader`) com o menu do portal (Vagas, Minhas candidaturas) e, à direita, Entrar / Criar conta ou o menu
  da conta (`PortalAccountMenu`, o mesmo do Portal do Colaborador). Sem atalho para a Área do cliente e o Portal do
  Colaborador. O logo volta para a página inicial do site; "Vagas" ao lado dele, para `/vagas`. Fundo e rodapé
  são os do site, títulos pelo `PageHeading`, cards brancos de cantos largos e seletores pelo `Listbox` do site. No site, o Portal de Vagas fica no
  "Acessar" do cabeçalho, junto da Área do cliente e do Portal do Colaborador.
- Código: telas em `src/app/vagas/**`, componentes em `src/components/job-board/`, visual em classes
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

## Conta na página de carreiras de cada empresa

- A página da vaga da empresa (`/careers/{slug}`, no ERP) tem o próprio formulário de **entrar**, **criar conta**
  (código de 6 números no e-mail) e **esqueci minha senha**, no visual da empresa. O candidato **não vai ao
  site** para entrar. `/careers/portal/login` e `/careers/portal/register` usam o mesmo formulário
  (`CandidateAccountForm`).
- A conta é a mesma conta Gesint do Portal de Vagas (`talent.candidate_identity`), com as mesmas regras (código
  de 10 minutos, 5 tentativas, limites por IP, resposta igual exista ou não o e-mail). Os e-mails saem com o nome
  da empresa e dizem que a conta é da plataforma Gesint (vale em outras empresas que usam o Gesint).
- API (com a empresa resolvida pelo `TenantResolver`): `POST /api/v1/public/candidate/auth/login`,
  `/signup`, `/signup/resend`, `/signup/confirm`, `/password/forgot`, `/password/reset`. A sessão
  devolvida é a do portal daquela empresa; a conta Gesint fica ligada a ela (as candidaturas aparecem no Portal de
  Vagas). `CandidatePortalAccountService` não roda em transação: a tentativa errada de código precisa ficar
  contada.
- Quem só tinha senha no portal antigo da empresa continua entrando pelo mesmo formulário (mesma mensagem de erro
  para e-mail inexistente e senha errada).
- Google não aparece na página da empresa: cada subdomínio teria de ser cadastrado no Google. Quem criou a conta
  pelo Google cria uma senha em "Esqueci minha senha".
- Na página da empresa o candidato vê **só a vaga do link e a candidatura dele nela** (etapas, retirar, proposta).
  `/careers/portal` virou "Minha conta": proposta pendente, pré-admissão, contato e privacidade (banco de
  talentos). A visão de todas as candidaturas fica no Portal de Vagas do site.
- O e-mail de etapa leva à página da vaga; o de vaga encerrada leva a "Minha conta" (para autorizar o banco de
  talentos). Vaga confidencial leva ao Portal de Vagas do site.
- O login único pelo site (fase 3: código de uso único, `/careers/portal/retorno`) saiu; a tabela
  `talent.candidate_login_handoff` foi removida (`V5`).

## Ainda não

- Fase 4: vagas salvas, alertas, baixar meus dados e excluir a conta.
