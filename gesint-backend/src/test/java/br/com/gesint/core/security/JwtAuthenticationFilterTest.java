package br.com.gesint.core.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.core.branch.BranchContextHolder;
import br.com.gesint.core.tenant.MultiTenantProperties;
import br.com.gesint.core.tenant.TenantAuthValidator;
import br.com.gesint.core.tenant.TenantHttpResponses;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private MultiTenantProperties multiTenantProperties;

    @Mock
    private TenantAuthValidator tenantAuthValidator;

    @Mock
    private TenantHttpResponses tenantHttpResponses;

    @Mock
    private JdbcTemplate jdbcTemplate;

    @InjectMocks
    private JwtAuthenticationFilter filter;

    private final UUID userId = UUID.fromString("11111111-1111-4111-8111-111111111111");
    private final String headquarters = "aaaaaaaa-0001-4000-8000-000000000001";
    private final String branch = "aaaaaaaa-0002-4000-8000-000000000002";

    @BeforeEach
    void setUp() {
        when(multiTenantProperties.isEnabled()).thenReturn(false);
        lenient().when(jdbcTemplate.queryForList(anyString(), org.mockito.ArgumentMatchers.eq(String.class)))
                .thenReturn(List.of("collaborator:read", "role:read"));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        BranchContextHolder.clear();
    }

    @Test
    void globalAdminKeepsTheWildcardInEveryBranch() throws Exception {
        BranchContextHolder.set(UUID.fromString(branch));
        authenticate(List.of(AuthorityWildcards.UNRESTRICTED));

        assertThat(authorities()).contains(AuthorityWildcards.UNRESTRICTED, "collaborator:read", "role:read");
    }

    @Test
    void globalAdminKeepsTheWildcardWithoutActiveBranch() throws Exception {
        authenticate(List.of(AuthorityWildcards.UNRESTRICTED));

        assertThat(authorities()).contains(AuthorityWildcards.UNRESTRICTED);
    }

    @Test
    void regularProfileNeverReceivesTheWildcard() throws Exception {
        BranchContextHolder.set(UUID.fromString(headquarters));
        authenticate(List.of("collaborator:read"));

        // Acesso de gestao ganha o sino (NotificationInboxAccess), mas nunca o curinga.
        assertThat(authorities()).containsExactly("collaborator:read", "notification:read", "notification:write");
    }

    private void authenticate(List<String> permissions) throws Exception {
        Claims claims = Jwts.claims()
                .subject(userId.toString())
                .add("type", "access")
                .add("permissions", permissions)
                .add(JwtService.CLAIM_BRANCH_IDS, List.of(headquarters, branch))
                .add(JwtService.CLAIM_BRANCH_PERMISSIONS, Map.of())
                .build();
        when(jwtService.parseClaims("token")).thenReturn(claims);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer token");
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
    }

    private List<String> authorities() {
        return SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();
    }
}
