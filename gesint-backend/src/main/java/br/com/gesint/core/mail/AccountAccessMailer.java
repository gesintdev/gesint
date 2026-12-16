package br.com.gesint.core.mail;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.Executor;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import br.com.gesint.core.tenant.ClientPublicUrl;

/** E-mails com o codigo de primeiro acesso e de redefinicao de senha do Client. */
@Service
public class AccountAccessMailer {

    private final EmailService emailService;
    private final ClientPublicUrl clientPublicUrl;
    private final Executor mailExecutor;

    public AccountAccessMailer(
            EmailService emailService,
            ClientPublicUrl clientPublicUrl,
            @Qualifier("mailExecutor") Executor mailExecutor) {
        this.emailService = emailService;
        this.clientPublicUrl = clientPublicUrl;
        this.mailExecutor = mailExecutor;
    }

    /** "Esqueci a senha", pedido pela propria pessoa: a senha atual continua valendo. */
    public void sendPasswordReset(String email, String code, Duration validity) {
        send(email, "é o seu código para nova senha — Gesint", "Use o código abaixo para criar uma nova senha no Gesint:",
                code, validity, "Se você não pediu, ignore este e-mail: sua senha continua a mesma.");
    }

    /** "Redefinir acesso" feito pelo administrador da empresa: a senha anterior ja foi removida. */
    public void sendAccessReset(String email, String code, Duration validity) {
        send(email, "é o seu código para nova senha — Gesint",
                "O administrador da sua empresa redefiniu seu acesso ao Gesint. Use o código abaixo para criar uma nova senha:",
                code, validity, "Se não reconhece este pedido, fale com o administrador da sua empresa.");
    }

    public void sendFirstAccess(String email, String code, Duration validity) {
        send(email, "é o seu código de primeiro acesso — Gesint",
                "Sua conta no Gesint foi criada. Use o código abaixo para criar sua senha de acesso:", code, validity,
                "Se você não esperava este e-mail, ignore-o.");
    }

    private void send(
            String email, String subjectSuffix, String intro, String code, Duration validity, String closing) {
        if (email == null || email.isBlank() || code == null || code.isBlank()) {
            return;
        }
        String address = email.trim();
        String body = """
                Olá,

                %s

                %s

                Abra %s e digite o código. Ele vale por %s e só funciona com este e-mail.
                Não compartilhe este código com ninguém.

                %s
                """.formatted(intro, code, setupUrl(address), describe(validity), closing);
        dispatch(EmailMessage.text(address, code + " " + subjectSuffix, body));
    }

    /**
     * Envia fora da requisicao, depois do commit: o SMTP leva segundos, e uma resposta lenta so para e-mail com
     * conta revelaria quem tem conta no "Esqueci a senha". Rollback nao dispara e-mail.
     */
    private void dispatch(EmailMessage message) {
        Runnable task = () -> mailExecutor.execute(() -> emailService.send(message));
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
            return;
        }
        task.run();
    }

    private String setupUrl(String email) {
        return clientPublicUrl.appBase() + "/definir-senha?email=" + URLEncoder.encode(email, StandardCharsets.UTF_8);
    }

    /** "15 minutos", "7 dias": a validade como a pessoa le no e-mail. */
    static String describe(Duration validity) {
        long days = validity.toDays();
        if (days >= 1 && validity.equals(Duration.ofDays(days))) {
            return days == 1 ? "1 dia" : days + " dias";
        }
        long hours = validity.toHours();
        if (hours >= 1 && validity.equals(Duration.ofHours(hours))) {
            return hours == 1 ? "1 hora" : hours + " horas";
        }
        long minutes = Math.max(1, validity.toMinutes());
        return minutes == 1 ? "1 minuto" : minutes + " minutos";
    }
}
