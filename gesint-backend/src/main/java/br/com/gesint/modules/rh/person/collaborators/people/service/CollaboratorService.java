package br.com.gesint.modules.rh.person.collaborators.people.service;

import java.text.Normalizer;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.BaseService;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPositionNatureEnum;
import br.com.gesint.modules.dp.organization.jobposition.repository.JobPositionRepository;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.rh.person.collaborators.admission.service.AdmissionProcessService;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorAccessCodeResponseDto;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorPickerDiagnosis;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorRequestDto;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorResponseDto;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.entity.CollaboratorContact;
import br.com.gesint.modules.rh.person.collaborators.people.exception.CollaboratorException;
import br.com.gesint.modules.rh.person.collaborators.people.mapper.CollaboratorMapper;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorContactRepository;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.document.service.ISearchDocumentIndexer;
import br.com.gesint.modules.root.search.service.provider.CollaboratorGlobalSearchProvider;
import br.com.gesint.modules.storage.service.IStorageService;

@Service
public class CollaboratorService extends BaseService<Collaborator, CollaboratorRequestDto, CollaboratorResponseDto>
        implements ICollaboratorService {

    private static final String ATTENDANCE_HREF = "/attendance";
    private static final String ADMISSION_HREF = "/collaborator/admission";
    private static final String PEOPLE_HREF = "/collaborator/people";

    private final CollaboratorRepository CollaboratorRepository;
    private final CollaboratorMapper CollaboratorMapper;
    private final CollaboratorContactRepository contactRepository;
    private final AdmissionProcessRepository admissionProcessRepository;
    private final OffboardingRepository offboardingRepository;
    private final JobPositionRepository jobPositionRepository;
    private final AppUserRepository appUserRepository;
    private final ISearchDocumentIndexer searchDocumentIndexer;
    private final CollaboratorAccessCodeGenerator accessCodeGenerator;
    private final AdmissionProcessService admissionProcessService;
    private final IStorageService storageService;

    public CollaboratorService(
            CollaboratorRepository CollaboratorRepository,
            CollaboratorMapper CollaboratorMapper,
            CollaboratorContactRepository contactRepository,
            AdmissionProcessRepository admissionProcessRepository,
            OffboardingRepository offboardingRepository,
            JobPositionRepository jobPositionRepository,
            AppUserRepository appUserRepository,
            ISearchDocumentIndexer searchDocumentIndexer,
            CollaboratorAccessCodeGenerator accessCodeGenerator,
            AdmissionProcessService admissionProcessService,
            IStorageService storageService) {
        super(CollaboratorRepository, CollaboratorMapper::toResponse, CollaboratorMapper::toEntity);
        this.CollaboratorRepository = CollaboratorRepository;
        this.CollaboratorMapper = CollaboratorMapper;
        this.contactRepository = contactRepository;
        this.admissionProcessRepository = admissionProcessRepository;
        this.offboardingRepository = offboardingRepository;
        this.jobPositionRepository = jobPositionRepository;
        this.appUserRepository = appUserRepository;
        this.searchDocumentIndexer = searchDocumentIndexer;
        this.accessCodeGenerator = accessCodeGenerator;
        this.admissionProcessService = admissionProcessService;
        this.storageService = storageService;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:read')")
    public List<CollaboratorResponseDto> findAll() {
        Set<UUID> hiddenIds = hiddenCollaboratorIds();
        return CollaboratorRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(c -> !hiddenIds.contains(c.getId()))
                .map(this::toResponseWithContact)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('collaborator:read', 'collaborator:picker')")
    public CollaboratorResponseDto findById(UUID id) {
        return toResponseWithContact(findEntity(id));
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:read')")
    public PageableResponseDto<CollaboratorResponseDto> findPage(int page, int size) {
        return findPage(page, size, Map.of());
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:read')")
    public PageableResponseDto<CollaboratorResponseDto> findPage(
            int page, int size, Map<String, List<String>> filters) {
        Set<UUID> hiddenIds = hiddenCollaboratorIds();
        List<Collaborator> allRows =
                CollaboratorRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                        .filter(c -> !hiddenIds.contains(c.getId()))
                        .toList();
        List<Collaborator> filteredRows = allRows.stream()
                .filter(c -> matchesContainsFilter(filters, "code", c.getCode() != null ? c.getCode().toString() : null))
                .filter(c -> matchesContainsFilter(filters, "fullName", c.getFullName()))
                .filter(c -> matchesDigitsContainsFilter(filters, "cpf", c.getCpf()))
                .filter(c -> matchesExactFilter(
                        filters,
                        "birthDate",
                        c.getBirthDate() != null ? c.getBirthDate().toString() : null))
                .filter(c -> matchesExactFilter(filters, "status", c.getStatus().name()))
                .filter(c -> matchesDateTimeFilter(
                        filters,
                        "updatedAt",
                        c.getUpdatedAt() != null ? c.getUpdatedAt().toString() : null))
                .toList();
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, size);
        int fromIndex = Math.min(safePage * safeSize, filteredRows.size());
        int toIndex = Math.min(fromIndex + safeSize, filteredRows.size());
        List<CollaboratorResponseDto> content = filteredRows.subList(fromIndex, toIndex).stream()
                .map(this::toResponseWithContact)
                .toList();
        return PageableResponseDto.<CollaboratorResponseDto>builder()
                .content(content)
                .page(safePage)
                .size(safeSize)
                .totalElements(filteredRows.size())
                .totalPages((int) Math.ceil((double) filteredRows.size() / safeSize))
                .filterOptions(buildFilterOptions(allRows))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:picker')")
    public List<CollaboratorResponseDto> findAdmitted() {
        List<UUID> ids = admissionProcessRepository.findCollaboratorIdsFromCompletedAdmissions(
                AdmissionStatusEnum.COMPLETED, StatusEnum.DELETED);
        if (ids.isEmpty()) {
            return List.of();
        }
        Set<UUID> hiddenIds = hiddenCollaboratorIds();
        return CollaboratorRepository.findAllById(ids).stream()
                .filter(c -> c.getStatus() != StatusEnum.DELETED)
                .filter(c -> !hiddenIds.contains(c.getId()))
                .sorted(Comparator.comparing(Collaborator::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(this::toResponseWithContact)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyAuthority('collaborator:read', 'collaborator:picker', 'attendance:read')")
    public CollaboratorPickerDiagnosis explainAttendancePicker(String nameQuery) {
        String query = nameQuery == null ? "" : nameQuery.trim();
        if (query.length() < 2) {
            return pickerDiagnosis(
                    "Me diga o nome do colaborador que não aparece para lançar ponto.",
                    "Abrir Ponto",
                    ATTENDANCE_HREF);
        }
        String pattern = "%" + query.toLowerCase(Locale.ROOT) + "%";
        List<Collaborator> found =
                CollaboratorRepository.searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, 8));
        if (found.isEmpty()) {
            return pickerDiagnosis(
                    "Não encontrei colaborador com o nome **" + query + "**.",
                    "Abrir Colaboradores",
                    PEOPLE_HREF);
        }
        String foldedQuery = foldName(query);
        List<Collaborator> exact = found.stream()
                .filter(person -> foldName(person.getFullName()).equals(foldedQuery)
                        || foldName(person.getSocialName()).equals(foldedQuery))
                .toList();
        List<Collaborator> matches = exact.isEmpty() ? found : exact;
        if (matches.size() > 1) {
            String names = matches.stream()
                    .map(Collaborator::getFullName)
                    .filter(StringUtils::hasText)
                    .map(name -> "**" + name.trim() + "**")
                    .reduce((left, right) -> left + ", " + right)
                    .orElse(query);
            return pickerDiagnosis(
                    "Encontrei mais de um cadastro para **" + query + "**: " + names
                            + ". Me diga o nome completo de quem você quer consultar.",
                    "Abrir Colaboradores",
                    PEOPLE_HREF);
        }
        return explainAttendanceOne(matches.getFirst());
    }

    private CollaboratorPickerDiagnosis explainAttendanceOne(Collaborator collaborator) {
        String name = StringUtils.hasText(collaborator.getFullName())
                ? collaborator.getFullName().trim()
                : "Esse colaborador";
        Set<UUID> hidden = hiddenCollaboratorIds();
        if (hidden.contains(collaborator.getId())
                && offboardingRepository
                        .findOffboardedCollaboratorIds(StatusEnum.DELETED)
                        .contains(collaborator.getId())) {
            return pickerDiagnosis(
                    "**" + name + "** não entra na consulta para lançar ponto porque está desligado.",
                    "Abrir Colaboradores",
                    PEOPLE_HREF);
        }
        if (hidden.contains(collaborator.getId())) {
            return pickerDiagnosis(
                    "**" + name + "** não entra na consulta para lançar ponto porque o cadastro está ligado ao "
                            + "usuário administrador do sistema.",
                    "Abrir Colaboradores",
                    PEOPLE_HREF);
        }
        boolean admitted = admissionProcessRepository
                .findByCollaboratorIdAndAdmissionStatusAndStatusNot(
                        collaborator.getId(), AdmissionStatusEnum.COMPLETED, StatusEnum.DELETED)
                .stream()
                .findAny()
                .isPresent();
        if (admitted) {
            return pickerDiagnosis(
                    "**" + name + "** aparece na consulta para lançar ponto. "
                            + "Essa consulta lista quem já concluiu a admissão e não está desligado.",
                    "Abrir Ponto",
                    ATTENDANCE_HREF);
        }
        String admissionState = admissionState(collaborator.getId());
        return pickerDiagnosis(
                "**" + name + "** não entra na consulta para lançar ponto porque " + admissionState
                        + " A consulta só lista quem já concluiu a admissão.",
                "Abrir Admissão",
                ADMISSION_HREF);
    }

    private String admissionState(UUID collaboratorId) {
        List<AdmissionProcess> admissions =
                admissionProcessRepository.findAllByCollaboratorIdAndStatusNot(collaboratorId, StatusEnum.DELETED);
        if (admissions.isEmpty()) {
            return "não há admissão para esse cadastro.";
        }
        boolean cancelledOnly = admissions.stream()
                .allMatch(admission -> admission.getAdmissionStatus() == AdmissionStatusEnum.CANCELLED);
        if (cancelledOnly) {
            return "a admissão foi cancelada.";
        }
        boolean draft = admissions.stream()
                .anyMatch(admission -> admission.getAdmissionStatus() == AdmissionStatusEnum.DRAFT);
        if (draft && admissions.stream()
                .noneMatch(admission -> admission.getAdmissionStatus() == AdmissionStatusEnum.IN_PROGRESS)) {
            return "a admissão ainda está em rascunho.";
        }
        return "a admissão ainda está em andamento.";
    }

    private static CollaboratorPickerDiagnosis pickerDiagnosis(String text, String linkLabel, String href) {
        return new CollaboratorPickerDiagnosis(text, linkLabel, href);
    }

    private static String foldName(String value) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String withoutMarks = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return withoutMarks.toLowerCase(Locale.ROOT).trim();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:picker')")
    public List<CollaboratorResponseDto> findAdmittedManagers() {
        Set<UUID> managerJobPositionIds = jobPositionRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)
                .stream()
                .filter(j -> j.getNature() == JobPositionNatureEnum.LEADERSHIP
                        || j.getNature() == JobPositionNatureEnum.EXECUTIVE)
                .map(j -> j.getId())
                .collect(java.util.stream.Collectors.toSet());
        if (managerJobPositionIds.isEmpty()) {
            return List.of();
        }
        Set<UUID> managerCollaboratorIds = admissionProcessRepository
                .findByAdmissionStatusAndCollaboratorIdIsNotNullAndStatusNot(
                        AdmissionStatusEnum.COMPLETED, StatusEnum.DELETED)
                .stream()
                .filter(a -> a.getJobPositionId() != null && managerJobPositionIds.contains(a.getJobPositionId()))
                .map(a -> a.getCollaboratorId())
                .collect(java.util.stream.Collectors.toSet());
        if (managerCollaboratorIds.isEmpty()) {
            return List.of();
        }
        List<UUID> offboardedIds = offboardingRepository.findOffboardedCollaboratorIds(StatusEnum.DELETED);
        Set<UUID> adminCollaboratorIds =
                Set.copyOf(appUserRepository.findCollaboratorIdsLinkedToSystemAdmin(StatusEnum.DELETED));
        return CollaboratorRepository.findAllById(managerCollaboratorIds).stream()
                .filter(c -> c.getStatus() != StatusEnum.DELETED)
                .filter(c -> !offboardedIds.contains(c.getId()))
                .filter(c -> !adminCollaboratorIds.contains(c.getId()))
                .sorted(Comparator.comparing(Collaborator::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(this::toResponseWithContact)
                .toList();
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('collaborator:write')")
    public CollaboratorResponseDto create(CollaboratorRequestDto request) {
        throw CollaboratorException.directCreateNotAllowed();
    }

    @Override
    @Transactional
    @PreAuthorize("hasAnyAuthority('collaborator:write', 'admission:write')")
    public CollaboratorResponseDto update(UUID id, CollaboratorRequestDto request) {
        CollaboratorRepository.findByCpfAndStatusNot(request.getCpf(), StatusEnum.DELETED)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(p -> {
                    throw CollaboratorException.cpfAlreadyExists();
                });
        UUID previousPhotoObjectId = findEntity(id).getPhotoObjectId();
        CollaboratorResponseDto updated = super.update(id, request);
        Collaborator saved = findEntity(id);
        indexCollaborator(saved);
        admissionProcessService.copyIdentityFromCollaborator(saved);
        storageService.releaseReplacedObjectInternal(previousPhotoObjectId, saved.getPhotoObjectId());
        return updated;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('collaborator:write')")
    public CollaboratorAccessCodeResponseDto resendAccessCode(UUID id) {
        Collaborator collaborator = findEntity(id);
        if (collaborator.getAccessCode() == null || collaborator.getAccessCode().isBlank()) {
            collaborator.setAccessCode(allocateAccessCode());
            CollaboratorRepository.save(collaborator);
        }
        // Futuro: enviar por e-mail. Por enquanto o frontend exibe o codigo (simulacao).
        return CollaboratorAccessCodeResponseDto.builder()
                .accessCode(collaborator.getAccessCode())
                .build();
    }

    String allocateAccessCode() {
        for (int attempt = 0; attempt < 40; attempt++) {
            String code = accessCodeGenerator.generate();
            if (!CollaboratorRepository.existsByAccessCodeAndStatusNot(code, StatusEnum.DELETED)) {
                return code;
            }
        }
        throw CollaboratorException.accessCodeGenerationFailed();
    }

    

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('collaborator:read')")
    public List<CollaboratorResponseDto> findAll(StatusEnum status) {
        return super.findAll(status);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('collaborator:write')")
    public void activate(UUID id) {
        super.activate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('collaborator:write')")
    public void deactivate(UUID id) {
        super.deactivate(id);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('collaborator:delete')")
    public void delete(UUID id) {
        super.delete(id);
        searchDocumentIndexer.remove(SearchDocumentType.PERSON, id);
    }

    private void indexCollaborator(Collaborator collaborator) {
        String displayName = collaborator.getSocialName() != null && !collaborator.getSocialName().isBlank()
                ? collaborator.getSocialName()
                : collaborator.getFullName();
        String searchText = collaborator.getFullName()
                + (collaborator.getSocialName() != null ? " " + collaborator.getSocialName() : "")
                + (collaborator.getCpf() != null ? " " + collaborator.getCpf() : "");
        searchDocumentIndexer.upsert(
                SearchDocumentType.PERSON,
                collaborator.getId(),
                collaborator.getCompanyId(),
                displayName,
                CollaboratorGlobalSearchProvider.formatCpfLabel(collaborator.getCpf()),
                searchText,
                CollaboratorGlobalSearchProvider.HREF);
    }

    @Override
    protected Collaborator findEntity(UUID id) {
        if (hiddenCollaboratorIds().contains(id)) {
            throw CollaboratorException.notFound();
        }
        return CollaboratorRepository.findByIdAndStatusNot(id, StatusEnum.DELETED)
                .orElseThrow(CollaboratorException::notFound);
    }

    @Override
    protected void updateEntity(Collaborator entity, CollaboratorRequestDto request) {
        CollaboratorMapper.updateEntity(entity, request);
    }

    /** Colaboradores desligados + vínculo do usuário ADMIN (sintético ou não). */
    private Set<UUID> hiddenCollaboratorIds() {
        Set<UUID> hidden = new HashSet<>(offboardingRepository.findOffboardedCollaboratorIds(StatusEnum.DELETED));
        hidden.addAll(appUserRepository.findCollaboratorIdsLinkedToSystemAdmin(StatusEnum.DELETED));
        return hidden;
    }

    private CollaboratorResponseDto toResponseWithContact(Collaborator entity) {
        CollaboratorContact contact = contactRepository
                .findFirstByCollaboratorIdAndPrimaryContactTrueAndStatusNot(entity.getId(), StatusEnum.DELETED)
                .orElse(null);
        String email = contact != null ? contact.getEmail() : null;
        String phone = contact != null ? contact.getPhone() : null;
        return CollaboratorMapper.toResponse(entity, email, phone);
    }

    private static boolean matchesExactFilter(Map<String, List<String>> filters, String field, String value) {
        List<String> acceptedValues = filters.get(field);
        if (acceptedValues == null || acceptedValues.isEmpty()) {
            return true;
        }
        String normalizedValue = value != null ? value : "";
        return acceptedValues.stream().anyMatch(normalizedValue::equals);
    }

    private static boolean matchesContainsFilter(Map<String, List<String>> filters, String field, String value) {
        List<String> acceptedValues = filters.get(field);
        if (acceptedValues == null || acceptedValues.isEmpty()) {
            return true;
        }
        String normalizedValue = value != null ? value.toLowerCase() : "";
        return acceptedValues.stream()
                .map(String::toLowerCase)
                .anyMatch(normalizedValue::contains);
    }

    private static boolean matchesDigitsContainsFilter(Map<String, List<String>> filters, String field, String value) {
        List<String> acceptedValues = filters.get(field);
        if (acceptedValues == null || acceptedValues.isEmpty()) {
            return true;
        }
        String digits = digitsOnly(value);
        return acceptedValues.stream().map(CollaboratorService::digitsOnly).anyMatch(digits::contains);
    }

    private static boolean matchesDateTimeFilter(Map<String, List<String>> filters, String field, String value) {
        List<String> acceptedValues = filters.get(field);
        if (acceptedValues == null || acceptedValues.isEmpty()) {
            return true;
        }
        String normalizedValue = value != null ? value : "";
        return acceptedValues.stream().anyMatch(accepted ->
                normalizedValue.equals(accepted) || normalizedValue.startsWith(accepted));
    }

    private static String digitsOnly(String value) {
        if (value == null) {
            return "";
        }
        return value.replaceAll("\\D", "");
    }

    /** Opções de SELECT/BADGE a partir do dataset completo (não só da página). */
    private static Map<String, List<String>> buildFilterOptions(List<Collaborator> rows) {
        return Map.of(
                "status",
                distinctSorted(rows.stream().map(c -> c.getStatus().name()).toList()));
    }

    private static List<String> distinctSorted(List<String> values) {
        return values.stream()
                .filter(v -> v != null && !v.isBlank())
                .distinct()
                .sorted(String.CASE_INSENSITIVE_ORDER)
                .toList();
    }
}
