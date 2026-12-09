package br.com.gesint.modules.root.search.service.provider;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.rh.person.candidate.entity.Candidate;
import br.com.gesint.modules.rh.person.candidate.repository.CandidateRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;
import br.com.gesint.modules.root.search.service.GlobalSearchProvider;

@Component
public class CandidateGlobalSearchProvider implements GlobalSearchProvider {

    public static final String HREF = "/candidate";

    private final CandidateRepository candidateRepository;

    public CandidateGlobalSearchProvider(CandidateRepository candidateRepository) {
        this.candidateRepository = candidateRepository;
    }

    @Override
    public SearchDocumentType getType() {
        return SearchDocumentType.CANDIDATE;
    }

    @Override
    public String getLabel() {
        return "Candidatos";
    }

    @Override
    public String requiredAuthority() {
        return "candidate:read";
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
        return candidateRepository
                .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, limit))
                .stream()
                .map(this::toItem)
                .toList();
    }

    private GlobalSearchItemDto toItem(Candidate candidate) {
        return GlobalSearchItemDto.builder()
                .id(candidate.getId())
                .title(candidate.getFullName())
                .subtitle("Candidato")
                .href(HREF)
                .build();
    }
}
