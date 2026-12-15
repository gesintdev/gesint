package br.com.gesint.core.base.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.LinkedMultiValueMap;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.IBaseService;
import br.com.gesint.core.entity.StatusEnum;

/**
 * O /page precisa passar pelo proxy do servico: sem isso o {@code @PreAuthorize} e o
 * {@code @Transactional} do modulo ficam de fora (lista sem permissao e erro de lazy load).
 */
class BaseControllerFindPageSecurityTest {

    private AnnotationConfigApplicationContext context;
    private SampleController controller;

    @BeforeEach
    void setUp() {
        context = new AnnotationConfigApplicationContext(Config.class);
        controller = new SampleController(context.getBean("sampleService", SampleService.class));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        context.close();
    }

    @Test
    void paginacaoSemPermissaoDeLeituraEBloqueada() {
        authenticateWith("other:read");

        assertThatThrownBy(() -> controller.findPage(0, 20, new LinkedMultiValueMap<>()))
                .isInstanceOf(AuthorizationDeniedException.class);
    }

    @Test
    void paginacaoComPermissaoDeLeituraResponde() {
        authenticateWith("sample:read");

        assertThat(controller.findPage(0, 20, new LinkedMultiValueMap<>()).getBody().getContent())
                .containsExactly("ok");
    }

    @Test
    void servicoQueFiltraRecebeOsFiltrosPeloProxy() {
        authenticateWith("sample:read");
        var filtered = new SampleController(context.getBean("filteringService", FilteringService.class));
        var params = new LinkedMultiValueMap<String, String>();
        params.add("filter.name", "Ana");
        params.add("page", "0");

        assertThat(filtered.findPage(0, 20, params).getBody().getContent()).containsExactly("name=[Ana]");
    }

    @Test
    void servicoQueFiltraTambemExigePermissao() {
        authenticateWith("other:read");
        var filtered = new SampleController(context.getBean("filteringService", FilteringService.class));

        assertThatThrownBy(() -> filtered.findPage(0, 20, new LinkedMultiValueMap<>()))
                .isInstanceOf(AuthorizationDeniedException.class);
    }

    private void authenticateWith(String authority) {
        SecurityContextHolder.getContext()
                .setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                        "user", null, List.of(new SimpleGrantedAuthority(authority))));
    }

    @Configuration
    @EnableMethodSecurity(proxyTargetClass = true)
    static class Config {
        @Bean
        SampleService sampleService() {
            return new SampleService();
        }

        @Bean
        FilteringService filteringService() {
            return new FilteringService();
        }
    }

    static class SampleController extends BaseController<String, String> {
        SampleController(IBaseService<String, String> service) {
            super(service);
        }
    }

    /** Igual a Admissao/Colaboradores: sobrescreve a paginacao com filtros e suas anotacoes. */
    static class FilteringService extends SampleService {
        @Override
        @PreAuthorize("hasAuthority('sample:read')")
        public PageableResponseDto<String> findPage(int page, int size, Map<String, List<String>> filters) {
            return PageableResponseDto.<String>builder()
                    .content(filters.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue()).toList())
                    .build();
        }
    }

    static class SampleService implements IBaseService<String, String> {
        @Override
        @PreAuthorize("hasAuthority('sample:read')")
        public PageableResponseDto<String> findPage(int page, int size) {
            return PageableResponseDto.<String>builder().content(List.of("ok")).page(page).size(size).build();
        }

        @Override
        public List<String> findAll() {
            return List.of();
        }

        @Override
        public List<String> findAll(StatusEnum status) {
            return List.of();
        }

        @Override
        public String findById(UUID id) {
            return null;
        }

        @Override
        public String create(String request) {
            return null;
        }

        @Override
        public String update(UUID id, String request) {
            return null;
        }

        @Override
        public void delete(UUID id) {}

        @Override
        public void activate(UUID id) {}

        @Override
        public void deactivate(UUID id) {}
    }
}
