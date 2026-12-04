package br.com.gesint.core.mail;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import org.springframework.stereotype.Service;

import br.com.gesint.core.tenant.ClientPublicUrl;

/** E-mails de primeiro acesso e redefinição de senha do Client. */
@Service
public class AccountAccessMailer {

    private final EmailService emailService;
    private final ClientPublicUrl clientPublicUrl;

    public AccountAccessMailer(EmailService emailService, ClientPublicUrl clientPublicUrl) {
        this.emailService = emailService;
        this.clientPublicUrl = clientPublicUrl;
    }

    public void sendPasswordReset(String email, String token) {
        send(email, "Redefinição de senha — Gesint", "criar uma nova senha", token);
    }

    public void sendFirstAccess(String email, String token) {
        send(email, "Primeiro acesso — Gesint", "criar sua senha de acesso", token);
    }

    private void send(String email, String subject, String action, String token) {
        if (email == null || email.isBlank() || token == null || token.isBlank()) {
            return;
        }
        String link = setupUrl(token);
        String body = """
                Olá,

                Para %s no Gesint, abra o link abaixo:

                %s

                Se você não solicitou, ignore este e-mail.
                """.formatted(action, link);
        emailService.sendAfterCommit(EmailMessage.text(email.trim(), subject, body), null);
    }

    private String setupUrl(String token) {
        String encoded = URLEncoder.encode(token, StandardCharsets.UTF_8);
        return clientPublicUrl.appBase() + "/definir-senha?token=" + encoded;
    }
}
