package br.com.gesint.modules.root.assistant.knowledge;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pergunta pelo código com que uma pessoa registra o ponto (o código do colaborador),
 * e não pelo caminho genérico do relógio ou da página pública.
 */
public final class ClockAccessCodeQuestion {

    /** Quem pode ver o código de outra pessoa na admissão ou no cadastro. */
    public static final List<String> VIEW_AUTHORITIES =
            List.of("collaborator:read", "admission:read", "admission:pipeline");

    private static final Pattern ASKS_CODE = Pattern.compile(
            "(?iu)c[oó]digo(?:\\s+\\p{L}+){0,4}\\s+(?:de\\s+)?(?:ponto|colaborador|acesso)|c[oó]digo\\s+de\\s+registro");

    private static final Pattern SELF = Pattern.compile("(?iu)\\b(?:meu|minha)\\b");

    private static final Pattern PERSON = Pattern.compile(
            "(?iu)\\b(?:do|da)\\s+([\\p{L}][\\p{L}'’.-]*(?:\\s+[\\p{L}][\\p{L}'’.-]*){0,5})");

    private static final Set<String> STOP_NAMES = Set.of(
            "ponto",
            "registro",
            "colaborador",
            "colaboradora",
            "funcionario",
            "funcionaria",
            "acesso",
            "empresa",
            "gesint",
            "sistema",
            "pagina",
            "tela",
            "codigo");

    private ClockAccessCodeQuestion() {}

    /** A frase pede o código de alguém (ou o próprio), não só como registrar o ponto. */
    public static boolean matches(String message) {
        return asksForCode(message) && (isSelf(message) || !personName(message).isBlank());
    }

    public static boolean isSelf(String message) {
        return asksForCode(message) && personName(message).isBlank() && message != null && SELF.matcher(message).find();
    }

    /** Nome citado depois de "do" ou "da". Vazio quando a pergunta é sobre o próprio código ou não nomeia ninguém. */
    public static String personName(String message) {
        if (message == null || message.isBlank() || !asksForCode(message)) {
            return "";
        }
        Matcher matcher = PERSON.matcher(message);
        String captured = "";
        while (matcher.find()) {
            captured = matcher.group(1) == null ? "" : matcher.group(1).trim();
        }
        captured = captured.replaceAll("[?.!,;:]+$", "").trim();
        captured = captured.replaceAll(
                "(?iu)^(?:colaborador|colaboradora|funcionario|funcionaria)\\s+", "");
        if (captured.length() < 2 || STOP_NAMES.contains(fold(captured))) {
            return "";
        }
        return captured;
    }

    private static boolean asksForCode(String message) {
        return message != null && ASKS_CODE.matcher(message).find();
    }

    private static String fold(String value) {
        String withoutMarks = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return withoutMarks.toLowerCase(Locale.ROOT).trim();
    }
}
