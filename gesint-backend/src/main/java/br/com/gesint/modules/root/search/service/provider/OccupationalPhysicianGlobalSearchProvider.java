package br.com.gesint.modules.root.search.service.provider;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.dp.occupationalexam.physician.entity.OccupationalPhysician;
import br.com.gesint.modules.dp.occupationalexam.physician.repository.OccupationalPhysicianRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;
import br.com.gesint.modules.root.search.service.GlobalSearchProvider;

@Component
public class OccupationalPhysicianGlobalSearchProvider implements GlobalSearchProvider {

    public static final String HREF = "/occupational-exam/physicians";

    private final OccupationalPhysicianRepository occupationalPhysicianRepository;

    public OccupationalPhysicianGlobalSearchProvider(OccupationalPhysicianRepository occupationalPhysicianRepository) {
        this.occupationalPhysicianRepository = occupationalPhysicianRepository;
    }

    @Override
    public SearchDocumentType getType() {
        return SearchDocumentType.OCCUPATIONAL_PHYSICIAN;
    }

    @Override
    public String getLabel() {
        return "Médicos";
    }

    @Override
    public String requiredAuthority() {
        return "occupationalphysician:read";
    }

    @Override
    public SystemScopeEnum requiredSystem() {
        return SystemScopeEnum.DP;
    }

    @Override
    public List<GlobalSearchItemDto> search(String query, int limit) {
        String pattern = TextSearchUtils.toLikePattern(query);
        if (pattern == null) {
            return List.of();
        }
        return occupationalPhysicianRepository
                .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, limit))
                .stream()
                .map(this::toItem)
                .toList();
    }

    private GlobalSearchItemDto toItem(OccupationalPhysician physician) {
        String crm = physician.getCrm() == null ? "" : physician.getCrm().trim();
        String state = physician.getCrmState() == null ? "" : physician.getCrmState().trim();
        String subtitle = crm.isBlank() ? "Médico" : "CRM " + crm + (state.isBlank() ? "" : "/" + state);
        return GlobalSearchItemDto.builder()
                .id(physician.getId())
                .title(physician.getFullName())
                .subtitle(subtitle)
                .href(HREF)
                .build();
    }
}
