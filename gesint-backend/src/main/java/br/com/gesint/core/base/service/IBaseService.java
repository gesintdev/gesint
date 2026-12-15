package br.com.gesint.core.base.service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.entity.StatusEnum;

public interface IBaseService<RequestDto, ResponseDto> {

    List<ResponseDto> findAll();

    List<ResponseDto> findAll(StatusEnum status);

    ResponseDto findById(UUID id);

    ResponseDto create(RequestDto request);

    ResponseDto update(UUID id, RequestDto request);

    void delete(UUID id);

    void activate(UUID id);

    void deactivate(UUID id);

    PageableResponseDto<ResponseDto> findPage(int page, int size);

    /**
     * Paginacao com filtros {@code filter.*}. Quem filtra sobrescreve com o proprio {@code @Transactional} e
     * {@code @PreAuthorize}; o {@code BaseController} so chama este metodo nesse caso, porque o default
     * chama {@code findPage(page, size)} sem passar pelo proxy e perderia as anotacoes do modulo.
     */
    default PageableResponseDto<ResponseDto> findPage(int page, int size, Map<String, List<String>> filters) {
        return findPage(page, size);
    }
}
