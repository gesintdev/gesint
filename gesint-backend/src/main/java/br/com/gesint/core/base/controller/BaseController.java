package br.com.gesint.core.base.controller;

import jakarta.validation.Valid;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.aop.support.AopUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.IBaseService;
import br.com.gesint.core.entity.StatusEnum;

/**
 * CRUD REST padrão. RBAC por módulo fica no {@link IBaseService} (ex.: {@code PersonService}).
 */
public abstract class BaseController<RequestDto, ResponseDto> {

    private final IBaseService<RequestDto, ResponseDto> service;
    private final boolean serviceFiltersPage;

    protected BaseController(IBaseService<RequestDto, ResponseDto> service) {
        this.service = service;
        this.serviceFiltersPage = overridesFilteredFindPage(service);
    }

    @GetMapping
    public ResponseEntity<List<ResponseDto>> findAll(
            @RequestParam(defaultValue = "ACTIVE") StatusEnum status) {
        return ResponseEntity.ok(service.findAll(status));
    }

    @GetMapping("/page")
    public ResponseEntity<PageableResponseDto<ResponseDto>> findPage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam MultiValueMap<String, String> params) {
        // Sem override dos filtros, o default chamaria findPage(page, size) fora do proxy:
        // sem @Transactional (lazy load quebra) e sem @PreAuthorize do modulo.
        if (!serviceFiltersPage) {
            return ResponseEntity.ok(service.findPage(page, size));
        }
        return ResponseEntity.ok(service.findPage(page, size, extractFilters(params)));
    }

    private static boolean overridesFilteredFindPage(IBaseService<?, ?> service) {
        try {
            Method method = AopUtils.getTargetClass(service).getMethod("findPage", int.class, int.class, Map.class);
            return !method.getDeclaringClass().equals(IBaseService.class);
        } catch (NoSuchMethodException ex) {
            return false;
        }
    }

    private static Map<String, List<String>> extractFilters(MultiValueMap<String, String> params) {
        return params.entrySet().stream()
                .filter(entry -> entry.getKey().startsWith("filter."))
                .collect(Collectors.toMap(entry -> entry.getKey().substring("filter.".length()), Map.Entry::getValue));
    }

    private static final String UUID_PATH = "/{id:[0-9a-fA-F\\-]{36}}";

    @GetMapping(UUID_PATH)
    public ResponseEntity<ResponseDto> findById(@PathVariable UUID id) {
        return ResponseEntity.ok(service.findById(id));
    }

    @PostMapping
    public ResponseEntity<ResponseDto> create(@Valid @RequestBody RequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @PutMapping(UUID_PATH)
    public ResponseEntity<ResponseDto> update(@PathVariable UUID id, @Valid @RequestBody RequestDto request) {
        return ResponseEntity.ok(service.update(id, request));
    }

    @PutMapping(UUID_PATH + "/activate")
    public ResponseEntity<Void> activate(@PathVariable UUID id) {
        service.activate(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping(UUID_PATH + "/deactivate")
    public ResponseEntity<Void> deactivate(@PathVariable UUID id) {
        service.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping(UUID_PATH)
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
