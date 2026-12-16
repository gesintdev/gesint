package br.com.gesint.admin.modules.adminuser.service;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.admin.core.base.dto.PageableResponseDto;
import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.modules.adminuser.dto.AdminUserRequestDto;
import br.com.gesint.admin.modules.adminuser.dto.AdminUserResponseDto;
import br.com.gesint.admin.modules.adminuser.entity.AdminUser;
import br.com.gesint.admin.modules.adminuser.exception.AdminUserException;
import br.com.gesint.admin.modules.adminuser.mapper.AdminUserMapper;
import br.com.gesint.admin.modules.adminuser.repository.AdminUserRepository;
import br.com.gesint.admin.modules.platformemail.service.PlatformOutboundMail;
import br.com.gesint.admin.modules.root.security.AccessTokenSupport;
import br.com.gesint.admin.modules.root.service.PasswordAccessCodeService;

@Service
public class AdminUserService implements IAdminUserService {

    private final AdminUserRepository repository;
    private final AdminUserMapper mapper;
    private final PlatformOutboundMail platformOutboundMail;
    private final PasswordAccessCodeService passwordAccessCodeService;

    public AdminUserService(
            AdminUserRepository repository,
            AdminUserMapper mapper,
            PlatformOutboundMail platformOutboundMail,
            PasswordAccessCodeService passwordAccessCodeService) {
        this.repository = repository;
        this.mapper = mapper;
        this.platformOutboundMail = platformOutboundMail;
        this.passwordAccessCodeService = passwordAccessCodeService;
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public List<AdminUserResponseDto> findAll() {
        return repository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public AdminUserResponseDto findById(UUID id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('platform:admin')")
    public PageableResponseDto<AdminUserResponseDto> findPage(int page, int size) {
        var pageable = org.springframework.data.domain.PageRequest.of(page, size);
        var result = repository.findAll(pageable);
        var content = result.getContent().stream()
                .filter(e -> e.getStatus() != StatusEnum.DELETED)
                .map(mapper::toResponse)
                .toList();
        return PageableResponseDto.<AdminUserResponseDto>builder()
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
    public AdminUserResponseDto create(AdminUserRequestDto request) {
        if (repository.existsActiveByUsername(request.getUsername(), StatusEnum.DELETED)) {
            throw AdminUserException.usernameExists();
        }
        if (repository.existsActiveByEmail(request.getEmail(), StatusEnum.DELETED)) {
            throw AdminUserException.emailExists();
        }
        AdminUser entity = AdminUser.builder()
                .username(request.getUsername())
                .email(request.getEmail())
                .fullName(request.getFullName())
                .passwordHash(null)
                .firstAccessCompleted(false)
                .status(StatusEnum.ACTIVE)
                .build();
        String plainToken = passwordAccessCodeService.issue(entity, AccessTokenSupport.INVITE_TTL);
        AdminUserResponseDto response = mapper.toResponse(repository.save(entity));
        response.setAccessToken(plainToken);
        platformOutboundMail.sendAdminFirstAccess(entity.getEmail(), plainToken, AccessTokenSupport.INVITE_TTL);
        return response;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public AdminUserResponseDto update(UUID id, AdminUserRequestDto request) {
        AdminUser entity = findEntity(id);
        if (!entity.getUsername().equals(request.getUsername())
                && repository.existsActiveByUsername(request.getUsername(), StatusEnum.DELETED)) {
            throw AdminUserException.usernameExists();
        }
        if (!entity.getEmail().equals(request.getEmail())
                && repository.existsActiveByEmail(request.getEmail(), StatusEnum.DELETED)) {
            throw AdminUserException.emailExists();
        }
        mapper.updateEntity(entity, request);
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public AdminUserResponseDto resetAccess(UUID id) {
        AdminUser entity = findEntity(id);
        entity.setPasswordHash(null);
        String plainToken = passwordAccessCodeService.issue(entity, AccessTokenSupport.INVITE_TTL);
        AdminUserResponseDto response = mapper.toResponse(repository.save(entity));
        response.setAccessToken(plainToken);
        platformOutboundMail.sendAdminAccessReset(entity.getEmail(), plainToken, AccessTokenSupport.INVITE_TTL);
        return response;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public void delete(UUID id) {
        AdminUser entity = findEntity(id);
        entity.setStatus(StatusEnum.DELETED);
        repository.save(entity);
    }

    private AdminUser findEntity(UUID id) {
        return repository.findByIdAndStatusNot(id, StatusEnum.DELETED).orElseThrow(AdminUserException::notFound);
    }
}
