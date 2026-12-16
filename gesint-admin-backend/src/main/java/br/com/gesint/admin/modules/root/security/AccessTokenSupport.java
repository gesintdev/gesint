package br.com.gesint.admin.modules.root.security;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.Locale;

/**
 * Codigo de primeiro acesso e de redefinicao de senha: 6 numeros enviados por e-mail.
 *
 * O codigo so vale junto com o e-mail da conta, tem validade e aceita poucas tentativas. Guardado com
 * bcrypt em {@code access_token_hash}: o texto claro nunca fica no banco. Mesma regra do gesint-backend, que
 * confere o codigo do primeiro usuario do cliente gerado aqui.
 */
public final class AccessTokenSupport {

    public static final int CODE_DIGITS = 6;

    /** "Esqueci a senha": a pessoa esta com o e-mail aberto. */
    public static final Duration RESET_TTL = Duration.ofMinutes(15);

    /** Convite (primeiro acesso) e redefinicao feita pelo administrador: o e-mail pode ser aberto depois. */
    public static final Duration INVITE_TTL = Duration.ofDays(7);

    /** Conferencias erradas por codigo; depois disso so um codigo novo. */
    public static final int MAX_ATTEMPTS = 5;

    /** Intervalo minimo entre dois envios para o mesmo e-mail. */
    public static final Duration RESEND_COOLDOWN = Duration.ofMinutes(1);

    private static final int CODE_BOUND = 1_000_000;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private AccessTokenSupport() {}

    public static String generateCode() {
        return String.format(Locale.ROOT, "%0" + CODE_DIGITS + "d", SECURE_RANDOM.nextInt(CODE_BOUND));
    }

    /** So os numeros do que a pessoa digitou; {@code null} quando nao forma um codigo completo. */
    public static String normalizeCode(String raw) {
        String digits = raw == null ? "" : raw.replaceAll("\\D", "");
        return digits.length() == CODE_DIGITS ? digits : null;
    }

    public static String normalizeEmail(String raw) {
        return raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
    }
}
