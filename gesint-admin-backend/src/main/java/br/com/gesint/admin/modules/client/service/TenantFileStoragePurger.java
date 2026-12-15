package br.com.gesint.admin.modules.client.service;

import java.util.UUID;

/**
 * Apaga os arquivos (blobs) do cliente na exclusao fisica. E chamado antes de o schema do tenant
 * cair, enquanto {@code storage_object} ainda lista as chaves dos objetos.
 *
 * <p>{@code STORAGE_PROVIDER=local}: {@link LocalDiskTenantFileStoragePurger}, que nao apaga nada (o disco e do
 * gesint-backend). {@code STORAGE_PROVIDER=r2}: {@code R2TenantFileStoragePurger}, que le as chaves agora e
 * apaga no bucket depois do commit da exclusao. Ver {@code docs/arquitetura/armazenamento.md}.
 */
public interface TenantFileStoragePurger {

    /**
     * @param clientId cliente que esta sendo excluido
     * @param schema schema do tenant que ainda existe no momento da chamada (pode ser {@code public} em dev)
     */
    void purgeTenantFiles(UUID clientId, String schema);
}
