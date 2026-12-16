package br.com.gesint.modules.rh.person.collaborators.people.service;

import java.security.SecureRandom;

import org.springframework.stereotype.Component;

/**
 * Gera codigo numerico de 9 digitos (8 + Luhn) para o colaborador, no mesmo padrao do
 * codigo da empresa ({@code admin.client.company_code}). Usado no primeiro acesso ao Gesint Ponto.
 */
@Component
public class CollaboratorAccessCodeGenerator {

    private static final int BASE_CODE_BOUND = 100_000_000;
    private static final SecureRandom RANDOM = new SecureRandom();

    public String generate() {
        String baseCode = String.format("%08d", RANDOM.nextInt(BASE_CODE_BOUND));
        return baseCode + luhnCheckDigit(baseCode);
    }

    private int luhnCheckDigit(String baseCode) {
        int sum = 0;
        boolean shouldDouble = true;

        for (int index = baseCode.length() - 1; index >= 0; index--) {
            int digit = Character.digit(baseCode.charAt(index), 10);
            if (shouldDouble) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }
            sum += digit;
            shouldDouble = !shouldDouble;
        }

        return (10 - (sum % 10)) % 10;
    }
}
