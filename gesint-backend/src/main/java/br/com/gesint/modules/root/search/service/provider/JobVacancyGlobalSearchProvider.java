package br.com.gesint.modules.root.search.service.provider;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;
import br.com.gesint.modules.rh.person.jobvacancy.repository.JobVacancyRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;
import br.com.gesint.modules.root.search.service.GlobalSearchProvider;

@Component
public class JobVacancyGlobalSearchProvider implements GlobalSearchProvider {

    public static final String HREF = "/job-vacancy";

    private final JobVacancyRepository jobVacancyRepository;

    public JobVacancyGlobalSearchProvider(JobVacancyRepository jobVacancyRepository) {
        this.jobVacancyRepository = jobVacancyRepository;
    }

    @Override
    public SearchDocumentType getType() {
        return SearchDocumentType.JOB_VACANCY;
    }

    @Override
    public String getLabel() {
        return "Vagas";
    }

    @Override
    public String requiredAuthority() {
        return "jobvacancy:read";
    }

    @Override
    public SystemScopeEnum requiredSystem() {
        return SystemScopeEnum.RH;
    }

    @Override
    public List<GlobalSearchItemDto> search(String query, int limit) {
        String pattern = TextSearchUtils.toLikePattern(query);
        if (pattern == null) {
            return List.of();
        }
        return jobVacancyRepository
                .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, limit))
                .stream()
                .map(this::toItem)
                .toList();
    }

    private GlobalSearchItemDto toItem(JobVacancy vacancy) {
        return GlobalSearchItemDto.builder()
                .id(vacancy.getId())
                .title(vacancy.getJobTitle())
                .subtitle("Vaga")
                .href(HREF)
                .build();
    }
}
