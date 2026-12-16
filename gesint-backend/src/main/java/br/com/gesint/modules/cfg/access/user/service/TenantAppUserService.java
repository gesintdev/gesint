package br.com.gesint.modules.cfg.access.user.service;

import java.util.*;
import java.util.stream.Collectors;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.audit.trail.AuditActionEnum;
import br.com.gesint.core.audit.trail.AuditTrailEntry;
import br.com.gesint.core.audit.trail.AuditTrailRecorder;
import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.branch.BranchException;
import br.com.gesint.core.mail.AccountAccessMailer;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.service.ActingProfileAssignmentLookup;
import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.dp.organization.company.repository.CompanyRepository;
import br.com.gesint.modules.cfg.access.user.dto.AppUserRequestDto;
import br.com.gesint.modules.cfg.access.user.dto.AppUserResponseDto;
import br.com.gesint.modules.cfg.access.user.exception.TenantAppUserException;
import br.com.gesint.modules.cfg.access.user.mapper.TenantAppUserMapper;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.entity.Role;
import br.com.gesint.modules.root.entity.UserActingProfileAssignment;
import br.com.gesint.modules.root.entity.UserRoleAssignment;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.repository.RoleRepository;
import br.com.gesint.modules.root.repository.UserActingProfileAssignmentRepository;
import br.com.gesint.modules.root.repository.UserRoleAssignmentRepository;
import br.com.gesint.modules.root.security.AccessTokenSupport;
import br.com.gesint.modules.root.service.PasswordAccessCodeService;
import br.com.gesint.modules.root.security.SystemAdminUsers;

@Service
public class TenantAppUserService implements ITenantAppUserService {

    /**
     * Chave usada no cadastro quando o cliente ainda não tem filial. O vínculo é gravado com
     * company nula e vale para o cliente inteiro.
     */
    static final UUID UNSCOPED_BRANCH_ID = new UUID(0L, 0L);

    private final AppUserRepository appUserRepository;
    private final RoleRepository roleRepository;
    private final ActingProfileAssignmentLookup actingProfileLookup;
    private final CollaboratorRepository collaboratorRepository;
    private final UserRoleAssignmentRepository assignmentRepository;
    private final UserActingProfileAssignmentRepository actingProfileAssignmentRepository;
    private final CompanyRepository companyRepository;
    private final TenantAppUserMapper mapper;
    private final AuditTrailRecorder auditTrail;
    private final AccountAccessMailer accountAccessMailer;
    private final PasswordAccessCodeService passwordAccessCodeService;

    public TenantAppUserService(
        AppUserRepository appUserRepository,
        RoleRepository roleRepository,
        ActingProfileAssignmentLookup actingProfileLookup,
        CollaboratorRepository collaboratorRepository,
        UserRoleAssignmentRepository assignmentRepository,
        UserActingProfileAssignmentRepository actingProfileAssignmentRepository,
        CompanyRepository companyRepository,
        TenantAppUserMapper mapper,
        AuditTrailRecorder auditTrail,
        AccountAccessMailer accountAccessMailer,
        PasswordAccessCodeService passwordAccessCodeService) {
        this.appUserRepository = appUserRepository;
        this.roleRepository = roleRepository;
        this.actingProfileLookup = actingProfileLookup;
        this.collaboratorRepository = collaboratorRepository;
        this.assignmentRepository = assignmentRepository;
        this.actingProfileAssignmentRepository = actingProfileAssignmentRepository;
        this.companyRepository = companyRepository;
        this.mapper = mapper;
        this.auditTrail = auditTrail;
        this.accountAccessMailer = accountAccessMailer;
        this.passwordAccessCodeService = passwordAccessCodeService;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('user:read')")
    public List<AppUserResponseDto> findAll() {
        return appUserRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
            .filter(this::isVisible)
            .map(this::toResponse)
            .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('user:read')")
    public AppUserResponseDto findById(UUID id) {
        return toResponse(findVisibleUser(id));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('user:write')")
    public AppUserResponseDto create(AppUserRequestDto request) {
        validateCreate(request);
        Collaborator collaborator = resolveActiveCollaborator(request.getCollaboratorId());
        assertCollaboratorNotLinkedToSystemAdmin(collaborator.getId());
        AppUser user = AppUser.builder()
            .collaboratorId(collaborator.getId())
            .username(request.getUsername().trim())
            .name(Objects.isNull(request.getName()) ? collaborator.getFullName() : request.getName().trim())
            .email(request.getEmail().trim().toLowerCase())
            .passwordHash(null)
            .firstAccessCompleted(false)
            .status(StatusEnum.ACTIVE)
            .build();
        String plainToken = passwordAccessCodeService.issue(user, AccessTokenSupport.INVITE_TTL);
        AppUser saved = appUserRepository.save(user);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.CREATE, saved));
        replaceAssignments(saved, request);
        AppUserResponseDto response = toResponse(saved, collaborator);
        response.setAccessToken(plainToken);
        accountAccessMailer.sendFirstAccess(saved.getEmail(), plainToken, AccessTokenSupport.INVITE_TTL);
        return response;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('user:write')")
    public AppUserResponseDto reactivate(AppUserRequestDto request) {
        AppUser user = findDeletedUserForReactivation(request);
        assertMutableUser(user);
        validateUnique(request, user.getId());
        if (appUserRepository.existsByCollaboratorIdAndIdNotAndStatusNot(
            request.getCollaboratorId(), user.getId(), StatusEnum.DELETED)) {
            throw TenantAppUserException.collaboratorAlreadyLinked();
        }
        Collaborator collaborator = resolveActiveCollaborator(request.getCollaboratorId());
        assertCollaboratorNotLinkedToSystemAdmin(collaborator.getId());
        user.setStatus(StatusEnum.ACTIVE);
        user.setCollaboratorId(collaborator.getId());
        user.setUsername(request.getUsername().trim());
        user.setName(Objects.isNull(request.getName()) ? collaborator.getFullName() : request.getName().trim());
        user.setEmail(request.getEmail().trim().toLowerCase());
        AppUser saved = appUserRepository.save(user);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.ACTIVATE, saved));
        replaceAssignments(saved, request);
        return toResponse(saved, collaborator);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('user:write')")
    public AppUserResponseDto update(UUID id, AppUserRequestDto request) {
        AppUser user = findVisibleUser(id);
        assertMutableUser(user);
        validateUpdate(request, id);
        Collaborator collaborator = resolveActiveCollaborator(request.getCollaboratorId());
        assertCollaboratorNotLinkedToSystemAdmin(collaborator.getId());
        user.setCollaboratorId(collaborator.getId());
        user.setUsername(request.getUsername().trim());
        user.setEmail(request.getEmail().trim().toLowerCase());
        AppUser saved = appUserRepository.save(user);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.UPDATE, saved));
        replaceAssignments(saved, request);
        return toResponse(saved, collaborator);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('user:write')")
    public AppUserResponseDto resetPassword(UUID id) {
        AppUser user = findVisibleUser(id);
        assertMutableUser(user);
        user.setPasswordHash(null);
        String plainToken = passwordAccessCodeService.issue(user, AccessTokenSupport.INVITE_TTL);
        AppUser saved = appUserRepository.save(user);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.PASSWORD_RESET, saved));
        AppUserResponseDto response = toResponse(saved);
        response.setAccessToken(plainToken);
        accountAccessMailer.sendAccessReset(saved.getEmail(), plainToken, AccessTokenSupport.INVITE_TTL);
        return response;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('user:delete')")
    public void delete(UUID id) {
        AppUser user = findVisibleUser(id);
        assertMutableUser(user);
        user.setStatus(StatusEnum.DELETED);
        appUserRepository.save(user);
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.DELETE, user));
    }

    private AppUserResponseDto toResponse(AppUser user) {
        return toResponse(user, resolveCollaborator(user.getCollaboratorId()));
    }

    private AppUserResponseDto toResponse(AppUser user, Collaborator collaborator) {
        return mapper.toResponse(
            user,
            collaborator,
            loadRolesByBranch(user.getId()),
            loadActingProfilesByBranch(user.getId()));
    }

    private AppUser findVisibleUser(UUID id) {
        AppUser user = findUser(id);
        if (!isVisible(user)) {
            throw TenantAppUserException.notFound();
        }
        return user;
    }

    /**
     * O cadastro de usuarios nao mostra o admin do sistema, nem o proprio usuario logado (os dados
     * dele ficam em Meu perfil), nem quem so tem vinculo em outra filial. Usuario sem vinculo
     * nenhum continua visivel: ainda nao pertence a filial alguma.
     */
    private boolean isVisible(AppUser user) {
        if (SystemAdminUsers.isSystemAdmin(user)) {
            return false;
        }
        UUID currentUserId = SystemAdminUsers.currentUserId().orElse(null);
        if (user.getId().equals(currentUserId)) {
            return false;
        }
        UUID activeBranch = BranchContextHolder.getOptional().orElse(null);
        if (activeBranch == null) {
            return true;
        }
        List<UserRoleAssignment> assignments = assignmentRepository.findAllByUserId(user.getId());
        List<UserActingProfileAssignment> actingAssignments =
                actingProfileAssignmentRepository.findAllByUserId(user.getId());
        if (assignments.isEmpty() && actingAssignments.isEmpty()) {
            return true;
        }
        return assignments.stream().anyMatch(a -> a.getCompanyId() == null || activeBranch.equals(a.getCompanyId()))
                || actingAssignments.stream()
                        .anyMatch(a -> a.getCompanyId() == null || activeBranch.equals(a.getCompanyId()));
    }

    private AppUser findUser(UUID id) {
        return appUserRepository
            .findByIdWithRoles(id, StatusEnum.DELETED)
            .orElseThrow(TenantAppUserException::notFound);
    }

    private void assertMutableUser(AppUser user) {
        if (SystemAdminUsers.isSystemAdmin(user)) {
            throw TenantAppUserException.systemAdminImmutable();
        }
    }

    private void assertCollaboratorNotLinkedToSystemAdmin(UUID collaboratorId) {
        List<UUID> adminCollaboratorIds =
            appUserRepository.findCollaboratorIdsLinkedToSystemAdmin(StatusEnum.DELETED);
        if (adminCollaboratorIds.contains(collaboratorId)) {
            throw TenantAppUserException.notFound();
        }
    }

    private Collaborator resolveActiveCollaborator(UUID collaboratorId) {
        return collaboratorRepository
            .findByIdAndStatusNot(collaboratorId, StatusEnum.DELETED)
            .orElseThrow(TenantAppUserException::notFound);
    }

    private Collaborator resolveCollaborator(UUID collaboratorId) {
        if (collaboratorId == null) {
            return null;
        }
        return collaboratorRepository.findById(collaboratorId).orElse(null);
    }

    private void validateCreate(AppUserRequestDto request) {
        validateUnique(request, null);
        if (appUserRepository.existsByCollaboratorIdAndStatusNot(request.getCollaboratorId(), StatusEnum.DELETED)) {
            throw TenantAppUserException.collaboratorAlreadyLinked();
        }
    }

    private void validateUpdate(AppUserRequestDto request, UUID id) {
        validateUnique(request, id);
        if (appUserRepository.existsByCollaboratorIdAndIdNotAndStatusNot(
            request.getCollaboratorId(), id, StatusEnum.DELETED)) {
            throw TenantAppUserException.collaboratorAlreadyLinked();
        }
    }

    private void validateUnique(AppUserRequestDto request, UUID excludeId) {
        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();

        if (excludeId == null) {
            appUserRepository
                .findByUsername(username)
                .ifPresent(existing -> {
                    if (existing.getStatus() == StatusEnum.DELETED) {
                        throw TenantAppUserException.deletedUserExists();
                    }
                    throw TenantAppUserException.duplicateUsername();
                });
            appUserRepository
                .findByEmailIgnoreCase(email)
                .ifPresent(existing -> {
                    if (existing.getStatus() == StatusEnum.DELETED) {
                        throw TenantAppUserException.deletedUserExists();
                    }
                    throw TenantAppUserException.duplicateEmail();
                });
            return;
        }

        if (appUserRepository.existsByUsernameAndIdNot(username, excludeId)) {
            throw TenantAppUserException.duplicateUsername();
        }
        if (appUserRepository.existsByEmailAndIdNot(email, excludeId)) {
            throw TenantAppUserException.duplicateEmail();
        }
    }

    private AppUser findDeletedUserForReactivation(AppUserRequestDto request) {
        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();
        return appUserRepository
            .findByUsernameAndStatus(username, StatusEnum.DELETED)
            .or(() -> appUserRepository.findByEmailIgnoreCaseAndStatus(email, StatusEnum.DELETED))
            .orElseThrow(TenantAppUserException::notFound);
    }

    /**
     * Regrava os vinculos do usuario a partir do payload filial -> sistema -> perfis.
     *
     * A substituicao e total, como era antes com {@code setRoles}: o que nao vier no payload
     * deixa de valer. O mesmo vale para perfis de atuacao.
     */
    private void replaceAssignments(AppUser user, AppUserRequestDto request) {
        Set<UUID> previousRoleIds = assignedRoleIds(user.getId());
        replaceRoleAssignments(user, request.getRoleIdsByBranch());
        replaceActingProfileAssignments(user, request.getActingProfileIdsByBranch());
        recordProfileAssignmentChanges(user, previousRoleIds, assignedRoleIds(user.getId()));
    }

    private Set<UUID> assignedRoleIds(UUID userId) {
        return assignmentRepository.findAllByUserId(userId).stream()
                .map(UserRoleAssignment::getRoleId)
                .collect(Collectors.toSet());
    }

    /** Perfis ganhos ou perdidos (em qualquer filial) viram um evento de Acesso. */
    private void recordProfileAssignmentChanges(AppUser user, Set<UUID> previous, Set<UUID> current) {
        Set<UUID> added = new HashSet<>(current);
        added.removeAll(previous);
        Set<UUID> removed = new HashSet<>(previous);
        removed.removeAll(current);
        if (added.isEmpty() && removed.isEmpty()) {
            return;
        }
        Set<UUID> changed = new HashSet<>(added);
        changed.addAll(removed);
        Map<UUID, String> names = new HashMap<>();
        roleRepository.findAllById(changed).forEach(role -> names.put(role.getId(), role.getName()));
        List<String> parts = new ArrayList<>();
        if (!added.isEmpty()) {
            parts.add("+ " + joinRoleNames(added, names));
        }
        if (!removed.isEmpty()) {
            parts.add("- " + joinRoleNames(removed, names));
        }
        auditTrail.record(AuditTrailEntry.of(AuditActionEnum.PROFILE_ASSIGNMENT, user)
                .detail("(" + String.join("; ", parts) + ")"));
    }

    private static String joinRoleNames(Set<UUID> roleIds, Map<UUID, String> names) {
        return roleIds.stream()
                .map(id -> names.getOrDefault(id, id.toString()))
                .sorted(String.CASE_INSENSITIVE_ORDER)
                .collect(Collectors.joining(", "));
    }

    private void replaceRoleAssignments(
            AppUser user, Map<UUID, Map<SystemScopeEnum, List<UUID>>> roleIdsByBranch) {
        assignmentRepository.deleteAllByUserId(user.getId());
        assignmentRepository.flush();

        if (roleIdsByBranch == null || roleIdsByBranch.isEmpty()) {
            return;
        }

        Set<UUID> validBranchIds = validBranchIds();
        List<UserRoleAssignment> assignments = new ArrayList<>();
        for (Map.Entry<UUID, Map<SystemScopeEnum, List<UUID>>> branchEntry : roleIdsByBranch.entrySet()) {
            UUID branchId = branchEntry.getKey();
            UUID companyId = companyIdFor(branchId, validBranchIds);
            Map<SystemScopeEnum, List<UUID>> roleIdsBySystem = branchEntry.getValue();
            if (roleIdsBySystem == null) {
                continue;
            }
            for (SystemScopeEnum system : SystemScopeEnum.values()) {
                List<UUID> roleIds = roleIdsBySystem.get(system);
                if (roleIds == null) {
                    continue;
                }
                for (UUID roleId : roleIds) {
                    if (roleId == null) {
                        continue;
                    }
                    Role role = loadAssignableRole(roleId, system);
                    assignments.add(UserRoleAssignment.builder()
                            .userId(user.getId())
                            .roleId(role.getId())
                            .companyId(companyId)
                            .build());
                }
            }
        }
        assignmentRepository.saveAll(assignments);
    }

    private void replaceActingProfileAssignments(
            AppUser user, Map<UUID, Map<SystemScopeEnum, List<UUID>>> actingProfileIdsByBranch) {
        actingProfileAssignmentRepository.deleteAllByUserId(user.getId());
        actingProfileAssignmentRepository.flush();

        if (actingProfileIdsByBranch == null || actingProfileIdsByBranch.isEmpty()) {
            return;
        }

        Set<UUID> validBranchIds = validBranchIds();
        List<UserActingProfileAssignment> assignments = new ArrayList<>();
        for (Map.Entry<UUID, Map<SystemScopeEnum, List<UUID>>> branchEntry :
                actingProfileIdsByBranch.entrySet()) {
            UUID branchId = branchEntry.getKey();
            UUID companyId = companyIdFor(branchId, validBranchIds);
            Map<SystemScopeEnum, List<UUID>> profileIdsBySystem = branchEntry.getValue();
            if (profileIdsBySystem == null) {
                continue;
            }
            for (SystemScopeEnum system : SystemScopeEnum.values()) {
                List<UUID> profileIds = profileIdsBySystem.get(system);
                if (profileIds == null) {
                    continue;
                }
                for (UUID profileId : profileIds) {
                    if (profileId == null) {
                        continue;
                    }
                    ActingProfile profile = loadAssignableActingProfile(profileId, system, companyId);
                    assignments.add(UserActingProfileAssignment.builder()
                            .userId(user.getId())
                            .actingProfileId(profile.getId())
                            .companyId(companyId)
                            .build());
                }
            }
        }
        actingProfileAssignmentRepository.saveAll(assignments);
    }

    /** Filial real, ou vínculo sem filial quando o cliente ainda não tem estabelecimento. */
    private UUID companyIdFor(UUID branchId, Set<UUID> validBranchIds) {
        if (branchId != null && validBranchIds.contains(branchId)) {
            return branchId;
        }
        if (UNSCOPED_BRANCH_ID.equals(branchId) && validBranchIds.isEmpty()) {
            return null;
        }
        throw BranchException.notFound();
    }

    private static UUID branchKeyOf(UUID companyId) {
        return companyId != null ? companyId : UNSCOPED_BRANCH_ID;
    }

    private Set<UUID> validBranchIds() {
        return new HashSet<>(
                companyRepository.findAllByStatusNotOrderBySortOrderAscLegalNameAsc(StatusEnum.DELETED).stream()
                        .map(company -> company.getId())
                        .toList());
    }

    private Map<UUID, List<Role>> loadRolesByBranch(UUID userId) {
        List<UserRoleAssignment> assignments = assignmentRepository.findAllByUserId(userId);
        if (assignments.isEmpty()) {
            return Map.of();
        }
        Set<UUID> roleIds = assignments.stream().map(UserRoleAssignment::getRoleId).collect(Collectors.toSet());
        Map<UUID, Role> rolesById = new HashMap<>();
        roleRepository.findAllById(roleIds).forEach(role -> rolesById.put(role.getId(), role));

        Map<UUID, List<Role>> rolesByBranch = new LinkedHashMap<>();
        for (UserRoleAssignment assignment : assignments) {
            Role role = rolesById.get(assignment.getRoleId());
            if (role == null) {
                continue;
            }
            rolesByBranch
                    .computeIfAbsent(branchKeyOf(assignment.getCompanyId()), key -> new ArrayList<>())
                    .add(role);
        }
        return rolesByBranch;
    }

    private Map<UUID, List<ActingProfile>> loadActingProfilesByBranch(UUID userId) {
        List<UserActingProfileAssignment> assignments =
                actingProfileAssignmentRepository.findAllByUserId(userId);
        if (assignments.isEmpty()) {
            return Map.of();
        }
        Set<UUID> profileIds = assignments.stream()
                .map(UserActingProfileAssignment::getActingProfileId)
                .collect(Collectors.toSet());
        Map<UUID, ActingProfile> profilesById = new HashMap<>();
        actingProfileLookup.findAllByIds(profileIds).forEach(profile -> profilesById.put(profile.getId(), profile));

        Map<UUID, List<ActingProfile>> profilesByBranch = new LinkedHashMap<>();
        for (UserActingProfileAssignment assignment : assignments) {
            ActingProfile profile = profilesById.get(assignment.getActingProfileId());
            if (profile == null || profile.getStatus() == StatusEnum.DELETED) {
                continue;
            }
            profilesByBranch
                    .computeIfAbsent(branchKeyOf(assignment.getCompanyId()), key -> new ArrayList<>())
                    .add(profile);
        }
        return profilesByBranch;
    }

    private Role loadAssignableRole(UUID roleId, SystemScopeEnum expectedSystem) {
        Role role = roleRepository
            .findByIdWithPermissions(roleId, StatusEnum.DELETED)
            .filter(r -> r.isAssignableProfile() && r.getStatus() == StatusEnum.ACTIVE)
            .orElseThrow(TenantAppUserException::invalidRoleForSystem);
        if (role.getSystem() != expectedSystem) {
            throw TenantAppUserException.invalidRoleForSystem();
        }
        return role;
    }

    private ActingProfile loadAssignableActingProfile(
            UUID profileId, SystemScopeEnum expectedSystem, UUID assignmentCompanyId) {
        ActingProfile profile = actingProfileLookup
            .findActive(profileId)
            .orElseThrow(TenantAppUserException::invalidActingProfileForSystem);
        if (profile.getSystem() != expectedSystem) {
            throw TenantAppUserException.invalidActingProfileForSystem();
        }
        // Perfil de uma filial so pode ser atribuido nessa filial; o geral (sem filial) vale em todas.
        if (profile.getCompanyId() != null && !profile.getCompanyId().equals(assignmentCompanyId)) {
            throw TenantAppUserException.invalidActingProfileForSystem();
        }
        return profile;
    }
}
