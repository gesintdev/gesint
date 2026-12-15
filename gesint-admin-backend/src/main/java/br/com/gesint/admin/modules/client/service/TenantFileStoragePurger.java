package br.com.gesint.admin.modules.client.service;

import java.util.UUID;

/**
 * Apaga os arquivos (blobs) do cliente na exclusao fisica. E chamado antes de o schema do tenant
 * cair, enquanto {@code storage_object} ainda lista as chaves dos objetos.
 *
 * <p>Hoje os arquivos ficam no disco do gesint-backend, fora do alcance do Admin, e a implementacao
 * ativa e {@link LocalDiskTenantFileStoragePurger} (nao apaga nada). Com o Cloudflare R2 (ver
 * {@code docs/arquitetura/armazenamento.md}), uma implementacao nova le as chaves em
 * {@code "<schema>".storage_object} e apaga os objetos no bucket. Falha deve lancar excecao: a
 * exclusao inteira volta atras e nada fica orfao.
 */
public interface TenantFileStoragePurger {

    /**
     * @param clientId cliente que esta sendo excluido
     * @param schema schema do tenant que ainda existe no momento da chamada (pode ser {@code public} em dev)
     */
    void purgeTenantFiles(UUID clientId, String schema);
}
