package br.com.gesint.admin.modules.client.service;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import br.com.gesint.admin.modules.client.exception.ClientException;

/**
 * Endereço do cliente. É o texto digitado no cadastro, em minúsculas.
 * O nome fantasia não entra nessa conta.
 */
public final class ClientSlug {

    private static final Pattern PATTERN = Pattern.compile("^[a-z0-9]+(?:-[a-z0-9]+)*$");
    private static final Set<String> RESERVED = Set.of("www", "api", "admin", "app", "ponto");
    private static final int MAX_LENGTH = 100;

    private ClientSlug() {}

    public static String require(String raw) {
        if (raw == null || raw.isBlank()) {
            throw ClientException.slugInvalid();
        }
        String slug = raw.trim().toLowerCase(Locale.ROOT);
        if (slug.length() > MAX_LENGTH || RESERVED.contains(slug) || !PATTERN.matcher(slug).matches()) {
            throw ClientException.slugInvalid();
        }
        return slug;
    }

    public static boolean same(String left, String right) {
        return normalize(left).equals(normalize(right));
    }

    /**
     * No salvamento dos dados básicos, se o formulário apenas reenviou o slug que já estava
     * gravado e o subdomínio da configuração é outro, o endereço definido é o subdomínio.
     * Um slug novo digitado no campo substitui os dois.
     */
    public static String definedOnClientSave(String storedSlug, String subdomain, String requestedRaw) {
        String requested = require(requestedRaw);
        String current = normalize(storedSlug);
        if (subdomain != null && !subdomain.isBlank() && !same(subdomain, current) && same(requested, current)) {
            return require(subdomain);
        }
        return requested;
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}
