package br.com.gesint.admin.modules.client.service;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Armazenamento em disco local do gesint-backend: o Admin nao alcanca esse volume, entao a
 * exclusao fisica nao apaga os arquivos. Substituir por uma implementacao do R2 quando ele entrar.
 */
@Component
public class LocalDiskTenantFileStoragePurger implements TenantFileStoragePurger {

    private static final Logger log = LoggerFactory.getLogger(LocalDiskTenantFileStoragePurger.class);

    @Override
    public void purgeTenantFiles(UUID clientId, String schema) {
        log.warn(
                "Exclusao do cliente {}: arquivos em disco local do gesint-backend nao foram apagados "
                        + "(remocao de arquivos entra com o Cloudflare R2). Schema: {}",
                clientId,
                schema);
    }
}
