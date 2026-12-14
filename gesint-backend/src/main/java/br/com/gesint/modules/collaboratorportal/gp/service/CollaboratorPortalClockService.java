package br.com.gesint.modules.collaboratorportal.gp.service;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.gp.attendance.dto.AttendanceAttachmentReferenceDto;
import br.com.gesint.modules.gp.attendance.dto.AttendanceClockRequestDto;
import br.com.gesint.modules.gp.attendance.dto.AttendanceRecordResponseDto;
import br.com.gesint.modules.gp.attendance.service.IAttendanceRecordService;
import br.com.gesint.modules.gp.settings.dto.TimeTrackingSettings;
import br.com.gesint.modules.gp.settings.service.TimeTrackingSettingsService;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.storage.dto.StorageObjectResponseDto;
import br.com.gesint.modules.storage.service.IStorageService;

/**
 * Registro de ponto pelo portal, com a selfie quando a empresa exige. Mesmo caminho da landing publica
 * ({@code PublicPontoService}): a foto sobe pelo storage interno (o portal nao tem {@code storage:write}) e o
 * registro passa por {@code clockForCollaborator} com as regras de foto e localizacao da empresa.
 */
@Service
public class CollaboratorPortalClockService {

    static final long MAX_PHOTO_BYTES = 5L * 1024 * 1024;
    private static final Set<String> PHOTO_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final String CLOCK_PHOTO_DOCUMENT_TYPE = "CLOCK_SELFIE";
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Sao_Paulo");

    private final IAttendanceRecordService attendanceRecordService;
    private final IStorageService storageService;
    private final CollaboratorRepository collaboratorRepository;
    private final TimeTrackingSettingsService settingsService;

    public CollaboratorPortalClockService(
            IAttendanceRecordService attendanceRecordService,
            IStorageService storageService,
            CollaboratorRepository collaboratorRepository,
            TimeTrackingSettingsService settingsService) {
        this.settingsService = settingsService;
        this.attendanceRecordService = attendanceRecordService;
        this.storageService = storageService;
        this.collaboratorRepository = collaboratorRepository;
    }

    /** O horario e o do servidor no momento do pedido, nunca o do aparelho. */
    @Transactional
    public AttendanceRecordResponseDto clock(
            UUID collaboratorId, MultipartFile photo, BigDecimal latitude, BigDecimal longitude, BigDecimal accuracy) {
        // As mesmas regras sao conferidas de novo em clockForCollaborator; aqui so para a mensagem ser clara.
        TimeTrackingSettings settings = settingsService.current();
        if (settings.isRequirePhoto() && (photo == null || photo.isEmpty())) {
            throw CollaboratorPortalException.photoRequired();
        }
        if (settings.isRequireLocation() && (latitude == null || longitude == null)) {
            throw CollaboratorPortalException.locationRequired();
        }
        AttendanceAttachmentReferenceDto photoRef = null;
        if (photo != null && !photo.isEmpty()) {
            if (photo.getSize() > MAX_PHOTO_BYTES || !PHOTO_TYPES.contains(photo.getContentType())) {
                throw CollaboratorPortalException.photoInvalid();
            }
            UUID companyId = collaboratorRepository.findById(collaboratorId).map(Collaborator::getCompanyId).orElse(null);
            StorageObjectResponseDto uploaded = storageService.uploadInternal(photo, companyId);
            photoRef = AttendanceAttachmentReferenceDto.builder()
                    .objectId(uploaded.getId())
                    .fileName("selfie-ponto.jpg")
                    .documentType(CLOCK_PHOTO_DOCUMENT_TYPE)
                    .build();
        }
        AttendanceClockRequestDto request = AttendanceClockRequestDto.builder()
                .capturedAt(OffsetDateTime.now(BUSINESS_ZONE))
                .clientRequestId("collaborator-portal-" + UUID.randomUUID())
                .latitude(latitude)
                .longitude(longitude)
                .locationAccuracyMeters(accuracy)
                .photo(photoRef)
                .build();
        return attendanceRecordService.clockForCollaborator(collaboratorId, request, true);
    }
}
