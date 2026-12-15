package br.com.gesint.admin.modules.client.service;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Armazenamento em disco local do gesint-backend (STORAGE_PROVIDER=local): o Admin nao alcanca esse volume,
 * entao a exclusao fisica nao apaga os arquivos. Com o R2 ativo entra o R2TenantFileStoragePurger.
 */
@Component
@ConditionalOnProperty(prefix = "gesint-admin.storage", name = "provider", havingValue = "local", matchIfMissing = true)
public class LocalDiskTenantFileStoragePurger implements TenantFileStoragePurger {

    private static final Logger log = LoggerFactory.getLogger(LocalDiskTenantFileStoragePurger.class);

    @Override
    public void purgeTenantFiles(UUID clientId, String schema) {
        log.warn(
                "Exclusao do cliente {}: arquivos em disco local do gesint-backend nao foram apagados "
                        + "(STORAGE_PROVIDER=local). Schema: {}",
                clientId,
                schema);
    }
}
