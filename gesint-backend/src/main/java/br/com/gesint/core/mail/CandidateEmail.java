package br.com.gesint.core.mail;

import org.springframework.web.util.HtmlUtils;

/**
 * E-mail simples ao candidato: o mesmo texto vai como texto puro e como HTML (paragrafos separados por linha em
 * branco). Todo conteudo e escapado; nada de HTML vindo de dados.
 */
public final class CandidateEmail {

    private CandidateEmail() {}

    public static EmailMessage of(String to, String subject, String text) {
        String html = "<div style=\"font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#1f2937\">"
                + "<p>" + HtmlUtils.htmlEscape(text).replace("\n\n", "</p><p>").replace("\n", "<br>") + "</p>"
                + "</div>";
        return EmailMessage.html(to, subject, text, html);
    }

    /** Primeiro nome para a saudacao; sem nome, um tratamento neutro. */
    public static String firstName(String fullName) {
        if (fullName == null || fullName.isBlank()) {
            return "candidato(a)";
        }
        return fullName.trim().split("\\s+")[0];
    }
}
