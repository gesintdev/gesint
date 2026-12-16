package br.com.gesint.modules.talent.account.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantResolver;
import br.com.gesint.modules.talent.account.dto.TalentHandoffDto;
import br.com.gesint.modules.talent.account.dto.TalentHandoffIdentity;
import br.com.gesint.modules.talent.account.dto.TalentHandoffRequestDto;
import br.com.gesint.modules.talent.account.dto.TalentHandoffTargetDto;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.exception.TalentAccountException;
import br.com.gesint.modules.talent.account.repository.TalentAccountRepository;
import br.com.gesint.modules.talent.shared.SlidingWindowLimiter;

/**
 * Login da conta Gesint levado ao portal de uma empresa. A pagina de carreiras da empresa abre a tela de login do
 * site ({@code www.gesint.com.br/account/login}) num popup; depois do login o site pede aqui um codigo de uso unico e
 * leva o popup ao portal da empresa, que troca o codigo pelo token de candidato daquela empresa.
 *
 * <ul>
 *   <li>A empresa e resolvida pelo mesmo {@link TenantResolver} das requisicoes: bloqueada, inativa ou nao pronta
 *       e recusada, e o destino e sempre o endereco conhecido dela (nada de redirecionamento aberto).</li>
 *   <li>O codigo tem 256 bits aleatorios, vale {@link #CODE_TTL}, uma vez, so na empresa emitida. So o hash
 *       SHA-256 fica no banco. Vai no fragmento da URL, que nao chega a servidor nenhum.</li>
 * </ul>
 */
@Service
public class TalentHandoffService {

    static final Duration CODE_TTL = Duration.ofSeconds(60);
    private static final Pattern COMPANY = Pattern.compile("^[a-z0-9][a-z0-9_-]{0,62}$");
    /** Paginas do portal da empresa para onde o login pode voltar. */
    private static final Pattern DESTINATION =
            Pattern.compile("^/careers(/[a-z0-9-]{1,160}){0,2}(\\?token=[A-Za-z0-9._~-]{1,512})?$");
    private static final Pattern REF = Pattern.compile("^[A-Za-z0-9_-]{16,64}$");
    private static final String DEFAULT_DESTINATION = "/careers/portal";
    private static final int MAX_EXCHANGES = 30;
    private static final Duration EXCHANGE_WINDOW = Duration.ofMinutes(10);

    private final TalentAccountRepository repository;
    private final TalentAccountService accountService;
    private final TenantResolver tenantResolver;
    private final ClientPublicUrl clientPublicUrl;
    private final SecureRandom random = new SecureRandom();
    private final SlidingWindowLimiter exchangeLimiter =
            new SlidingWindowLimiter(MAX_EXCHANGES, EXCHANGE_WINDOW, Clock.systemUTC());

    public TalentHandoffService(
            TalentAccountRepository repository,
            TalentAccountService accountService,
            TenantResolver tenantResolver,
            ClientPublicUrl clientPublicUrl) {
        this.repository = repository;
        this.accountService = accountService;
        this.tenantResolver = tenantResolver;
        this.clientPublicUrl = clientPublicUrl;
    }

    /** Nome da empresa para a tela de login do site ("para continuar em ..."). */
    public TalentHandoffTargetDto target(String company) {
        return new TalentHandoffTargetDto(displayName(resolveCompany(company)));
    }

    /**
     * E-mails de codigo pedidos a partir da pagina de uma empresa levam o nome dela e o link da pagina de carreiras.
     * Empresa vazia ou desconhecida: e-mail da Gesint (o pedido nao falha por isso).
     */
    public TalentEmailAccountService.Brand brand(String company) {
        if (company == null || company.isBlank()) {
            return null;
        }
        try {
            TenantContext tenant = resolveCompany(company);
            return new TalentEmailAccountService.Brand(displayName(tenant), clientPublicUrl.appBase(tenant.slug()) + "/careers");
        } catch (BusinessException ex) {
            return null;
        }
    }

    /** Emite o codigo para a empresa e devolve o endereco de volta ao portal dela. */
    public TalentHandoffDto create(String sessionToken, TalentHandoffRequestDto request) {
        TalentIdentity identity = accountService.requireIdentity(sessionToken);
        TenantContext tenant = resolveCompany(request.company());

        byte[] raw = new byte[32];
        random.nextBytes(raw);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        repository.createHandoff(
                hash(code), identity.id(), tenant.clientId(), tenant.slug(), tenant.schema(), Instant.now().plus(CODE_TTL));

        StringBuilder url = new StringBuilder(clientPublicUrl.appBase(tenant.slug()))
                .append("/careers/portal/retorno#code=").append(code)
                .append("&next=").append(URLEncoder.encode(safeDestination(request.next()), StandardCharsets.UTF_8));
        String ref = safeRef(request.ref());
        if (ref != null) {
            url.append("&ref=").append(ref);
        }
        if (request.popup()) {
            url.append("&popup=1");
        }
        return new TalentHandoffDto(url.toString());
    }

    /**
     * Gasta o codigo no portal da empresa em que a requisicao chegou. Codigo de outra empresa, vencido ou ja usado
     * da o mesmo erro, sem dizer qual.
     */
    public TalentHandoffIdentity consume(String code, TenantContext tenant) {
        if (!exchangeLimiter.tryAcquire(SlidingWindowLimiter.currentAddress())) {
            throw TalentAccountException.tooManyLogins();
        }
        if (code == null || code.length() < 20 || code.length() > 100 || tenant == null || tenant.clientId() == null) {
            throw TalentAccountException.handoffInvalid();
        }
        return repository
                .consumeHandoff(hash(code), tenant.clientId(), tenant.schema())
                .orElseThrow(TalentAccountException::handoffInvalid);
    }

    /** Depois do login na empresa: liga a conta Gesint ao candidato dela pelo e-mail verificado. */
    public void link(TalentHandoffIdentity identity, TenantContext tenant) {
        accountService.linkCompany(identity.identity(), tenant);
    }

    static String safeDestination(String destination) {
        if (destination == null || destination.isBlank()) {
            return DEFAULT_DESTINATION;
        }
        String value = destination.trim();
        return DESTINATION.matcher(value).matches() ? value : DEFAULT_DESTINATION;
    }

    static String safeRef(String ref) {
        return ref != null && REF.matcher(ref).matches() ? ref : null;
    }

    private static String displayName(TenantContext tenant) {
        return tenant.name() == null || tenant.name().isBlank() ? tenant.slug() : tenant.name();
    }

    private TenantContext resolveCompany(String company) {
        String key = company == null ? "" : company.trim().toLowerCase(Locale.ROOT);
        if (!COMPANY.matcher(key).matches()) {
            throw TalentAccountException.handoffTargetInvalid();
        }
        TenantContext tenant;
        try {
            tenant = tenantResolver.resolve(null, key).orElseThrow(TalentAccountException::handoffTargetInvalid);
            tenantResolver.validate(tenant);
        } catch (BusinessException ex) {
            // Bloqueada, inativa ou inexistente: o site so ve "nao encontramos".
            throw TalentAccountException.handoffTargetInvalid();
        }
        if (tenant.clientId() == null || tenant.schema() == null || tenant.slug() == null) {
            throw TalentAccountException.handoffTargetInvalid();
        }
        return tenant;
    }

    static String hash(String code) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
