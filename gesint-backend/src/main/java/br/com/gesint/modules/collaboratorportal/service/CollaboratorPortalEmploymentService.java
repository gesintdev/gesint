package br.com.gesint.modules.collaboratorportal.service;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;

/**
 * Vinculo de trabalho do colaborador do portal: cargo, setor, escala e data de admissao ficam na admissao
 * concluida mais recente (mesma regra do ponto em {@code AttendanceRecordService}).
 */
@Service
public class CollaboratorPortalEmploymentService {

    private final AdmissionProcessRepository admissionProcessRepository;

    public CollaboratorPortalEmploymentService(AdmissionProcessRepository admissionProcessRepository) {
        this.admissionProcessRepository = admissionProcessRepository;
    }

    @Transactional(readOnly = true)
    public List<AdmissionProcess> completedAdmissions(UUID collaboratorId) {
        return admissionProcessRepository.findByCollaboratorIdAndAdmissionStatusAndStatusNot(
                collaboratorId, AdmissionStatusEnum.COMPLETED, StatusEnum.DELETED);
    }

    @Transactional(readOnly = true)
    public Optional<AdmissionProcess> currentAdmission(UUID collaboratorId) {
        return completedAdmissions(collaboratorId).stream().max(Comparator.comparing(CollaboratorPortalEmploymentService::startDate));
    }

    public static LocalDate startDate(AdmissionProcess admission) {
        LocalDate date = admission.getContractStartDate() != null
                ? admission.getContractStartDate()
                : admission.getExpectedStartDate();
        return date == null ? LocalDate.MIN : date;
    }
}
