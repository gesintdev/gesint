package br.com.gesint.modules.talent.config;

import java.util.concurrent.Executor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Fila da reindexacao do Portal de Vagas apos salvar uma vaga. Uma thread basta: cada tarefa ja
 * leva a empresa (nao depende do contexto da thread que salvou).
 */
@Configuration
public class TalentAsyncConfig {

    public static final String EXECUTOR = "talentIndexExecutor";

    @Bean(name = EXECUTOR)
    public Executor talentIndexExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(200);
        executor.setThreadNamePrefix("talent-index-");
        executor.initialize();
        return executor;
    }
}
