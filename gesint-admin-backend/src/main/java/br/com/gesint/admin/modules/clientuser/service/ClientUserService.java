package br.com.gesint.admin.modules.clientuser.service;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.admin.core.base.dto.PageableResponseDto;
import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.modules.client.entity.Client;
import br.com.gesint.admin.modules.client.entity.TenantProvisioningStatusEnum;
import br.com.gesint.admin.modules.client.repository.ClientRepository;
import br.com.gesint.admin.modules.client.service.TenantUserProvisioner;
import br.com.gesint.admin.modules.clientcontractedsystem.dto.ClientContractedSystemResponseDto;
import br.com.gesint.admin.modules.clientcontractedsystem.service.IClientContractedSystemService;
import br.com.gesint.admin.modules.clientenvironmentconfig.entity.ClientEnvironmentConfig;
import br.com.gesint.admin.modules.clientenvironmentconfig.repository.ClientEnvironmentConfigRepository;
import br.com.gesint.admin.modules.clientuser.dto.ClientUserRequestDto;
import br.com.gesint.admin.modules.clientuser.dto.ClientUserResponseDto;
import br.com.gesint.admin.modules.clientuser.entity.ClientUser;
import br.com.gesint.admin.modules.clientuser.exception.ClientUserException;
import br.com.gesint.admin.modules.clientuser.repository.ClientUserRepository;
import br.com.gesint.admin.modules.platformemail.service.ClientFirstAccessMailContext;
import br.com.gesint.admin.modules.platformemail.service.PlatformOutboundMail;
import br.com.gesint.admin.modules.root.security.AccessTokenSupport;

@Service
public class ClientUserService implements IClientUserService {

    private static final DateTimeFormatter MAIL_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final ClientUserRepository clientUserRepository;
    private final ClientRepository clientRepository;
    private final ClientEnvironmentConfigRepository environmentConfigRepository;
    private final TenantUserProvisioner tenantUserProvisioner;
    private final IClientContractedSystemService contractedSystemService;
    private final PlatformOutboundMail platformOutboundMail;
    private final PasswordEncoder passwordEncoder;

    public ClientUserService(
            ClientUserRepository clientUserRepository,
            ClientRepository clientRepository,
            ClientEnvironmentConfigRepository environmentConfigRepository,
            TenantUserProvisioner tenantUserProvisioner,
            IClientContractedSystemService contractedSystemService,
            PlatformOutboundMail platformOutboundMail,
            PasswordEncoder passwordEncoder) {
        this.clientUserRepository = clientUserRepository;
        this.clientRepository = clientRepository;
        this.environmentConfigRepository = environmentConfigRepository;
        this.tenantUserProvisioner = tenantUserProvisioner;
        this.contractedSystemService = contractedSystemService;
        this.platformOutboundMail = platformOutboundMail;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public List<ClientUserResponseDto> findAll() {
        return clientUserRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public List<ClientUserResponseDto> findAllByClientId(UUID clientId) {
        return clientUserRepository.findAllByClientIdAndStatusNot(clientId, StatusEnum.DELETED).stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public ClientUserResponseDto findById(UUID id) {
        return toResponse(findEntity(id));
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public PageableResponseDto<ClientUserResponseDto> findPage(int page, int size) {
        var result = clientUserRepository.findAll(PageRequest.of(page, size));
        var content = result.getContent().stream()
                .filter(e -> e.getStatus() != StatusEnum.DELETED)
                .map(this::toResponse)
                .toList();
        return PageableResponseDto.<ClientUserResponseDto>builder()
                .content(content)
                .page(page)
                .size(size)
                .totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .build();
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public ClientUserResponseDto create(ClientUserRequestDto request) {
        Client client = clientRepository
                .findByIdAndStatusNot(request.getClientId(), StatusEnum.DELETED)
                .orElseThrow(ClientUserException::clientNotFound);

        validateUniqueCredentials(request.getClientId(), null, request.getUsername(), request.getEmail());

        String plainToken = AccessTokenSupport.generateCode();
        ClientUser link = ClientUser.builder()
                .clientId(client.getId())
                .username(request.getUsername().trim())
                .email(request.getEmail().trim())
                .passwordHash(null)
                .accessTokenHash(passwordEncoder.encode(plainToken))
                .accessTokenExpiresAt(OffsetDateTime.now().plus(AccessTokenSupport.INVITE_TTL))
                .firstAccessCompleted(false)
                .displayName(
                        StringUtils.hasText(request.getDisplayName())
                                ? request.getDisplayName()
                                : request.getUsername())
                .status(StatusEnum.ACTIVE)
                .build();
        link = clientUserRepository.save(link);

        ClientEnvironmentConfig config = findEnvironmentConfig(client.getId());
        if (config != null && config.getProvisioningStatus() == TenantProvisioningStatusEnum.READY) {
            tenantUserProvisioner.provisionUser(config, link);
        }

        ClientUserResponseDto response = toResponse(link, client);
        response.setAccessToken(plainToken);
        platformOutboundMail.sendClientFirstAccess(
                link.getEmail(), plainToken, client.getSlug(), buildFirstAccessMailContext(link, client),
                AccessTokenSupport.INVITE_TTL);
        return response;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public ClientUserResponseDto update(UUID id, ClientUserRequestDto request) {
        ClientUser link = findEntity(id);
        Client client = clientRepository
                .findByIdAndStatusNot(request.getClientId(), StatusEnum.DELETED)
                .orElseThrow(ClientUserException::clientNotFound);

        validateUniqueCredentials(request.getClientId(), id, request.getUsername(), request.getEmail());

        link.setClientId(client.getId());
        link.setUsername(request.getUsername().trim());
        link.setEmail(request.getEmail().trim());
        link.setDisplayName(
                StringUtils.hasText(request.getDisplayName()) ? request.getDisplayName() : request.getUsername());
        clientUserRepository.save(link);

        ClientEnvironmentConfig config = findEnvironmentConfig(client.getId());
        if (link.getTenantAppUserId() != null
                && config != null
                && config.getProvisioningStatus() == TenantProvisioningStatusEnum.READY) {
            tenantUserProvisioner.syncTenantUserProfile(config, link);
        }

        return toResponse(link, client);
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public ClientUserResponseDto resetAccess(UUID id) {
        ClientUser link = findEntity(id);
        String plainToken = AccessTokenSupport.generateCode();
        link.setPasswordHash(null);
        link.setAccessTokenHash(passwordEncoder.encode(plainToken));
        link.setAccessTokenExpiresAt(OffsetDateTime.now().plus(AccessTokenSupport.INVITE_TTL));
        clientUserRepository.save(link);

        ClientEnvironmentConfig config = findEnvironmentConfig(link.getClientId());
        if (config != null && config.getProvisioningStatus() == TenantProvisioningStatusEnum.READY) {
            if (link.getTenantAppUserId() != null) {
                tenantUserProvisioner.syncTenantUserCredentials(config, link);
            } else {
                // Usuário criado antes do schema ficar READY: gera token no admin e provisiona no tenant.
                tenantUserProvisioner.provisionUser(config, link);
            }
        }

        Client client = clientRepository.findById(link.getClientId()).orElse(null);
        ClientUserResponseDto response = toResponse(link, client);
        response.setAccessToken(plainToken);
        platformOutboundMail.sendClientFirstAccess(
                link.getEmail(),
                plainToken,
                client != null ? client.getSlug() : null,
                client == null ? null : buildFirstAccessMailContext(link, client),
                AccessTokenSupport.INVITE_TTL);
        return response;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public void delete(UUID id) {
        ClientUser link = findEntity(id);
        link.setStatus(StatusEnum.DELETED);
        clientUserRepository.save(link);

        if (link.getTenantAppUserId() != null) {
            ClientEnvironmentConfig config = findEnvironmentConfig(link.getClientId());
            tenantUserProvisioner.deactivateTenantUser(config, link.getTenantAppUserId());
        }
    }

    private ClientEnvironmentConfig findEnvironmentConfig(UUID clientId) {
        return environmentConfigRepository
                .findByClientIdAndStatusNot(clientId, StatusEnum.DELETED)
                .orElse(null);
    }

    private void validateUniqueCredentials(UUID clientId, UUID id, String username, String email) {
        String normalizedUsername = username.trim();
        String normalizedEmail = email.trim();
        UUID excludeId = id != null ? id : UUID.fromString("00000000-0000-0000-0000-000000000000");

        if (clientUserRepository.existsByClientIdAndUsernameIgnoreCaseAndStatusNotAndIdNot(
                clientId, normalizedUsername, StatusEnum.DELETED, excludeId)) {
            throw ClientUserException.usernameExists();
        }
        if (clientUserRepository.existsByEmailIgnoreCaseAndStatusNotAndIdNot(
                normalizedEmail, StatusEnum.DELETED, excludeId)) {
            throw ClientUserException.emailExists();
        }
    }

    private ClientUser findEntity(UUID id) {
        return clientUserRepository
                .findByIdAndStatusNot(id, StatusEnum.DELETED)
                .orElseThrow(ClientUserException::notFound);
    }

    private ClientUserResponseDto toResponse(ClientUser link) {
        Client client = clientRepository.findById(link.getClientId()).orElse(null);
        return toResponse(link, client);
    }

    private ClientFirstAccessMailContext buildFirstAccessMailContext(ClientUser link, Client client) {
        List<ClientContractedSystemResponseDto> systems =
                contractedSystemService.findAllByClientId(client.getId());
        return ClientFirstAccessMailContext.builder()
                .clientName(client.getName())
                .clientLegalName(client.getLegalName())
                .slug(client.getSlug())
                .displayName(link.getDisplayName())
                .username(link.getUsername())
                .email(link.getEmail())
                .systems(systems.stream()
                        .map(system -> ClientFirstAccessMailContext.ContractedSystemLine.builder()
                                .name(system.getName() != null ? system.getName() : system.getModuleName())
                                .moduleKey(system.getProductSystemKey())
                                .contractType(system.getContractType())
                                .contractDate(
                                        system.getContractDate() == null
                                                ? null
                                                : MAIL_DATE.format(system.getContractDate()))
                                .endDate(
                                        system.getEndDate() == null
                                                ? null
                                                : MAIL_DATE.format(system.getEndDate()))
                                .withAi(system.isWithAi())
                                .operationalStatus(system.getOperationalStatus())
                                .build())
                        .toList())
                .build();
    }

    private ClientUserResponseDto toResponse(ClientUser link, Client client) {
        return ClientUserResponseDto.builder()
                .id(link.getId())
                .code(link.getCode())
                .status(link.getStatus())
                .clientId(link.getClientId())
                .clientName(client != null ? client.getName() : null)
                .appUserId(link.getTenantAppUserId())
                .username(link.getUsername())
                .email(link.getEmail())
                .displayName(link.getDisplayName())
                .firstAccessCompleted(link.isFirstAccessCompleted())
                .provisionedAt(link.getProvisionedAt())
                .createdAt(link.getCreatedAt())
                .updatedAt(link.getUpdatedAt())
                .build();
    }
}
