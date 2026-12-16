package br.com.gesint.modules.talent.jobboard.service;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Collectors;

/** Texto de busca do Portal de Vagas: minusculo e sem acento, igual a {@code lower(unaccent(...))}. */
public final class JobBoardText {

    private static final int MAX_TERMS = 8;
    private static final int MAX_TERM_LENGTH = 60;

    private JobBoardText() {}

    public static String normalize(String value) {
        if (value == null) {
            return "";
        }
        String decomposed = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return decomposed.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
    }

    public static String searchable(String... parts) {
        return Arrays.stream(parts)
                .filter(Objects::nonNull)
                .map(JobBoardText::normalize)
                .filter(part -> !part.isEmpty())
                .collect(Collectors.joining(" "));
    }

    /** Palavras da busca, normalizadas; tira curingas do LIKE e limita quantidade e tamanho. */
    public static List<String> terms(String query) {
        String normalized = normalize(query).replaceAll("[%_\\\\]", " ");
        return Arrays.stream(normalized.split(" "))
                .map(String::trim)
                .filter(term -> term.length() >= 2)
                .map(term -> term.length() > MAX_TERM_LENGTH ? term.substring(0, MAX_TERM_LENGTH) : term)
                .distinct()
                .limit(MAX_TERMS)
                .toList();
    }

    public static String slug(String value) {
        String slug = normalize(value).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        return slug.length() > 80 ? slug.substring(0, 80).replaceAll("-$", "") : slug;
    }
}
