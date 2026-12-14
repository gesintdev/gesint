package br.com.gesint.modules.cfg.access.actingprofile.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Na subida, completa o catalogo da matriz e das filiais que ja existem.
 * Matriz ou filial nova recebe os perfis no proprio cadastro.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class ActingProfilePresetBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ActingProfilePresetBootstrap.class);

    private final ActingProfilePresetSeeder seeder;

    public ActingProfilePresetBootstrap(ActingProfilePresetSeeder seeder) {
        this.seeder = seeder;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            int inserted = seeder.seedAllSchemas();
            if (inserted > 0) {
                log.info("Perfis de atuacao padrao inseridos no start: {}.", inserted);
            }
        } catch (RuntimeException ex) {
            log.error("Seed de perfis de atuacao falhou; a aplicacao segue no ar.", ex);
        }
    }
}
