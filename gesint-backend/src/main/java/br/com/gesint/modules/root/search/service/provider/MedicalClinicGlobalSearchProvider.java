package br.com.gesint.modules.root.search.service.provider;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.dp.occupationalexam.clinic.entity.MedicalClinic;
import br.com.gesint.modules.dp.occupationalexam.clinic.repository.MedicalClinicRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;
import br.com.gesint.modules.root.search.service.GlobalSearchProvider;

@Component
public class MedicalClinicGlobalSearchProvider implements GlobalSearchProvider {

    public static final String HREF = "/occupational-exam/clinics";

    private final MedicalClinicRepository medicalClinicRepository;

    public MedicalClinicGlobalSearchProvider(MedicalClinicRepository medicalClinicRepository) {
        this.medicalClinicRepository = medicalClinicRepository;
    }

    @Override
    public SearchDocumentType getType() {
        return SearchDocumentType.MEDICAL_CLINIC;
    }

    @Override
    public String getLabel() {
        return "Clínicas";
    }

    @Override
    public String requiredAuthority() {
        return "medicalclinic:read";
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
        return medicalClinicRepository
                .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, limit))
                .stream()
                .map(this::toItem)
                .toList();
    }

    private GlobalSearchItemDto toItem(MedicalClinic clinic) {
        return GlobalSearchItemDto.builder()
                .id(clinic.getId())
                .title(clinic.getCorporateName())
                .subtitle("Clínica")
                .href(HREF)
                .build();
    }
}
