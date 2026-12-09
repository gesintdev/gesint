package br.com.gesint.modules.root.search.service.provider;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisition;
import br.com.gesint.modules.rh.person.jobrequisition.repository.JobRequisitionRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;
import br.com.gesint.modules.root.search.service.GlobalSearchProvider;

@Component
public class JobRequisitionGlobalSearchProvider implements GlobalSearchProvider {

    public static final String HREF = "/job-requisition";

    private final JobRequisitionRepository jobRequisitionRepository;

    public JobRequisitionGlobalSearchProvider(JobRequisitionRepository jobRequisitionRepository) {
        this.jobRequisitionRepository = jobRequisitionRepository;
    }

    @Override
    public SearchDocumentType getType() {
        return SearchDocumentType.JOB_REQUISITION;
    }

    @Override
    public String getLabel() {
        return "Requisições";
    }

    @Override
    public String requiredAuthority() {
        return "jobrequisition:read";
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
        return jobRequisitionRepository
                .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, limit))
                .stream()
                .map(this::toItem)
                .toList();
    }

    private GlobalSearchItemDto toItem(JobRequisition requisition) {
        return GlobalSearchItemDto.builder()
                .id(requisition.getId())
                .title(requisition.getJobPositionTitle())
                .subtitle("Requisição de pessoal")
                .href(HREF)
                .build();
    }
}
