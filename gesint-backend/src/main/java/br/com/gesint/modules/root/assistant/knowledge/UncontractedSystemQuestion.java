package br.com.gesint.modules.root.assistant.knowledge;

import java.util.List;
import java.util.Map;

/**
 * Identifica o sistema da pergunta pelo placar do catálogo. Não conhece a lista de produtos:
 * devolve o código que ganhou ({@code GP}, {@code DP} ou o que o catálogo passar a ter).
 * O contrato é filtrado depois.
 */
public final class UncontractedSystemQuestion {

    /** Um keyword inteiro dentro da frase (peso 10 + bônus 12 do catálogo). */
    private static final int KEYWORD_HIT = 22;

    static int keywordHit() {
        return KEYWORD_HIT;
    }

    /** Folga para o sistema vencedor não empatar com outro. */
    private static final int CLEAR_LEAD = 10;

    private UncontractedSystemQuestion() {}

    /**
     * Sistema da conversa. Cada mapa é o placar de uma fala do usuário, da mais antiga para a
     * atual. A fala atual ganha; se ela não aponta um sistema, vale a fala anterior que apontou.
     */
    public static String subject(List<Map<String, Integer>> scoresOldestFirst) {
        if (scoresOldestFirst == null || scoresOldestFirst.isEmpty()) {
            return null;
        }
        for (int index = scoresOldestFirst.size() - 1; index >= 0; index--) {
            String winner = clearWinner(scoresOldestFirst.get(index));
            if (winner != null) {
                return winner;
            }
        }
        return null;
    }

    private static String clearWinner(Map<String, Integer> scores) {
        if (scores == null || scores.isEmpty()) {
            return null;
        }
        String bestSystem = null;
        int bestScore = 0;
        int secondScore = 0;
        for (Map.Entry<String, Integer> entry : scores.entrySet()) {
            if (entry.getKey() == null || entry.getKey().isBlank()) {
                continue;
            }
            int score = entry.getValue() == null ? 0 : entry.getValue();
            if (score > bestScore) {
                secondScore = bestScore;
                bestScore = score;
                bestSystem = entry.getKey().trim();
            } else if (score > secondScore) {
                secondScore = score;
            }
        }
        if (bestSystem == null || bestScore < KEYWORD_HIT || bestScore < secondScore + CLEAR_LEAD) {
            return null;
        }
        return bestSystem;
    }
}
