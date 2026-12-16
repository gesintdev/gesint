package br.com.gesint.modules.talent.jobboard.listener;

import java.util.concurrent.Executor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import br.com.gesint.core.tenant.AdminClientLookup;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.core.tenant.TenantProvisioningStatus;
import br.com.gesint.modules.rh.person.jobvacancy.service.JobVacancyChangedEvent;
import br.com.gesint.modules.talent.config.TalentAsyncConfig;
import br.com.gesint.modules.talent.jobboard.service.JobBoardIndexService;

/**
 * Quando o indice do Portal de Vagas e atualizado:
 * <ul>
 *   <li>depois do commit de qualquer alteracao de vaga, so a empresa dona (em segundo plano);</li>
 *   <li>a cada 10 minutos, todas as empresas: cobre mudanca de salario/logo na pagina de carreiras,
 *       vaga que expirou, empresa bloqueada e qualquer caminho que nao publique o evento.</li>
 * </ul>
 */
@Component
public class JobBoardIndexTriggers {

    private static final Logger log = LoggerFactory.getLogger(JobBoardIndexTriggers.class);

    private final JobBoardIndexService indexService;
    private final Executor executor;
    private final AdminClientLookup adminClientLookup;

    public JobBoardIndexTriggers(
            JobBoardIndexService indexService,
            @Qualifier(TalentAsyncConfig.EXECUTOR) Executor executor,
            AdminClientLookup adminClientLookup) {
        this.indexService = indexService;
        this.executor = executor;
        this.adminClientLookup = adminClientLookup;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onVacancyChanged(JobVacancyChangedEvent event) {
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        if (tenant == null || tenant.clientId() == null) {
            return;
        }
        executor.execute(() -> {
            try {
                // O indice usa sempre a empresa como esta no Admin. O tenant sintetico do localhost
                // (dev-public) nao existe la, e empresa bloqueada ou nao pronta sai do portal: nesses
                // casos reconcilia todas as empresas prontas.
                adminClientLookup
                        .findByClientId(tenant.clientId())
                        .filter(found -> found.provisioningStatus() == TenantProvisioningStatus.READY)
                        .filter(found -> !found.accessBlocked() && !found.inactive())
                        .ifPresentOrElse(indexService::reindex, indexService::reindexAll);
            } catch (RuntimeException ex) {
                log.warn("Indice do Portal de Vagas falhou no tenant {}: {}", tenant.slug(), ex.getMessage());
            }
        });
    }

    @Scheduled(
            initialDelayString = "${gesint.talent.job-board.initial-delay-ms:30000}",
            fixedDelayString = "${gesint.talent.job-board.refresh-ms:600000}")
    public void reconcile() {
        indexService.reindexAll();
    }
}
