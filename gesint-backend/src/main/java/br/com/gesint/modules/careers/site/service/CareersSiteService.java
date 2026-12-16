package br.com.gesint.modules.careers.site.service;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.modules.careers.integration.CareersApplicationCommand;
import br.com.gesint.modules.careers.integration.CareersExperience;
import br.com.gesint.modules.careers.integration.CareersPlatformGateway;
import br.com.gesint.modules.careers.integration.CareersVacancy;
import br.com.gesint.modules.careers.page.dto.CareersBlockDto;
import br.com.gesint.modules.careers.page.dto.CareersPageSnapshotDto;
import br.com.gesint.modules.careers.page.dto.CareersThemeDto;
import br.com.gesint.modules.careers.page.lib.CareersDefaultBlocks;
import br.com.gesint.modules.careers.page.lib.CareersPrivacyNotice;
import br.com.gesint.modules.careers.page.service.CareersPageService;
import br.com.gesint.modules.careers.page.service.CareersPublicAsset;
import br.com.gesint.modules.careers.site.dto.CareersApplicationRequestDto;
import br.com.gesint.modules.careers.site.dto.CareersApplicationResponseDto;
import br.com.gesint.modules.careers.site.dto.CareersBrandingDto;
import br.com.gesint.modules.careers.site.dto.CareersPrivacyDto;
import br.com.gesint.modules.careers.site.dto.CareersSiteResponseDto;
import br.com.gesint.modules.careers.site.dto.CareersVacancyResponseDto;
import br.com.gesint.modules.careers.site.dto.CareersVacancySummaryDto;
import br.com.gesint.modules.careers.site.exception.CareersSiteException;

/** Site publico de carreiras (sem login). Fala com o recrutamento apenas pelo gateway. */
@Service
public class CareersSiteService {

    /** Mesma resposta para candidatura nova e repetida: nao revela se o e-mail ja existe. */
    public static final String APPLICATION_RECEIVED_MSG = "Candidatura recebida! O recrutador vai analisar seu perfil.";

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final long MAX_RESUME_BYTES = 10L * 1024 * 1024;
    private static final List<String> RESUME_EXTENSIONS = List.of(".pdf", ".doc", ".docx");

    private final CareersPlatformGateway platformGateway;
    private final CareersPageService pageService;
    private final ClientPublicUrl clientPublicUrl;

    public CareersSiteService(
            CareersPlatformGateway platformGateway, CareersPageService pageService, ClientPublicUrl clientPublicUrl) {
        this.platformGateway = platformGateway;
        this.pageService = pageService;
        this.clientPublicUrl = clientPublicUrl;
    }

    public CareersSiteResponseDto getSite() {
        String organizationName = platformGateway.organizationName();
        CareersPageSnapshotDto published = pageService.findPublished().orElse(null);
        CareersThemeDto theme = published == null ? null : published.getTheme();
        boolean showSalary = theme == null || !Boolean.FALSE.equals(theme.getShowSalary());

        List<CareersBlockDto> blocks = published == null
                ? fallbackBlocks(organizationName)
                : published.getBlocks().stream().filter(block -> !Boolean.FALSE.equals(block.getVisible())).toList();

        return CareersSiteResponseDto.builder()
                .organizationName(organizationName)
                .customized(published != null)
                .branding(toBranding(theme))
                .blocks(blocks)
                .vacancies(platformGateway.listPublishedVacancies().stream()
                        .map(vacancy -> toSummary(vacancy, showSalary))
                        .toList())
                .privacy(toPrivacy(published, organizationName))
                .accountUrl(clientPublicUrl.siteBase() + "/account")
                .accountCompany(clientPublicUrl.currentSlug())
                .build();
    }

    public CareersVacancyResponseDto getVacancy(String slug) {
        CareersVacancy vacancy = platformGateway.findPublishedVacancy(slug).orElseThrow(CareersSiteException::vacancyNotFound);
        String organizationName = platformGateway.organizationName();
        CareersPageSnapshotDto published = pageService.findPublished().orElse(null);
        CareersThemeDto theme = published == null ? null : published.getTheme();
        boolean showSalary = theme == null || !Boolean.FALSE.equals(theme.getShowSalary());
        return CareersVacancyResponseDto.builder()
                .slug(vacancy.getSlug())
                .code(vacancy.getCode())
                .jobTitle(vacancy.getJobTitle())
                .description(vacancy.getDescription())
                .activities(vacancy.getActivities())
                .assignments(vacancy.getAssignments())
                .requirements(vacancy.getRequirements())
                .benefits(vacancy.getBenefits())
                .department(vacancy.getDepartment())
                .location(vacancy.getLocation())
                .workModality(vacancy.getWorkModality())
                .contractType(vacancy.getContractType())
                .workSchedule(vacancy.getWorkSchedule())
                .seniorityLevel(vacancy.getSeniorityLevel())
                .salary(showSalary ? vacancy.getSalary() : null)
                .salaryMax(showSalary ? vacancy.getSalaryMax() : null)
                .publishedAt(vacancy.getPublishedAt())
                .expectedCompletionDate(vacancy.getExpectedCompletionDate())
                .publishGoogleJobs(vacancy.getPublishGoogleJobs() == null || Boolean.TRUE.equals(vacancy.getPublishGoogleJobs()))
                .organizationName(organizationName)
                .customized(published != null)
                .branding(toBranding(theme))
                .privacy(toPrivacy(published, organizationName))
                .build();
    }

    /** Recorte da empresa para o indice do Portal de Vagas (so vagas marcadas para a vitrine geral). */
    public CareersBoardSnapshot boardSnapshot() {
        String organizationName = platformGateway.organizationName();
        CareersPageSnapshotDto published = pageService.findPublished().orElse(null);
        CareersThemeDto theme = published == null ? null : published.getTheme();
        boolean showSalary = theme == null || !Boolean.FALSE.equals(theme.getShowSalary());
        String displayName = theme == null ? null : trimToNull(theme.getDisplayName());
        return new CareersBoardSnapshot(
                displayName == null ? organizationName : displayName,
                theme == null ? null : theme.getLogoObjectId(),
                showSalary,
                platformGateway.listPublishedVacancies().stream().filter(CareersVacancy::isJobBoard).toList());
    }

    /** Aviso de privacidade da vaga; na vaga confidencial, o padrao sem o nome da empresa. */
    public CareersPrivacyDto privacyFor(boolean confidential) {
        if (confidential) {
            return CareersPrivacyDto.builder()
                    .notice(CareersPrivacyNotice.confidentialText())
                    .version(CareersPrivacyNotice.CONFIDENTIAL_VERSION)
                    .talentPoolMonths(talentPoolMonths(pageService.findPublished().orElse(null)))
                    .build();
        }
        return toPrivacy(pageService.findPublished().orElse(null), platformGateway.organizationName());
    }

    public CareersApplicationResponseDto apply(String slug, CareersApplicationRequestDto request, MultipartFile resume) {
        return apply(slug, request, resume, false);
    }

    /**
     * Candidatura. {@code confidential}: veio do Portal de Vagas numa vaga confidencial; o candidato leu o
     * aviso padrao sem o nome da empresa e e essa versao que fica gravada.
     */
    public CareersApplicationResponseDto apply(
            String slug, CareersApplicationRequestDto request, MultipartFile resume, boolean confidential) {
        CareersVacancy vacancy = platformGateway.findPublishedVacancy(slug).orElseThrow(CareersSiteException::vacancyNotFound);

        String fullName = trimToNull(request.getFullName());
        if (fullName == null) {
            throw CareersSiteException.nameRequired();
        }
        String email = trimToNull(request.getEmail());
        if (email == null || !EMAIL.matcher(email).matches()) {
            throw CareersSiteException.emailRequired();
        }
        String phoneDigits = request.getPhone() == null ? "" : request.getPhone().replaceAll("\\D", "");
        if (phoneDigits.length() < 10 || phoneDigits.length() > 13) {
            throw CareersSiteException.phoneRequired();
        }
        if (!Boolean.TRUE.equals(request.getPrivacyConsent())) {
            throw CareersSiteException.privacyConsentRequired();
        }
        boolean hasResume = resume != null && !resume.isEmpty();
        if (hasResume) {
            validateResume(resume);
        }
        List<CareersExperience> experiences = request.getExperiences() == null ? List.of() : request.getExperiences();
        if (!hasResume && experiences.stream().noneMatch(item -> item != null && item.isComplete())) {
            throw CareersSiteException.resumeOrExperienceRequired();
        }

        CareersPrivacyDto privacy = privacyFor(confidential && vacancy.isConfidential());
        OffsetDateTime now = OffsetDateTime.now();
        boolean talentPool = Boolean.TRUE.equals(request.getTalentPoolConsent());

        platformGateway.submitApplication(
                CareersApplicationCommand.builder()
                        .vacancyId(vacancy.getId())
                        .companyId(vacancy.getCompanyId())
                        .vacancyTitle(vacancy.getJobTitle())
                        .fullName(fullName)
                        .email(email.toLowerCase(Locale.ROOT))
                        .phone(trimToNull(request.getPhone()))
                        .city(trimToNull(request.getCity()))
                        .stateCode(upperOrNull(request.getStateCode()))
                        .linkedinUrl(trimToNull(request.getLinkedinUrl()))
                        .portfolioUrl(trimToNull(request.getPortfolioUrl()))
                        .coverLetter(trimToNull(request.getCoverLetter()))
                        .referralSource(trimToNull(request.getReferralSource()))
                        .salaryExpectation(request.getSalaryExpectation())
                        .experiences(experiences)
                        .privacyConsentAt(now)
                        .privacyConsentVersion(privacy.getVersion())
                        .talentPoolConsentAt(talentPool ? now : null)
                        .talentPoolConsentVersion(talentPool ? privacy.getVersion() : null)
                        .talentPoolConsentUntil(talentPool ? LocalDate.now().plusMonths(privacy.getTalentPoolMonths()) : null)
                        .build(),
                resume);

        return CareersApplicationResponseDto.builder().message(APPLICATION_RECEIVED_MSG).build();
    }

    public CareersPublicAsset openAsset(UUID objectId) {
        return pageService.openPublicAsset(objectId);
    }

    private static void validateResume(MultipartFile resume) {
        String name = resume.getOriginalFilename() == null ? "" : resume.getOriginalFilename().toLowerCase(Locale.ROOT);
        boolean allowedExtension = RESUME_EXTENSIONS.stream().anyMatch(name::endsWith);
        if (!allowedExtension || resume.getSize() > MAX_RESUME_BYTES || !hasDocumentSignature(resume, name)) {
            throw CareersSiteException.resumeInvalid();
        }
    }

    /**
     * O conteudo precisa ser do tipo da extensao (PDF: %PDF; DOCX: zip PK; DOC: OLE D0CF11E0). Barra
     * executavel ou pagina renomeada para .pdf antes de chegar ao storage e a leitura por IA.
     */
    static boolean hasDocumentSignature(MultipartFile resume, String lowerName) {
        byte[] head = new byte[8];
        int read;
        try (java.io.InputStream in = resume.getInputStream()) {
            read = in.readNBytes(head, 0, head.length);
        } catch (java.io.IOException ex) {
            return false;
        }
        if (lowerName.endsWith(".pdf")) {
            return read >= 4 && head[0] == 0x25 && head[1] == 0x50 && head[2] == 0x44 && head[3] == 0x46;
        }
        if (lowerName.endsWith(".docx")) {
            return read >= 4 && head[0] == 0x50 && head[1] == 0x4B && head[2] == 0x03 && head[3] == 0x04;
        }
        if (lowerName.endsWith(".doc")) {
            return read >= 8
                    && (head[0] & 0xFF) == 0xD0 && (head[1] & 0xFF) == 0xCF && (head[2] & 0xFF) == 0x11
                    && (head[3] & 0xFF) == 0xE0 && (head[4] & 0xFF) == 0xA1 && (head[5] & 0xFF) == 0xB1
                    && (head[6] & 0xFF) == 0x1A && (head[7] & 0xFF) == 0xE1;
        }
        return false;
    }

    private static List<CareersBlockDto> fallbackBlocks(String organizationName) {
        return CareersDefaultBlocks.create(organizationName).stream()
                .filter(block -> CareersDefaultBlocks.FALLBACK_SITE_TYPES.contains(block.getType()))
                .map(block -> {
                    block.setVisible(true);
                    return block;
                })
                .toList();
    }

    private static CareersBrandingDto toBranding(CareersThemeDto theme) {
        if (theme == null) {
            return CareersBrandingDto.builder().showSalary(true).socialLinks(new LinkedHashMap<>()).build();
        }
        return CareersBrandingDto.builder()
                .displayName(theme.getDisplayName())
                .logoObjectId(theme.getLogoObjectId())
                .primaryColor(theme.getPrimaryColor())
                .accentColor(theme.getAccentColor())
                .fontStyle(theme.getFontStyle() == null ? null : theme.getFontStyle().name())
                .cornerStyle(theme.getCornerStyle() == null ? null : theme.getCornerStyle().name())
                .showSalary(!Boolean.FALSE.equals(theme.getShowSalary()))
                .seoTitle(theme.getSeoTitle())
                .seoDescription(theme.getSeoDescription())
                .socialLinks(theme.getSocialLinks() == null ? new LinkedHashMap<>() : theme.getSocialLinks())
                .build();
    }

    private static int talentPoolMonths(CareersPageSnapshotDto published) {
        Integer months = published == null || published.getTheme() == null ? null : published.getTheme().getTalentPoolMonths();
        return months == null ? 12 : months;
    }

    private static CareersPrivacyDto toPrivacy(CareersPageSnapshotDto published, String organizationName) {
        CareersThemeDto theme = published == null ? null : published.getTheme();
        String customText = theme == null ? null : theme.getPrivacyNotice();
        Integer months = theme == null ? null : theme.getTalentPoolMonths();
        return CareersPrivacyDto.builder()
                .notice(CareersPrivacyNotice.effectiveText(customText, organizationName))
                .version(CareersPrivacyNotice.versionOf(customText, published == null ? null : published.getPrivacyNoticeVersion()))
                .talentPoolMonths(months == null ? 12 : months)
                .build();
    }

    private static CareersVacancySummaryDto toSummary(CareersVacancy vacancy, boolean showSalary) {
        return CareersVacancySummaryDto.builder()
                .slug(vacancy.getSlug())
                .code(vacancy.getCode())
                .jobTitle(vacancy.getJobTitle())
                .department(vacancy.getDepartment())
                .location(vacancy.getLocation())
                .workModality(vacancy.getWorkModality())
                .contractType(vacancy.getContractType())
                .seniorityLevel(vacancy.getSeniorityLevel())
                .salary(showSalary ? vacancy.getSalary() : null)
                .salaryMax(showSalary ? vacancy.getSalaryMax() : null)
                .publishedAt(vacancy.getPublishedAt())
                .expectedCompletionDate(vacancy.getExpectedCompletionDate())
                .build();
    }

    private static String upperOrNull(String value) {
        String trimmed = trimToNull(value);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
