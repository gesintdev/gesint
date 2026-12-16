# Armazenamento de arquivos

**Status:** integração com o Cloudflare R2 pronta no código, atrás de `STORAGE_PROVIDER=r2`. O padrão continua o disco local, em desenvolvimento e em produção, até o R2 ser ligado no Coolify.

**Relacionado:**

- Código: `gesint-backend` / `br.com.gesint.modules.storage` (`StorageBlobStore`, `R2StorageConfig`)
- Exclusão de cliente: `gesint-admin-backend` / `modules.client.storage.R2TenantFileStoragePurger`
- Volume de produção: [infra/coolify/README.md](../../infra/coolify/README.md) (`/data/storage`)
- Boot: [docs/ops/producao-gesint.md](../ops/producao-gesint.md)

## Como funciona

Metadados ficam no Postgres do tenant, nas tabelas `storage_object` e `storage_object_link`. O contrato dos outros módulos é `IStorageService`: upload, vínculo com a entidade (foto de ponto, ASO, laudo, currículo e demais anexos), download e exclusão. Quem chama storage não escolhe onde o arquivo mora.

O blob passa por `StorageBlobStore`:

| `STORAGE_PROVIDER` | Onde grava | `storage_object` |
| --- | --- | --- |
| `local` (padrão) | `STORAGE_LOCAL_PATH/<chave>` | `local_file_path` preenchido |
| `r2` | bucket `STORAGE_BUCKET` no R2, na `<chave>` | `local_file_path` vazio |

A leitura segue o registro, não a configuração. Objeto com `local_file_path` é lido do disco, mesmo com o R2 ligado. Assim, os arquivos gravados antes da troca continuam abrindo. O volume `/data/storage` continua montado até esses arquivos serem migrados ou ficarem sem uso.

### Chave do objeto

```
<STORAGE_KEY_PREFIX>/<schema do tenant>/<objectId>/<arquivo>
dev/public/3f2c9a.../aso.pdf
prod/tenant_acme/91be02.../selfie.jpg
```

- O primeiro segmento é o ambiente (`dev` ou `prod`). Ele também vai no metadado do objeto (`gesint-env` no R2 e `metadata.environment` no `storage_object`).
- O segundo isola o tenant, no mesmo espírito do schema dedicado. Arquivo de um tenant não entra no prefixo de outro.

## Lixeira

Excluir um anexo (`StorageService.delete`) marca o registro como excluído e move o arquivo para `trash/<chave original>`, no mesmo bucket (ou na mesma pasta do disco local):

```
dev/public/3f2c.../aso.pdf  ->  trash/dev/public/3f2c.../aso.pdf
```

- O R2 não tem "mover": a cópia para `trash/` acontece na transação e o original é apagado depois do commit. Um rollback deixa no máximo uma cópia sobrando na lixeira, nunca perde o arquivo.
- O registro passa a apontar para a chave da lixeira, com `metadata.trashedFrom` e `metadata.trashedAt`. Restaurar é copiar de volta e reativar o registro.
- Anexo substituído por vínculo (`softDeleteLinksByEntityAndRole`) vai para a lixeira quando não sobra nenhum vínculo ativo para o arquivo.
- Foto e logo gravadas direto na entidade (`photoObjectId`, `logoObjectId`) vão para a lixeira quando são trocadas ou removidas, por `releaseReplacedObjectInternal(anterior, atual)`. Antes, o storage confere se nada mais usa o arquivo: nenhum vínculo ativo e nenhum `StorageObjectReferences` (colaborador, admissão e marcação de ponto, por consulta nativa, ou seja, em todas as filiais e com os registros excluídos). A mesma foto costuma estar na admissão e no colaborador; só vai para a lixeira quando sai das duas.
- Logo da página de carreiras: só vai para a lixeira quando sai do rascunho, dos blocos e da versão publicada (salvar, publicar, descartar e tirar do ar). Até lá continua na galeria da página.
- Novo campo que guarda id de arquivo direto na entidade: chamar `releaseReplacedObjectInternal` depois de gravar e criar um `StorageObjectReferences` para ele.
- A lixeira não tem prazo e só é esvaziada à mão: no painel do R2, abrir o bucket, entrar em `trash/` e apagar. Ela ocupa a mesma cota grátis da conta.
- A exclusão física do cliente no Admin varre também `trash/<prefixo>/<schema>/`.

## Ambientes e arquivos de teste

O R2 não tem emulador local com API S3, então o teste usa um bucket real, separado do de produção:

| Bucket | Uso | Prefixo |
| --- | --- | --- |
| `gesint-dev` | desenvolvimento e testes locais | `dev/` |
| `gesint-prod` | produção | `prod/` |

- O backend recusa subir com `STORAGE_KEY_PREFIX` diferente de `prod` apontando para um bucket com `prod` no nome.
- Para apagar o que foi teste, esvazie o bucket `gesint-dev` ou os prefixos `dev/` e `trash/` no painel da Cloudflare (R2 > bucket > selecionar > Delete).
- Excluir no Admin um cliente de desenvolvimento apaga os arquivos dele no bucket.
- Opcional: regra de ciclo de vida no `gesint-dev` (R2 > bucket > Settings > Object lifecycle rules), apagando objetos após N dias.

O plano gratuito do R2 vale para a conta inteira (10 GB armazenados, 1 milhão de operações de escrita e 10 milhões de leitura por mês, sem cobrança de egress). Os dois buckets dividem essa cota.

## Configuração

1. Cloudflare > R2 Object Storage: ativar o R2 no plano gratuito.
2. Criar os buckets `gesint-dev` e `gesint-prod` (localização automática, classe Standard).
3. R2 > Manage API tokens > Create API token: permissão **Object Read & Write**, restrita ao bucket do ambiente. Guardar o Access Key ID e o Secret Access Key: o secret aparece uma vez só.
4. Account ID: na página inicial do R2 (também está na URL do painel).

Variáveis, iguais no `gesint-backend` e no `gesint-admin-backend` (o Admin usa para apagar os arquivos na exclusão física do cliente):

```
STORAGE_PROVIDER=r2
STORAGE_BUCKET=gesint-dev          # produção: gesint-prod
STORAGE_KEY_PREFIX=dev             # produção: prod
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_ENDPOINT=                       # opcional; padrão https://<account-id>.r2.cloudflarestorage.com
```

Em desenvolvimento, ficam em `gesint-backend/.env` e `gesint-admin-backend/.env`, que não vão para o git. Em produção, no Coolify. Na subida, o Client registra `Storage R2 pronto: bucket ..., prefixo .../` ou o erro de acesso.

## Exclusão física de cliente

`R2TenantFileStoragePurger` (ativo com `STORAGE_PROVIDER=r2` no Admin) faz duas coisas:

- Dentro da transação, lê as chaves no `storage_object` do schema.
- Depois do commit, apaga essas chaves e tudo sob `<prefixo>/<schema>/` e `trash/<prefixo>/<schema>/`, para levar também os órfãos e a lixeira.

Falha no R2 depois do commit não desfaz a exclusão. O log registra o prefixo para limpeza manual. Com `STORAGE_PROVIDER=local`, os arquivos ficam no disco do Client e não são apagados.

## Decisão: Cloudflare R2

1. **Sem taxa de egress.** O ERP baixa arquivo o tempo todo: foto de ponto, ASO, laudo, currículo, holerite. No R2, o tráfego de saída para a internet não é cobrado.
2. **API compatível com S3.** O cliente é o SDK S3 da AWS apontado para o endpoint do R2 (região `auto`, checksums só quando exigidos). O serviço contratado é o R2; a Amazon não é o provedor.
3. **A Gesint já opera na Cloudflare** (DNS `*.gesint.com.br` e o Worker do site).

Amazon S3 fica fora do caminho padrão. Só volta a ser opção se esta decisão for reaberta de propósito.
