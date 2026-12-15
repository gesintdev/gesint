package br.com.gesint.modules.talent.jobboard.service;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.core.tenant.AdminClientLookup;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantProvisioningStatus;
import br.com.gesint.modules.careers.page.service.CareersPublicAsset;
import br.com.gesint.modules.careers.site.dto.CareersApplicationRequestDto;
import br.com.gesint.modules.careers.site.dto.CareersApplicationResponseDto;
import br.com.gesint.modules.careers.site.dto.CareersPrivacyDto;
import br.com.gesint.modules.careers.site.service.CareersSiteService;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardCompanyDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardJobDetailDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardJobSummaryDto;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.service.TalentAccountService;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardListing;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardLocationDto;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardSearchCriteria;
import br.com.gesint.modules.talent.jobboard.dto.JobBoardSearchResultDto;
import br.com.gesint.modules.talent.jobboard.exception.JobBoardException;
import br.com.gesint.modules.talent.jobboard.repository.JobBoardListingRepository;

/**
 * Leitura publica do Portal de Vagas e candidatura. A busca le so o indice de plataforma; a pagina da
 * vaga e a candidatura entram na empresa dona da vaga pelo mesmo service da pagina de carreiras.
 */
@Service
public class JobBoardService {

    private static final Logger log = LoggerFactory.getLogger(JobBoardService.class);

    static final int MAX_PAGE_SIZE = 50;
    static final int MAX_PAGE = 200;
    private static final Set<String> MODALITIES = Set.of("PRESENCIAL", "HIBRIDO", "REMOTO");
    private static final Set<String> CONTRACTS = Set.of("CLT", "PJ", "ESTAGIO", "TEMPORARIO", "FREELANCER");
    private static final Set<String> SENIORITIES = Set.of("JUNIOR", "PLENO", "SENIOR");
    private static final Set<Integer> POSTED_WITHIN = Set.of(1, 3, 7, 30);
    private static final Set<String> SORTS = Set.of("relevancia", "recentes", "salario");

    private final JobBoardListingRepository repository;
    private final AdminClientLookup adminClientLookup;
    private final CareersSiteService careersSiteService;
    private final ClientPublicUrl clientPublicUrl;
    private final JobBoardApplyRateLimiter applyRateLimiter;
    private final TalentAccountService accountService;

    public JobBoardService(
            JobBoardListingRepository repository,
            AdminClientLookup adminClientLookup,
            CareersSiteService careersSiteService,
            ClientPublicUrl clientPublicUrl,
            JobBoardApplyRateLimiter applyRateLimiter,
            TalentAccountService accountService) {
        this.repository = repository;
        this.adminClientLookup = adminClientLookup;
        this.careersSiteService = careersSiteService;
        this.clientPublicUrl = clientPublicUrl;
        this.applyRateLimiter = applyRateLimiter;
        this.accountService = accountService;
    }

    public JobBoardSearchResultDto search(JobBoardSearchParams params) {
        JobBoardSearchCriteria criteria = toCriteria(params);
        Map<String, Map<String, Long>> facets = new LinkedHashMap<>();
        facets.put("workModality", repository.facet(criteria, "work_modality"));
        facets.put("contractType", repository.facet(criteria, "contract_type"));
        facets.put("seniorityLevel", repository.facet(criteria, "seniority_level"));
        facets.put("stateCode", repository.facet(criteria, "state_code"));
        return JobBoardSearchResultDto.builder()
                .items(repository.search(criteria).stream().map(JobBoardService::toSummary).toList())
                .page(criteria.page())
                .size(criteria.size())
                .total(repository.count(criteria))
                .facets(facets)
                .build();
    }

    public JobBoardJobDetailDto findJob(String publicSlug) {
        JobBoardListing listing = requireListing(publicSlug);
        TenantContext tenant = requireTenant(listing);
        CareersPrivacyDto privacy =
                TalentTenantScope.call(tenant, () -> careersSiteService.privacyFor(listing.confidential()));
        List<String> titleTerms = JobBoardText.terms(listing.jobTitle());
        List<JobBoardJobSummaryDto> similar = repository
                .similar(listing, titleTerms.isEmpty() ? JobBoardText.normalize(listing.jobTitle()) : titleTerms.get(0), 6)
                .stream()
                .map(JobBoardService::toSummary)
                .toList();
        return JobBoardJobDetailDto.builder()
                .summary(toSummary(listing))
                .department(listing.department())
                .workSchedule(listing.workSchedule())
                .description(listing.description())
                .activities(listing.activities())
                .assignments(listing.assignments())
                .requirements(listing.requirements())
                .benefits(listing.benefits())
                .returnSlaDays(listing.returnSlaDays())
                .expectedCompletionDate(listing.expectedCompletionDate())
                .publishGoogleJobs(listing.publishGoogleJobs())
                .companyCareersUrl(listing.confidential() ? null : careersUrl(listing.tenantSlug()))
                .privacy(privacy)
                .similar(similar)
                .build();
    }

    public JobBoardCompanyDto findCompany(String companySlug) {
        JobBoardListing any = repository
                .findAnyByCompanySlug(normalizeSlug(companySlug))
                .orElseThrow(JobBoardException::companyNotFound);
        return JobBoardCompanyDto.builder()
                .slug(any.companySlug())
                .name(any.companyName())
                .hasLogo(any.companyLogoObjectId() != null)
                .careersUrl(careersUrl(any.tenantSlug()))
                .openJobs(repository.countByCompanySlug(any.companySlug()))
                .build();
    }

    public CareersPublicAsset openCompanyLogo(String companySlug) {
        JobBoardListing any = repository
                .findAnyByCompanySlug(normalizeSlug(companySlug))
                .filter(listing -> listing.companyLogoObjectId() != null)
                .orElseThrow(JobBoardException::companyNotFound);
        TenantContext tenant = requireTenant(any);
        return TalentTenantScope.call(tenant, () -> careersSiteService.openAsset(any.companyLogoObjectId()));
    }

    public List<JobBoardLocationDto> locations() {
        return repository.locations();
    }

    /**
     * Candidatura pelo Portal de Vagas. Com sessao da conta do candidato, o e-mail da candidatura e sempre o
     * da conta (verificado pelo Google) e a candidatura ja aparece em "Minhas candidaturas".
     */
    public CareersApplicationResponseDto apply(
            String publicSlug, CareersApplicationRequestDto request, MultipartFile resume, String session) {
        applyRateLimiter.acquire();
        TalentIdentity identity = session == null || session.isBlank() ? null : accountService.requireIdentity(session);
        JobBoardListing listing = requireListing(publicSlug);
        TenantContext tenant = requireTenant(listing);
        if (identity != null) {
            request.setEmail(identity.email());
        }
        CareersApplicationResponseDto response = TalentTenantScope.call(
                tenant, () -> careersSiteService.apply(listing.vacancySlug(), request, resume, listing.confidential()));
        if (identity != null) {
            try {
                accountService.linkCompany(identity, tenant);
            } catch (RuntimeException ex) {
                // A candidatura ja foi gravada; o vinculo se refaz no proximo login.
                log.warn("Vinculo da conta apos candidatura falhou na empresa {}: {}", tenant.slug(), ex.getMessage());
            }
        }
        return response;
    }

    private JobBoardListing requireListing(String publicSlug) {
        String slug = normalizeSlug(publicSlug);
        if (slug == null) {
            throw JobBoardException.jobNotFound();
        }
        return repository.findByPublicSlug(slug).orElseThrow(JobBoardException::jobNotFound);
    }

    /** Empresa bloqueada, inativa ou removida some do portal na hora, antes da proxima reindexacao. */
    private TenantContext requireTenant(JobBoardListing listing) {
        return adminClientLookup
                .findBySlug(listing.tenantSlug())
                .filter(tenant -> tenant.provisioningStatus() == TenantProvisioningStatus.READY)
                .filter(tenant -> !tenant.accessBlocked() && !tenant.inactive())
                .filter(tenant -> listing.clientId().equals(tenant.clientId()))
                .orElseThrow(JobBoardException::jobNotFound);
    }

    private String careersUrl(String tenantSlug) {
        return clientPublicUrl.appBase(tenantSlug) + "/careers";
    }

    static JobBoardSearchCriteria toCriteria(JobBoardSearchParams params) {
        int size = params.size() == null ? 20 : Math.max(1, Math.min(MAX_PAGE_SIZE, params.size()));
        int page = params.page() == null ? 0 : Math.max(0, Math.min(MAX_PAGE, params.page()));
        String state = params.stateCode() == null ? null : params.stateCode().trim().toUpperCase(Locale.ROOT);
        BigDecimal salaryMin = params.salaryMin() == null || params.salaryMin().signum() <= 0 ? null : params.salaryMin();
        return JobBoardSearchCriteria.builder()
                .terms(JobBoardText.terms(params.q()))
                .stateCode(state != null && state.matches("[A-Z]{2}") ? state : null)
                .city(blankToNull(JobBoardText.normalize(params.city())))
                .workModalities(allowed(params.workModality(), MODALITIES))
                .contractTypes(allowed(params.contractType(), CONTRACTS))
                .seniorityLevels(allowed(params.seniorityLevel(), SENIORITIES))
                .salaryMin(salaryMin)
                .withSalaryOnly(Boolean.TRUE.equals(params.withSalary()))
                .postedWithinDays(params.postedWithinDays() != null && POSTED_WITHIN.contains(params.postedWithinDays()) ? params.postedWithinDays() : null)
                .affirmativePcdOnly(Boolean.TRUE.equals(params.affirmativePcd()))
                .companySlug(normalizeSlug(params.company()))
                .sort(params.sort() != null && SORTS.contains(params.sort()) ? params.sort() : "relevancia")
                .page(page)
                .size(size)
                .build();
    }

    private static List<String> allowed(List<String> values, Set<String> accepted) {
        if (values == null) {
            return List.of();
        }
        return values.stream()
                .filter(value -> value != null)
                .map(value -> value.trim().toUpperCase(Locale.ROOT))
                .filter(accepted::contains)
                .distinct()
                .toList();
    }

    private static String normalizeSlug(String value) {
        if (value == null) {
            return null;
        }
        String slug = value.trim().toLowerCase(Locale.ROOT);
        return slug.matches("[a-z0-9][a-z0-9-]{0,199}") ? slug : null;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    static JobBoardJobSummaryDto toSummary(JobBoardListing listing) {
        return JobBoardJobSummaryDto.builder()
                .publicSlug(listing.publicSlug())
                .jobTitle(listing.jobTitle())
                .confidential(listing.confidential())
                .companyName(listing.confidential() ? null : listing.companyName())
                .companySlug(listing.confidential() ? null : listing.companySlug())
                .companyHasLogo(!listing.confidential() && listing.companyLogoObjectId() != null)
                .cityName(listing.cityName())
                .stateCode(listing.stateCode())
                .locationText(listing.locationText())
                .workModality(listing.workModality())
                .contractType(listing.contractType())
                .seniorityLevel(listing.seniorityLevel())
                .salaryMin(listing.salaryMin())
                .salaryMax(listing.salaryMax())
                .affirmativePcd(listing.affirmativePcd())
                .publishedAt(listing.publishedAt())
                .build();
    }
}
