package br.com.gesint.modules.talent.account.service;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.mail.CandidateEmail;
import br.com.gesint.core.mail.EmailSendResult;
import br.com.gesint.core.mail.EmailService;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.modules.talent.account.dto.TalentEmailCode;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.dto.TalentPasswordLogin;
import br.com.gesint.modules.talent.account.dto.TalentSessionDto;
import br.com.gesint.modules.talent.account.exception.TalentAccountException;
import br.com.gesint.modules.talent.account.repository.TalentAccountRepository;
import br.com.gesint.modules.talent.shared.SlidingWindowLimiter;

/**
 * Conta Gesint por e-mail e senha. A conta so nasce depois que o candidato digita o codigo enviado ao e-mail, entao
 * todo e-mail de conta e verificado (o vinculo com as candidaturas de cada empresa depende disso).
 *
 * <ul>
 *   <li>Codigo de 6 digitos, 10 minutos, 5 tentativas; guardado so com hash (BCrypt).</li>
 *   <li>Reenvio depois de 1 minuto, no maximo 5 codigos por hora para o mesmo e-mail; limites por IP.</li>
 *   <li>Nao revela se o e-mail ja tem conta: quem tenta cadastrar e-mail existente recebe no proprio e-mail o aviso
 *       para entrar; "esqueci minha senha" responde igual para qualquer e-mail.</li>
 * </ul>
 */
@Service
public class TalentEmailAccountService {

    private static final Logger log = LoggerFactory.getLogger(TalentEmailAccountService.class);

    static final String SIGNUP = "SIGNUP";
    static final String PASSWORD_RESET = "PASSWORD_RESET";
    static final Duration CODE_TTL = Duration.ofMinutes(10);
    static final int MAX_ATTEMPTS = 5;
    static final Duration RESEND_COOLDOWN = Duration.ofMinutes(1);
    static final int MAX_SENDS_PER_HOUR = 5;

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]{1,64}@[^\\s@]{1,190}\\.[^\\s@]{2,}$");
    private static final Pattern LETTER = Pattern.compile("\\p{L}");
    private static final Pattern DIGIT = Pattern.compile("\\d");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TalentAccountRepository repository;
    private final TalentAccountService accountService;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final ClientPublicUrl clientPublicUrl;
    private final SlidingWindowLimiter sendLimiter;
    private final SlidingWindowLimiter checkLimiter;
    /** Hash de referencia: o login com e-mail inexistente gasta o mesmo tempo que uma senha errada. */
    private final String dummyHash;

    public TalentEmailAccountService(
            TalentAccountRepository repository,
            TalentAccountService accountService,
            PasswordEncoder passwordEncoder,
            EmailService emailService,
            ClientPublicUrl clientPublicUrl) {
        this.repository = repository;
        this.accountService = accountService;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.clientPublicUrl = clientPublicUrl;
        this.sendLimiter = new SlidingWindowLimiter(10, Duration.ofMinutes(10), Clock.systemUTC());
        this.checkLimiter = new SlidingWindowLimiter(30, Duration.ofMinutes(10), Clock.systemUTC());
        this.dummyHash = passwordEncoder.encode("gesint-dummy-password-1");
    }

    /**
     * Quem manda o e-mail: o site (conta Gesint) ou a pagina de carreiras de uma empresa. A conta e a mesma; muda
     * o nome no assunto e no texto, e o link de entrada.
     *
     * @param company nome da empresa; null quando o pedido vem do site
     * @param loginUrl tela de entrada para quem ja tem conta
     */
    public record Brand(String company, String loginUrl) {

        boolean site() {
            return company == null || company.isBlank();
        }
    }

    private Brand orSite(Brand brand) {
        return brand == null ? siteBrand() : brand;
    }

    private Brand siteBrand() {
        return new Brand(null, clientPublicUrl.siteBase() + "/account/login");
    }

    /** Pede a criacao da conta: manda o codigo ao e-mail. A conta ainda nao existe. */
    public void startSignup(String fullName, String email, String password) {
        startSignup(fullName, email, password, siteBrand());
    }

    public void startSignup(String fullName, String email, String password, Brand brand) {
        brand = orSite(brand);
        throttle(sendLimiter);
        String name = normalizeName(fullName);
        String address = normalizeEmail(email);
        validatePassword(password);
        if (repository.emailExists(address)) {
            sendAlreadyRegistered(address, brand);
            return;
        }
        issueCode(SIGNUP, address, name, passwordEncoder.encode(password), brand);
    }

    /** Novo codigo para um cadastro pendente; sem cadastro pendente, nada acontece (mesma resposta). */
    public void resendSignup(String email) {
        resendSignup(email, siteBrand());
    }

    public void resendSignup(String email, Brand brand) {
        brand = orSite(brand);
        throttle(sendLimiter);
        String address = normalizeEmail(email);
        Optional<TalentEmailCode> pending = repository.findEmailCode(SIGNUP, address);
        if (pending.isEmpty()) {
            return;
        }
        issueCode(SIGNUP, address, pending.get().fullName(), pending.get().passwordHash(), brand);
    }

    /** Confere o codigo, cria a conta e ja abre a sessao. */
    public TalentSessionDto confirmSignup(String email, String code) {
        return accountService.openSession(confirmSignupIdentity(email, code));
    }

    /** Confere o codigo e cria a conta; quem chama abre a sessao (site ou portal da empresa). */
    public TalentIdentity confirmSignupIdentity(String email, String code) {
        throttle(checkLimiter);
        String address = normalizeEmail(email);
        TalentEmailCode pending = repository.findEmailCode(SIGNUP, address).orElseThrow(TalentAccountException::codeExpired);
        verify(pending, code);
        TalentIdentity identity = repository
                .createPasswordIdentity(pending.email(), pending.fullName(), pending.passwordHash())
                .orElseThrow(TalentAccountException::emailTaken);
        repository.deleteEmailCode(pending.id());
        return identity;
    }

    public TalentSessionDto login(String email, String password) {
        return accountService.openSession(authenticate(email, password));
    }

    /** Confere e-mail e senha; erro unico para e-mail inexistente e senha errada, no mesmo tempo. */
    public TalentIdentity authenticate(String email, String password) {
        throttle(checkLimiter);
        String address = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        Optional<TalentPasswordLogin> found = address.isEmpty() ? Optional.empty() : repository.findPasswordLogin(address);
        String hash = found.map(TalentPasswordLogin::passwordHash).orElse(null);
        boolean matches = passwordEncoder.matches(password == null ? "" : password, hash == null ? dummyHash : hash);
        if (!matches || hash == null || !found.get().identity().active()) {
            throw TalentAccountException.passwordLoginInvalid();
        }
        repository.touchLogin(found.get().identity().id());
        return found.get().identity();
    }

    /** Manda o codigo para criar uma nova senha. Responde igual exista ou nao a conta. */
    public void forgotPassword(String email) {
        forgotPassword(email, siteBrand());
    }

    public void forgotPassword(String email, Brand brand) {
        brand = orSite(brand);
        throttle(sendLimiter);
        String address = normalizeEmail(email);
        Optional<TalentPasswordLogin> found = repository.findPasswordLogin(address);
        if (found.isEmpty() || !found.get().identity().active()) {
            return;
        }
        try {
            issueCode(PASSWORD_RESET, found.get().identity().email(), null, null, brand);
        } catch (BusinessException ex) {
            // Reenvio cedo demais: o codigo anterior continua valendo; a resposta nao muda.
            log.debug("Codigo de nova senha nao reenviado: {}", ex.getMessage());
        }
    }

    /** Confere o codigo, grava a nova senha, encerra as outras sessoes e abre uma nova. */
    public TalentSessionDto resetPassword(String email, String code, String newPassword) {
        return accountService.openSession(resetPasswordIdentity(email, code, newPassword));
    }

    /** Confere o codigo e grava a nova senha (as sessoes do site caem); quem chama abre a sessao. */
    public TalentIdentity resetPasswordIdentity(String email, String code, String newPassword) {
        throttle(checkLimiter);
        String address = normalizeEmail(email);
        validatePassword(newPassword);
        TalentEmailCode pending =
                repository.findEmailCode(PASSWORD_RESET, address).orElseThrow(TalentAccountException::codeExpired);
        verify(pending, code);
        TalentIdentity identity = repository
                .findPasswordLogin(address)
                .map(TalentPasswordLogin::identity)
                .filter(TalentIdentity::active)
                .orElseThrow(TalentAccountException::codeExpired);
        repository.updatePassword(identity.id(), passwordEncoder.encode(newPassword));
        repository.deleteEmailCode(pending.id());
        repository.touchLogin(identity.id());
        return identity;
    }

    private void issueCode(String purpose, String email, String fullName, String passwordHash, Brand brand) {
        Instant now = Instant.now();
        Optional<TalentEmailCode> previous = repository.findEmailCode(purpose, email);
        if (previous.isPresent()) {
            TalentEmailCode last = previous.get();
            if (last.lastSentAt().plus(RESEND_COOLDOWN).isAfter(now)) {
                throw TalentAccountException.resendWait();
            }
            boolean sameHour = last.createdAt().plus(Duration.ofHours(1)).isAfter(now);
            if (sameHour && last.sendCount() >= MAX_SENDS_PER_HOUR) {
                throw TalentAccountException.tooManyCodes();
            }
        }
        String code = newCode();
        repository.saveEmailCode(
                purpose, email, fullName, passwordHash, passwordEncoder.encode(code), now.plus(CODE_TTL));
        boolean signup = SIGNUP.equals(purpose);
        String greeting = fullName == null ? "Olá." : "Olá, " + CandidateEmail.firstName(fullName) + ".";
        String account = brand.site() ? "sua conta Gesint" : "sua conta de candidato na " + brand.company();
        String text = greeting + "\n\n"
                + (signup
                        ? "Use o código abaixo para confirmar seu e-mail e criar " + account + ":"
                        : "Use o código abaixo para criar uma nova senha da " + account + ":")
                + "\n\n" + code + "\n\n"
                + "Ele vale por 10 minutos. Não compartilhe este código com ninguém.\n\n"
                + (signup
                        ? "Se você não pediu, ignore este e-mail: nenhuma conta será criada."
                        : "Se você não pediu, ignore este e-mail: sua senha continua a mesma.")
                + accountNote(brand);
        String sender = brand.site() ? "Gesint" : brand.company();
        String subject = code + (signup ? " é o seu código de confirmação — " : " é o seu código para nova senha — ")
                + sender;
        report(emailService.send(CandidateEmail.of(email, subject, text)));
    }

    private void sendAlreadyRegistered(String email, Brand brand) {
        String where = brand.site() ? "uma conta Gesint" : "uma conta de candidato na " + brand.company();
        String text = "Olá.\n\n"
                + "Alguém, talvez você, tentou criar " + where + " com este e-mail, mas ele já tem uma conta.\n\n"
                + "Para entrar, acesse " + brand.loginUrl() + ". Se não lembra a senha, use "
                + "\"Esqueceu a senha?\" na tela de login, que também cria uma senha para quem entrou pelo Google. "
                + "Se a conta foi criada pelo Google, você também pode usar \"Continuar com Google\".\n\n"
                + "Se não foi você, ignore este e-mail: nada muda na sua conta."
                + accountNote(brand);
        String subject = brand.site() ? "Você já tem uma conta Gesint" : "Você já tem uma conta — " + brand.company();
        report(emailService.send(CandidateEmail.of(email, subject, text)));
    }

    /** Transparencia (LGPD): a conta pedida na pagina da empresa e a conta de candidato da plataforma Gesint. */
    private static String accountNote(Brand brand) {
        if (brand.site()) {
            return "";
        }
        return "\n\nA " + brand.company() + " recruta com a plataforma Gesint: a mesma conta vale para se candidatar "
                + "em outras empresas que usam o Gesint.";
    }

    private void verify(TalentEmailCode pending, String code) {
        if (!pending.expiresAt().isAfter(Instant.now())) {
            throw TalentAccountException.codeExpired();
        }
        if (repository.registerCodeAttempt(pending.id()) > MAX_ATTEMPTS) {
            throw TalentAccountException.codeAttempts();
        }
        String digits = code == null ? "" : code.replaceAll("\\D", "");
        if (digits.length() != 6 || !passwordEncoder.matches(digits, pending.codeHash())) {
            throw TalentAccountException.codeInvalid();
        }
    }

    private static void report(EmailSendResult result) {
        if (!result.isSent()) {
            log.warn("Conta Gesint: e-mail com codigo nao enviado ({})", result.detail());
        }
    }

    private static void throttle(SlidingWindowLimiter limiter) {
        if (!limiter.tryAcquire(SlidingWindowLimiter.currentAddress())) {
            throw TalentAccountException.tooManyLogins();
        }
    }

    static String newCode() {
        return String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
    }

    static String normalizeName(String raw) {
        String name = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
        if (name.length() < 3 || name.length() > 200 || !name.contains(" ")) {
            throw TalentAccountException.nameRequired();
        }
        return name;
    }

    static String normalizeEmail(String raw) {
        String email = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if (email.length() > 200 || !EMAIL.matcher(email).matches()) {
            throw TalentAccountException.emailInvalid();
        }
        return email;
    }

    static void validatePassword(String password) {
        if (password == null
                || password.length() < 8
                || password.length() > 72
                || !LETTER.matcher(password).find()
                || !DIGIT.matcher(password).find()) {
            throw TalentAccountException.passwordWeak();
        }
    }
}
