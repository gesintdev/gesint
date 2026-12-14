package br.com.gesint.modules.cfg.access.actingprofile.service;

import jakarta.persistence.EntityManager;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.dao.DataAccessException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.audit.trail.AuditActionEnum;
import br.com.gesint.core.audit.trail.AuditTrailEntry;
import br.com.gesint.core.audit.trail.AuditTrailRecorder;
import br.com.gesint.core.branch.BranchCatalogScopeApplier;
import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.persistence.EntityCodeIncrementer;
import br.com.gesint.modules.cfg.access.actingprofile.dto.ActingProfileRequestDto;
import br.com.gesint.modules.cfg.access.actingprofile.dto.ActingProfileResponseDto;
import br.com.gesint.modules.cfg.access.actingprofile.dto.ActingProfileUsageDto;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.exception.ActingProfileException;
import br.com.gesint.modules.cfg.access.actingprofile.mapper.ActingProfileMapper;
import br.com.gesint.modules.cfg.access.actingprofile.repository.ActingProfileRepository;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.cfg.access.security.AccessScopePolicy;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.entity.UserActingProfileAssignment;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.repository.UserActingProfileAssignmentRepository;

@Service
public class ActingProfileService implements IActingProfileService {

    private final ActingProfileRepository repository;
    private final ActingProfileMapper mapper;
    private final AccessScopePolicy accessScopePolicy;
    private final EntityManager entityManager;
    private final AuditTrailRecorder auditTrail;
    /** Quantos nomes o aviso de exclusao lista; o restante vira "e mais N". */
    public static final int USAGE_NAME_LIMIT = 8;

    private final BranchCatalogScopeApplier branchCatalogScopeApplier;
    private final UserActingProfileAssignmentRepository assignmentRepository;
    private final AppUserRepository appUserRepository;
    private final ActingProfilePresetSeeder presetSeeder;

    public ActingProfileService(
            ActingProfileRepository repository,
            ActingProfileMapper mapper,
            AccessScopePolicy accessScopePolicy,
            EntityManager entityManager,
            AuditTrailRecorder auditTrail,
            BranchCatalogScopeApplier branchCatalogScopeApplier,
            UserActingProfileAssignmentRepository assignmentRepository,
            AppUserRepository appUserRepository,
            ActingProfilePresetSeeder presetSeeder) {
        this.repository = repository;
        this.mapper = mapper;
        this.accessScopePolicy = accessScopePolicy;
        this.entityManager = entityManager;
        this.auditTrail = auditTrail;
        this.branchCatalogScopeApplier = branchCatalogScopeApplier;
        this.assignmentRepository = assignmentRepository;
        this.appUserRepository = appUserRepository;
        this.presetSeeder = presetSeeder;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('actingprofile:read')")
    public List<ActingProfileResponseDto> findAll(SystemScopeEnum system, boolean includeInactive) {
        try {
            presetSeeder.ensureCurrentSchema();
        } catch (DataAccessException ex) {
            // O seed ja registrou o motivo. A listagem segue com o que existir.
        }
        Set<SystemScopeEnum> accessibleSystems = accessScopePolicy.accessibleSystems();
        List<ActingProfile> profiles = system == null
                ? repository.findAllByStatusNotOrderByNameAsc(StatusEnum.DELETED)
                : repository.findAllBySystemAndStatusNotOrderByNameAsc(system, StatusEnum.DELETED);
        return profiles.stream()
                .filter(profile -> includeInactive || profile.getStatus() == StatusEnum.ACTIVE)
                .filter(profile -> profile.getSystem() != SystemScopeEnum.CFG)
                .filter(profile -> accessScopePolicy.isSystemContracted(profile.getSystem()))
                .filter(profile -> accessibleSystems.contains(profile.getSystem()))
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('actingprofile:read')")
    public ActingProfileResponseDto findById(UUID id) {
        return mapper.toResponse(findProfile(id));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('actingprofile:write')")
    public ActingProfileResponseDto create(ActingProfileRequestDto request) {
        rejectConfiguracoes(request.getSystem());
        validateRequest(request, null);
        ActingProfile entity = mapper.toEntity(request);
        entity.setCode(EntityCodeIncrementer.nextCode(entityManager, ActingProfile.class));
        entity.setStatus(StatusEnum.ACTIVE);
        // Nasce na filial selecionada no header. A edicao mantem a filial original.
        branchCatalogScopeApplier.apply(entity, BranchContextHolder.getOptional().orElse(null));
        ActingProfile saved = repository.save(entity);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.CREATE, saved));
        return mapper.toResponse(saved);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('actingprofile:write')")
    public ActingProfileResponseDto update(UUID id, ActingProfileRequestDto request) {
        ActingProfile entity = findProfile(id);
        if (entity.isPreset()) {
            applyPresetIdentity(entity, request);
        } else {
            rejectConfiguracoes(request.getSystem());
            validateRequest(request, id);
            mapper.updateEntity(entity, request);
        }
        ActingProfile saved = repository.save(entity);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.UPDATE, saved));
        return mapper.toResponse(saved);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('actingprofile:write')")
    public void activate(UUID id) {
        ActingProfile entity = findProfile(id);
        rejectPresetMutation(entity);
        entity.setStatus(StatusEnum.ACTIVE);
        repository.save(entity);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.ACTIVATE, entity));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('actingprofile:write')")
    public void deactivate(UUID id) {
        ActingProfile entity = findProfile(id);
        rejectPresetMutation(entity);
        entity.setStatus(StatusEnum.INACTIVE);
        repository.save(entity);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.DEACTIVATE, entity));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('actingprofile:delete')")
    public void delete(UUID id) {
        ActingProfile entity = findProfile(id);
        rejectPresetMutation(entity);
        entity.setStatus(StatusEnum.DELETED);
        repository.save(entity);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.DELETE, entity));
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('actingprofile:read')")
    public ActingProfileUsageDto findUsage(UUID id) {
        ActingProfile profile = findProfile(id);
        Set<UUID> userIds = assignmentRepository.findAllByActingProfileId(profile.getId()).stream()
                .map(UserActingProfileAssignment::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (userIds.isEmpty()) {
            return ActingProfileUsageDto.builder().userCount(0).userNames(List.of()).build();
        }
        List<String> names = appUserRepository.findAllById(userIds).stream()
                .filter(user -> user.getStatus() != StatusEnum.DELETED)
                .map(ActingProfileService::userLabel)
                .sorted(Comparator.comparing(String::toLowerCase))
                .toList();
        return ActingProfileUsageDto.builder()
                .userCount(names.size())
                .userNames(names.stream().limit(USAGE_NAME_LIMIT).toList())
                .build();
    }

    private static String userLabel(AppUser user) {
        String name = user.getName() == null ? "" : user.getName().trim();
        return name.isEmpty() ? user.getUsername() : name;
    }

    private ActingProfile findProfile(UUID id) {
        return repository
                .findByIdAndStatusNot(id, StatusEnum.DELETED)
                .filter(profile -> profile.getSystem() != SystemScopeEnum.CFG)
                .filter(profile -> accessScopePolicy.hasSystemAccess(profile.getSystem()))
                .orElseThrow(ActingProfileException::notFound);
    }

    /** Perfil padrao: grava so nome e descricao e mantem sistema, abrangencia e filial. */
    private void applyPresetIdentity(ActingProfile entity, ActingProfileRequestDto request) {
        String name = request.getName() == null ? "" : request.getName().trim();
        if (name.isEmpty()) {
            throw ActingProfileException.presetLocked();
        }
        boolean duplicate = repository.existsByNameIgnoreCaseAndSystemAndStatusNotAndIdNot(
                name, entity.getSystem(), StatusEnum.DELETED, entity.getId());
        if (duplicate) {
            throw ActingProfileException.duplicateName();
        }
        entity.setName(name);
        String description = request.getDescription();
        entity.setDescription(description == null || description.isBlank() ? null : description.trim());
    }

    private void rejectConfiguracoes(SystemScopeEnum system) {
        if (system == SystemScopeEnum.CFG) {
            throw ActingProfileException.systemNotAssignable();
        }
    }

    private void rejectPresetMutation(ActingProfile entity) {
        if (entity.isPreset()) {
            throw ActingProfileException.presetLocked();
        }
    }

    private void validateRequest(ActingProfileRequestDto request, UUID currentId) {
        if (!accessScopePolicy.isSystemContracted(request.getSystem())) {
            throw ActingProfileException.systemNotContracted();
        }
        String name = request.getName() == null ? "" : request.getName().trim();
        boolean duplicate = currentId == null
                ? repository.existsByNameIgnoreCaseAndSystemAndStatusNot(name, request.getSystem(), StatusEnum.DELETED)
                : repository.existsByNameIgnoreCaseAndSystemAndStatusNotAndIdNot(
                        name, request.getSystem(), StatusEnum.DELETED, currentId);
        if (duplicate) {
            throw ActingProfileException.duplicateName();
        }
    }
}
