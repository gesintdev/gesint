package br.com.gesint.admin.modules.platformemail.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Executor;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** E-mails de credencial do Admin e o link do Client correspondente. */
@Service
public class PlatformOutboundMail {

    private final PlatformEmailSettingsService settingsService;
    private final String adminPublicBaseUrl;
    private final String clientBaseDomain;
    private final Executor mailExecutor;

    public PlatformOutboundMail(
            PlatformEmailSettingsService settingsService,
            @Value("${gesint-admin.public-base-url:http://localhost:3001}") String adminPublicBaseUrl,
            @Value("${gesint-admin.client-base-domain:localhost}") String clientBaseDomain,
            @Qualifier("mailExecutor") Executor mailExecutor) {
        this.settingsService = settingsService;
        this.adminPublicBaseUrl = adminPublicBaseUrl;
        this.clientBaseDomain = clientBaseDomain;
        this.mailExecutor = mailExecutor;
    }

    /** "Esqueci a senha" do Admin, pedido pela propria pessoa: a senha atual continua valendo. */
    public void sendAdminPasswordReset(String email, String code, Duration validity) {
        String to = trimmed(email);
        if (to == null || code == null) {
            return;
        }
        dispatch(to, code + " é o seu código para nova senha — Gesint Admin", codeBody(
                "Use o código abaixo para criar uma nova senha no Gesint Admin:", code, adminSetupUrl(to), validity,
                "Se você não pediu, ignore este e-mail: sua senha continua a mesma."));
    }

    /** "Redefinir acesso" feito por outro administrador da plataforma: a senha anterior ja foi removida. */
    public void sendAdminAccessReset(String email, String code, Duration validity) {
        String to = trimmed(email);
        if (to == null || code == null) {
            return;
        }
        dispatch(to, code + " é o seu código para nova senha — Gesint Admin", codeBody(
                "Seu acesso ao Gesint Admin foi redefinido. Use o código abaixo para criar uma nova senha:", code,
                adminSetupUrl(to), validity, "Se não reconhece este pedido, fale com a equipe Gesint."));
    }

    public void sendAdminFirstAccess(String email, String code, Duration validity) {
        String to = trimmed(email);
        if (to == null || code == null) {
            return;
        }
        dispatch(to, code + " é o seu código de primeiro acesso — Gesint Admin", codeBody(
                "Sua conta no Gesint Admin foi criada. Use o código abaixo para criar sua senha de acesso:", code,
                adminSetupUrl(to), validity, "Se você não esperava este e-mail, ignore-o."));
    }

    /** Primeiro usuario do cliente: o codigo e conferido pelo gesint-backend, no endereco da licenca. */
    public void sendClientFirstAccess(
            String email, String code, String slug, ClientFirstAccessMailContext context, Duration validity) {
        String to = trimmed(email);
        if (to == null || code == null) {
            return;
        }
        String instructions = codeBody(
                "Use o código abaixo para criar sua senha de acesso:", code, clientSetupUrl(slug, to), validity,
                "Se você não esperava este e-mail, ignore-o.");
        String body = context == null ? "Olá,\n\n" + instructions : detailedFirstAccessBody(context, instructions);
        dispatch(to, code + " é o seu código de primeiro acesso — Gesint", body);
    }

    private static String codeBody(String intro, String code, String link, Duration validity, String closing) {
        return """
                %s

                %s

                Abra %s e digite o código. Ele vale por %s e só funciona com este e-mail.
                Não compartilhe este código com ninguém.

                %s
                """.formatted(intro, code, link, describe(validity), closing);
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

    private static String detailedFirstAccessBody(ClientFirstAccessMailContext context, String instructions) {
        String greeting = context.getDisplayName() != null && !context.getDisplayName().isBlank()
                ? "Olá, " + context.getDisplayName().trim() + ","
                : "Olá,";
        StringBuilder body = new StringBuilder();
        body.append(greeting).append("\n\n");
        body.append("Sua conta no Gesint foi criada. Segue um resumo do acesso:\n\n");
        if (hasText(context.getClientName())) {
            body.append("Cliente: ").append(context.getClientName().trim()).append('\n');
        }
        if (hasText(context.getClientLegalName())
                && !context.getClientLegalName().trim().equalsIgnoreCase(
                        context.getClientName() == null ? "" : context.getClientName().trim())) {
            body.append("Razão social: ").append(context.getClientLegalName().trim()).append('\n');
        }
        if (hasText(context.getUsername())) {
            body.append("Usuário: ").append(context.getUsername().trim()).append('\n');
        }
        if (hasText(context.getEmail())) {
            body.append("E-mail: ").append(context.getEmail().trim()).append('\n');
        }
        if (hasText(context.getSlug())) {
            body.append("Ambiente: ").append(context.getSlug().trim()).append('\n');
        }
        body.append('\n');
        List<ClientFirstAccessMailContext.ContractedSystemLine> systems =
                context.getSystems() == null ? List.of() : context.getSystems();
        if (!systems.isEmpty()) {
            body.append("Sistemas contratados:\n");
            for (ClientFirstAccessMailContext.ContractedSystemLine system : systems) {
                body.append("- ");
                String label = hasText(system.getName())
                        ? system.getName().trim()
                        : (hasText(system.getModuleKey()) ? system.getModuleKey().trim() : "Sistema");
                body.append(label);
                if (hasText(system.getModuleKey())
                        && hasText(system.getName())
                        && !system.getName().trim().equalsIgnoreCase(system.getModuleKey().trim())) {
                    body.append(" (").append(system.getModuleKey().trim()).append(')');
                }
                if (hasText(system.getContractType())) {
                    body.append(" · Contrato ").append(contractTypeLabel(system.getContractType()));
                }
                if (hasText(system.getContractDate())) {
                    body.append(" · Início ").append(system.getContractDate());
                }
                if (hasText(system.getEndDate())) {
                    body.append(" · Término ").append(system.getEndDate());
                }
                if (system.isWithAi()) {
                    body.append(" · Com IA");
                }
                if (hasText(system.getOperationalStatus())) {
                    body.append(" · Status ").append(system.getOperationalStatus());
                }
                body.append('\n');
            }
            body.append('\n');
        }
        body.append(instructions);
        return body.toString();
    }

    private static String contractTypeLabel(String contractType) {
        if ("ANNUAL".equalsIgnoreCase(contractType)) {
            return "anual";
        }
        if ("MONTHLY".equalsIgnoreCase(contractType)) {
            return "mensal";
        }
        return contractType;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String trimmed(String email) {
        return email == null || email.isBlank() ? null : email.trim();
    }

    /** Com transacao, envia so depois do commit: um cadastro desfeito nao manda codigo a ninguem. */
    private void dispatch(String to, String subject, String body) {
        Runnable task = () -> mailExecutor.execute(() -> settingsService.sendPlain(to, subject, body));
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

    private String adminSetupUrl(String email) {
        return strip(adminPublicBaseUrl) + "/definir-senha?email=" + encode(email);
    }

    private String clientSetupUrl(String slug, String email) {
        return clientBase(slug) + "/definir-senha?email=" + encode(email);
    }

    private String clientBase(String slug) {
        boolean local = clientBaseDomain == null
                || clientBaseDomain.isBlank()
                || "localhost".equalsIgnoreCase(clientBaseDomain);
        if (slug == null || slug.isBlank()) {
            return local ? "http://localhost:3000" : "https://app." + clientBaseDomain;
        }
        return local ? "http://" + slug + ".localhost:3000" : "https://" + slug + "." + clientBaseDomain;
    }

    private static String strip(String url) {
        if (url == null || url.isBlank()) {
            return "http://localhost:3001";
        }
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
