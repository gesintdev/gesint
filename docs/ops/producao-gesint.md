# Produção Gesint — runbook de primeiro boot

## Domínios

Regra de endereço:

- `www.gesint.com.br` e `gesint.com.br` (domínio cru) são o site da Gesint. Não são tenant e não abrem o ERP.
- O site é um app separado (`gesint-site/`, Application própria no Coolify). Não faz parte do `gesint-frontend`.
- O endereço de cada cliente é o subdomínio da licença: `https://{slug}.gesint.com.br`.
- Enquanto `gesint-site` não existir, `www` e o apex respondem 404 com `noindex` (Worker `gesint-site-placeholder` na Cloudflare). O registro de `www` é específico e fica na frente do wildcard.

| Host | Serviço |
|------|---------|
| `www.gesint.com.br` e `gesint.com.br` | Site da Gesint (`gesint-site`, ainda não publicado) |
| `app.gesint.com.br` | Client frontend |
| `{slug}.gesint.com.br` | ERP do cliente (wildcard DNS `*.gesint.com.br`) |
| `admin.gesint.com.br` | Admin frontend |
| `api.gesint.com.br` | Client backend |
| `admin-api.gesint.com.br` | Admin backend |

### IP do visitante (limites de tentativa)

Só o site (`www` e o domínio cru) passa pelo proxy da Cloudflare (nuvem laranja). Os outros hosts vão direto ao
Traefik do Coolify. Os limites de tentativa (login, Portal do Colaborador, Conta Gesint) contam por IP, e o IP sai assim:

- Backends (`ClientAddressResolver`) e apps Next (`client-ip.ts`): vale o **último** endereço de `X-Forwarded-For`
  que não é da rede interna. Os da esquerda vêm do próprio cliente e podem ser forjados; o último é posto pelo Traefik.
- Atrás da Cloudflare, esse último endereço é um servidor dela: só então vale o `CF-Connecting-IP`. As faixas da
  Cloudflare ficam em `client-ip.ts` (fonte: https://www.cloudflare.com/ips-v4 e /ips-v6).
- Os apps Next chamam o backend pela rede interna (`API_INTERNAL_URL` no ERP e no site, `ADMIN_API_INTERNAL_URL` no
  Admin). Pela URL pública o pedido volta pelo Traefik, e o backend pode ver o próprio servidor como visitante.
- Um app Next novo atrás da Cloudflare já funciona. Pôr `api` ou `admin-api` atrás dela exige a mesma checagem
  da Cloudflare nos backends (hoje eles só olham o Traefik). Ao trocar de proxy, revisar esta regra.

### Rotas internas (Admin → Client)

`/api/v1/internal/**` no gesint-backend recebe os eventos do Admin (sistemas contratados mudaram). Só atende quem chega
**direto pela rede interna**: endereço interno e sem cabeçalho de proxy (`X-Forwarded-For`, `X-Real-IP`, `Forwarded`,
`CF-Connecting-IP`). Pelo domínio público o Traefik sempre põe `X-Forwarded-For`, então a resposta é 404.

- `GESINT_HR_BASE_URL` do gesint-admin-backend precisa ser a URL interna (`http://<uuid-do-gesint-backend>:8081`).
  Com `https://api...` o Admin avisa no log ao subir e os eventos ficam parados no outbox.
- O segredo `GESINT_INTERNAL_EVENT_SECRET` continua exigido e é comparado em tempo constante.

## Ordem de boot

1. Postgres vazio (volume novo).
2. Subir **gesint-backend** (Flyway `public` + `gesint_types`: V1 schema + V2 catalog).
3. Subir **gesint-admin-backend** (Flyway `admin`: V1 schema + V2 catalog).
4. Frontends (rebuild com `NEXT_PUBLIC_*` dos hosts acima).

## Ordem de deploy no Coolify

Push em `main` dispara o deploy. Um commit de release pode rebuildar um app mesmo sem mudança de código nele.

A VPS não aguenta Maven e Next ao mesmo tempo. O build do backend morre em `RUN mvn -q -B -DskipTests package` com exit 255 e sem erro de compilação. A versão Running permanece a anterior.

Um Application por vez. O próximo só começa quando o anterior está Success e healthy:

1. `gesint-backend` (`https://api.gesint.com.br`)
2. `gesint-admin-backend` (`https://admin-api.gesint.com.br`)
3. `gesint-frontend` (`https://app.gesint.com.br`)
4. `gesint-admin-frontend` (`https://admin.gesint.com.br`)
5. `gesint-site` (`https://www.gesint.com.br`)

Se o backend falhou porque o frontend ainda compilava, espere o frontend ficar Success e republica só o backend. O healthcheck Java tem start-period de 300s; o deploy só terminou com Success e o commit em Running igual ao push. `https://api.gesint.com.br/actuator/health` deve responder `UP`.

## Schema `public`

- **DEV:** template + login de negócio (`GESINT_PUBLIC_LOGIN_ENABLED=true`), usuário `admGesint`.
- **PROD:** apenas template DDL (`public-login-enabled: false`). Clientes comerciais usam `tenant_*`.

Usuário DEV: `admGesint` / e-mail `flavio.henrique.dev@gmail.com`.  
Edição exclusiva: Admin → Configurações → **Ambiente de desenvolvimento**.

## Segredos a gerar (não copiar do lab)

- `JWT_SECRET`, `NEXTAUTH_SECRET` / `AUTH_SECRET`
- `GESINT_INTERNAL_EVENT_SECRET`, `GESINT_SECRET_ENCRYPTION_KEY`
- `POSTGRES_PASSWORD`, `GESINT_PLATFORM_ADMIN_PASSWORD` (prod)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
- `LLM_API_KEY`
- SMTP no Admin UI após o deploy

## Onboarding de cliente novo

1. Admin → Clientes → cadastro (comprador/CEO).
2. Config. do Ambiente → provisionar schema `tenant_{slug}`.
3. Aba Usuários → criar usuário: o Admin mostra o código de primeiro acesso (6 números, vale 7 dias) e o envia por e-mail.
4. CEO abre o link do e-mail (`https://{slug}.gesint.com.br/definir-senha?email=…`), digita o código e define a senha. Código vencido: "Reenviar código" na mesma tela.

## Arquivos

Uploads ficam no volume do Client backend (`STORAGE_LOCAL_PATH=/data/storage`). Com `STORAGE_PROVIDER=r2` (e as variáveis `R2_*`), os arquivos novos vão para o Cloudflare R2; os antigos seguem lidos do volume. Ver `docs/arquitetura/armazenamento.md`.
