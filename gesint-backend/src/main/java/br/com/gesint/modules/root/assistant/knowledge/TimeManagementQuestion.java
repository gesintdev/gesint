package br.com.gesint.modules.root.assistant.knowledge;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Reconhece conversa sobre a Gestão de Ponto, pela frase ou pelo menu aberto. Decide quando o guia
 * de ponto e as consultas de ponto entram no pedido ao modelo.
 */
public final class TimeManagementQuestion {

    /** Mensagens anteriores do usuário que ainda contam como assunto da conversa. */
    private static final int RECENT_USER_MESSAGES = 4;

    private static final Pattern TOPIC = Pattern.compile(
            "\\bponto\\b|\\bbatidas?\\b|\\bmarcac(?:ao|oes)\\b|\\bjornadas?\\b|banco\\s+de\\s+horas|"
                    + "horas?\\s+extras?|\\bespelho\\b|\\btoleranci|\\binterjornada|\\bintervalo|"
                    + "\\batras(?:o|os|ad[oa]s?)\\b|saida\\s+antecipada|falta\\s+injustificada|\\babsenteismo|"
                    + "\\bescalas?\\b|\\btick\\b|\\bapurac|saldo\\s+de\\s+horas|horas\\s+trabalhadas|"
                    + "fora\\s+da\\s+escala|sem\\s+registro|\\babono\\b|\\bgp\\b");

    private static final Set<String> MENUS = Set.of(
            "controle de ponto",
            "solicitacoes de ajuste",
            "banco de horas",
            "espelho de ponto",
            "agenda de ausencias",
            "status dos colaboradores",
            "preferencias de ponto",
            "painel gestao de ponto",
            "gestao de ponto",
            "ponto");

    private TimeManagementQuestion() {}

    public static boolean mentions(String message) {
        return message != null && !message.isBlank() && TOPIC.matcher(fold(message)).find();
    }

    /**
     * A frase pede a página pública de registro ({@code /ponto}), não o Controle de ponto da equipe.
     */
    public static boolean isPublicPage(String message) {
        if (message == null || message.isBlank()) {
            return false;
        }
        String folded = fold(message);
        if (folded.contains("controle de ponto") && !folded.contains("pagina")) {
            return false;
        }
        return folded.contains("pagina de ponto")
                || folded.contains("pagina publica")
                || folded.contains("ponto publico")
                || folded.contains("/ponto")
                || folded.contains("registro de ponto");
    }

    /** Pedido do endereço: link, URL ou onde abrir a página pública de registro. */
    public static boolean asksForPublicPageLink(String message) {
        if (!isPublicPage(message)) {
            return false;
        }
        String folded = fold(message);
        return folded.contains("link")
                || folded.contains("url")
                || folded.contains("endereco")
                || folded.contains("manda")
                || folded.contains("envia")
                || folded.contains("passa")
                || folded.contains("onde ");
    }

    public static boolean isMenu(String menuLabel) {
        return menuLabel != null && MENUS.contains(fold(menuLabel));
    }

    /**
     * A conversa é sobre ponto: o menu aberto é do GP ou uma das últimas falas do usuário trata de
     * ponto. A lista vem em ordem cronológica, com a fala atual por último.
     */
    public static boolean isAbout(List<String> userMessages, String menuLabel) {
        if (isMenu(menuLabel)) {
            return true;
        }
        if (userMessages == null || userMessages.isEmpty()) {
            return false;
        }
        int from = Math.max(0, userMessages.size() - RECENT_USER_MESSAGES);
        for (String message : userMessages.subList(from, userMessages.size())) {
            if (mentions(message)) {
                return true;
            }
        }
        return false;
    }

    private static String fold(String value) {
        String withoutMarks = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return withoutMarks.toLowerCase(Locale.ROOT).trim();
    }
}
