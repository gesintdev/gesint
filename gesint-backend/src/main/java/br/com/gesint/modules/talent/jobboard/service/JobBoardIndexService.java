package br.com.gesint.modules.talent.jobboard.service;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import br.com.gesint.core.tenant.AdminClientLookup;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.modules.careers.integration.CareersVacancy;
import br.com.gesint.modules.careers.site.service.CareersBoardSnapshot;
import br.com.gesint.modules.careers.site.service.CareersSiteService;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardListing;
import br.com.gesint.modules.talent.jobboard.repository.JobBoardListingRepository;

/**
 * Mantem {@code talent.job_board_listing}: o indice do Portal de Vagas. Le cada empresa pelo mesmo
 * service da pagina de carreiras (so vaga publicada, salario conforme a empresa) e grava so o que
 * ja e publico. A busca nunca varre os schemas das empresas.
 */
@Service
public class JobBoardIndexService {

    private static final Logger log = LoggerFactory.getLogger(JobBoardIndexService.class);
    private static final String SLUG_ALPHABET = "abcdefghijkmnopqrstuvwxyz23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AdminClientLookup adminClientLookup;
    private final CareersSiteService careersSiteService;
    private final JobBoardListingRepository repository;

    public JobBoardIndexService(
            AdminClientLookup adminClientLookup,
            CareersSiteService careersSiteService,
            JobBoardListingRepository repository) {
        this.adminClientLookup = adminClientLookup;
        this.careersSiteService = careersSiteService;
        this.repository = repository;
    }

    /** Reconstroi o indice de todas as empresas liberadas e tira as que deixaram de estar. */
    public void reindexAll() {
        List<TenantContext> tenants = adminClientLookup.findAllReadyTenants();
        List<UUID> indexed = new ArrayList<>();
        for (TenantContext tenant : tenants) {
            if (tenant.clientId() == null) {
                continue;
            }
            try {
                reindex(tenant);
                indexed.add(tenant.clientId());
            } catch (RuntimeException ex) {
                // Empresa com falha mantem o que ja estava no indice ate a proxima rodada.
                indexed.add(tenant.clientId());
                log.warn("Indice do Portal de Vagas falhou no tenant {}: {}", tenant.slug(), ex.getMessage());
            }
        }
        repository.deleteClientsNotIn(indexed);
    }

    /** Reindexa uma empresa. Chamar fora de transacao: a leitura abre conexao no schema dela. */
    public void reindex(TenantContext tenant) {
        CareersBoardSnapshot snapshot = TalentTenantScope.call(tenant, careersSiteService::boardSnapshot);
        List<UUID> keep = new ArrayList<>();
        for (CareersVacancy vacancy : snapshot.vacancies()) {
            repository.upsert(toListing(tenant, snapshot, vacancy));
            keep.add(vacancy.getId());
        }
        repository.deleteClientExcept(tenant.clientId(), keep);
    }

    private JobBoardListing toListing(TenantContext tenant, CareersBoardSnapshot snapshot, CareersVacancy vacancy) {
        boolean confidential = vacancy.isConfidential();
        String publicSlug = repository
                .findPublicSlug(tenant.clientId(), vacancy.getId())
                .orElseGet(() -> newPublicSlug(vacancy));
        BigDecimal salaryMin = snapshot.showSalary() ? vacancy.getSalary() : null;
        BigDecimal salaryMax = snapshot.showSalary() ? vacancy.getSalaryMax() : null;
        String companyName = confidential ? null : snapshot.companyName();
        return JobBoardListing.builder()
                .publicSlug(publicSlug)
                .clientId(tenant.clientId())
                .tenantSlug(tenant.slug())
                .vacancyId(vacancy.getId())
                .vacancySlug(vacancy.getSlug())
                .confidential(confidential)
                .companyName(companyName)
                .companySlug(confidential ? null : tenant.slug())
                .companyLogoObjectId(confidential ? null : snapshot.logoObjectId())
                .jobTitle(vacancy.getJobTitle())
                .department(vacancy.getDepartment())
                .locationText(vacancy.getLocation())
                .cityName(vacancy.getCityName())
                .stateCode(vacancy.getStateCode())
                .workModality(vacancy.getWorkModality())
                .contractType(vacancy.getContractType())
                .seniorityLevel(vacancy.getSeniorityLevel())
                .workSchedule(vacancy.getWorkSchedule())
                .salaryMin(salaryMin)
                .salaryMax(salaryMax)
                .affirmativePcd(vacancy.isAffirmativePcd())
                .publishGoogleJobs(!Boolean.FALSE.equals(vacancy.getPublishGoogleJobs()))
                .returnSlaDays(vacancy.getCandidateReturnSlaBusinessDays())
                .description(vacancy.getDescription())
                .activities(vacancy.getActivities())
                .assignments(vacancy.getAssignments())
                .requirements(vacancy.getRequirements())
                .benefits(vacancy.getBenefits())
                .publishedAt(vacancy.getPublishedAt())
                .expectedCompletionDate(vacancy.getExpectedCompletionDate())
                .searchText(JobBoardText.searchable(
                        vacancy.getJobTitle(),
                        vacancy.getDepartment(),
                        vacancy.getDescription(),
                        vacancy.getActivities(),
                        vacancy.getAssignments(),
                        vacancy.getRequirements(),
                        vacancy.getBenefits(),
                        vacancy.getCityName(),
                        vacancy.getLocation(),
                        companyName))
                .build();
    }

    /** Slug publico: o da vaga + sufixo aleatorio (nao sequencial, nao revela a empresa). */
    private static String newPublicSlug(CareersVacancy vacancy) {
        StringBuilder suffix = new StringBuilder(6);
        for (int i = 0; i < 6; i++) {
            suffix.append(SLUG_ALPHABET.charAt(RANDOM.nextInt(SLUG_ALPHABET.length())));
        }
        String base = JobBoardText.slug(vacancy.getJobTitle());
        return (base.isEmpty() ? "vaga" : base) + "-" + suffix;
    }
}
