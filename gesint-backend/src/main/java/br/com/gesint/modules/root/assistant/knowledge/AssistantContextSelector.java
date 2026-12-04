package br.com.gesint.modules.root.assistant.knowledge;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Classifica a intenção da mensagem para decidir catálogo determinístico vs LLM/skills.
 */
@Component
public class AssistantContextSelector {

    /**
     * Pedidos de dado/ação: não short-circuitar para “como chegar na tela”.
     */
    private static final Pattern DATA_OR_ACTION_PATTERN = Pattern.compile(
            "(?i)\\b("
                    + "traga|traz|busque|busca|procure|pesquisa|pesquise|"
                    + "mostre|mostra|liste|lista|consulte|consulta|"
                    + "resumo|resumidos?|resumir|detalhe|detalhes|dados?|"
                    + "status|andamento|situa[cç][aã]o|"
                    + "cpf|cnpj|matricula|rg\\b|"
                    + "quantos?|quanto|qual\\s+(e|é)|quais"
                    + ")\\b");

    /**
     * Orientação de rota/tela — sem keywords de domínio soltas (evita pegar “colaborador” em pedido de dado).
     */
    private static final Pattern NAVIGATION_PATTERN = Pattern.compile(
            "(?i)("
                    + "\\bonde\\s+(fica|est[aá]|encontro|acho|vejo|acesso|abre|fazer|crio|criar)\\b|"
                    + "\\bn[aã]o\\s+sei\\s+onde\\b|"
                    + "\\bcomo\\s+(acesso|entro|abro|chego|encontro|vejo|fa[cç]o|fazer)\\b|"
                    + "\\b(quero|preciso|tenho\\s+que)\\s+(fazer|criar|abrir|acessar)\\b|"
                    + "\\b(me\\s+leve|me\\s+leve\\s+para|abrir\\s+a\\s+tela|qual\\s+(menu|tela|caminho))\\b|"
                    + "\\b(menu|tela|rota|caminho|m[oó]dulo|se[cç][aã]o)\\b"
                    + ")");

    /** Só o pedido de caminho até a tela, sem dúvida sobre o funcionamento dela. */
    private static final Pattern WHERE_PATTERN = Pattern.compile(
            "(?i)("
                    + "\\bonde\\s+(fica|est[aá]|encontro|acho|vejo|acesso|abre)\\b|"
                    + "\\bn[aã]o\\s+sei\\s+onde\\b|"
                    + "\\bcomo\\s+(acesso|entro|abro|chego|encontro)\\b|"
                    + "\\b(me\\s+leve|abrir\\s+a\\s+tela|qual\\s+(menu|tela|caminho))\\b"
                    + ")");

    /**
     * Pergunta sobre a tela que já é o assunto da conversa (aberta pelo menu).
     * Não inclui pedido de dado, CPF ou consulta de uma pessoa.
     */
    private static final Pattern FOCUSED_MENU_PATTERN = Pattern.compile(
            "(?i)("
                    + "(pra|para)\\s+que\\s+serve|"
                    + "o\\s+que\\s+(é|e|faz|posso|d[aá])\\b|"
                    + "quando\\s+(uso|usar|devo)|"
                    + "como\\s+(uso|usar|funciona)|"
                    + "me\\s+explica|\\bexplica\\b|"
                    + "serve\\s+para|"
                    + "\\b(menu|tela)\\b"
                    + ")");

    /**
     * Dúvida sobre o funcionamento da tela (lista vazia, sem botão Novo, por que não aparece, etc.).
     */
    private static final Pattern MODULE_GUIDANCE_PATTERN = Pattern.compile(
            "(?i)("
                    + "por\\s*que|porque|"
                    + "n[aã]o\\s+(est[aá]\\s+)?(listando|aparecendo|mostrando|exibindo)|"
                    + "lista\\s+vazia|"
                    + "ningu[eé]m|"
                    + "sem\\s+bot[aã]o|"
                    + "n[aã]o\\s+(tem|h[aá])\\s+(novo|cadastro|bot[aã]o)|"
                    + "como\\s+funciona"
                    + ")");

    /** CPF com ou sem máscara (11 dígitos), ou a palavra CPF. */
    private static final Pattern CPF_PATTERN = Pattern.compile(
            "(?i)\\bcpf\\b|\\b\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}\\b");

    /** Número no formato de CPF, sem depender da palavra. */
    private static final Pattern CPF_NUMBER_PATTERN = Pattern.compile("\\b\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}\\b");

    /**
     * Dúvida sobre prazo da esteira. Não inclui a palavra solta "admissão", para não capturar
     * "como faço uma admissão".
     */
    private static final Pattern ADMISSION_DEADLINE_PATTERN = Pattern.compile(
            "(?i)("
                    + "prazo\\s+vencido|"
                    + "aso\\s+em\\s+atraso|"
                    + "esteira\\s+de\\s+admiss|"
                    + "\\baso\\b.{0,40}atras|"
                    + "atras.{0,40}\\baso\\b"
                    + ")");

    private static final Pattern ADMISSION_PERSON_PATTERN = Pattern.compile(
            "(?i)\\b(colaborador(?:a|es)?|candidat[oa]s?|funcion[aá]ri[oa]s?)\\b");

    private static final Set<String> SMALL_TALK = Set.of(
            "oi",
            "olá",
            "ola",
            "oie",
            "eai",
            "e aí",
            "e ai",
            "hey",
            "hi",
            "hello",
            "bom dia",
            "boa tarde",
            "boa noite",
            "obrigado",
            "obrigada",
            "valeu",
            "thanks",
            "ok",
            "beleza",
            "blz",
            "tudo bem",
            "tudo bom",
            "td bem",
            "td bom");

    /**
     * True quando a mensagem pede orientação de onde/como acessar uma tela —
     * e não quando pede dado, resumo ou consulta por identificador.
     */
    public boolean needsRouteGuide(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        String normalized = latestUserMessage.trim().toLowerCase(Locale.ROOT);
        if (isSmallTalk(normalized)) {
            return false;
        }
        if (isDataOrActionRequest(normalized) || looksLikeCpfLookup(normalized)) {
            return false;
        }
        return NAVIGATION_PATTERN.matcher(normalized).find();
    }

    /** "Onde fica", "como acesso", "qual menu": quer o caminho, não a regra. */
    public boolean isWhereQuestion(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        String normalized = latestUserMessage.trim().toLowerCase(Locale.ROOT);
        return !isDataOrActionRequest(normalized) && WHERE_PATTERN.matcher(normalized).find();
    }

    /**
     * True quando a mensagem pergunta por que a tela está vazia / como o módulo funciona —
     * deve usar o catálogo (guidance) em vez de inventar filtros ou permissões.
     */
    public boolean needsModuleGuidance(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        String normalized = latestUserMessage.trim().toLowerCase(Locale.ROOT);
        if (isSmallTalk(normalized) || looksLikeCpfLookup(normalized)) {
            return false;
        }
        return MODULE_GUIDANCE_PATTERN.matcher(normalized).find();
    }

    /**
     * A conversa já está num menu. A frase pergunta o que a tela é, para que serve ou como se usa.
     */
    public boolean asksAboutFocusedMenu(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        String normalized = latestUserMessage.trim().toLowerCase(Locale.ROOT);
        if (isSmallTalk(normalized) || isDataOrActionRequest(normalized) || looksLikeCpfLookup(normalized)) {
            return false;
        }
        if (needsModuleGuidance(normalized)) {
            return true;
        }
        return FOCUSED_MENU_PATTERN.matcher(normalized).find();
    }

    /** Pedido de dado/resumo/lista — deve ir para LLM/skills, não para guia de menu. */
    public boolean isDataOrActionRequest(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        String normalized = latestUserMessage.trim().toLowerCase(Locale.ROOT);
        return DATA_OR_ACTION_PATTERN.matcher(normalized).find();
    }

    /** Consulta por CPF (ou número no formato de CPF) — não devolver dado sensível no chat. */
    public boolean looksLikeCpfLookup(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        return CPF_PATTERN.matcher(latestUserMessage.trim()).find();
    }

    /** A mensagem traz um número de CPF, não só a palavra. */
    public boolean hasCpfNumber(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        return CPF_NUMBER_PATTERN.matcher(latestUserMessage).find();
    }

    /**
     * Pergunta por que a esteira mostra prazo vencido ou ASO em atraso.
     * Diferente de um pedido para abrir o cadastro pelo CPF.
     */
    public boolean isAdmissionDeadlineQuestion(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        return ADMISSION_DEADLINE_PATTERN.matcher(latestUserMessage).find();
    }

    /** A frase fala de uma pessoa concreta na admissão, não só da regra da tela. */
    public boolean mentionsAdmissionPerson(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        return ADMISSION_PERSON_PATTERN.matcher(latestUserMessage).find();
    }

    public boolean isSmallTalk(String latestUserMessage) {
        if (!StringUtils.hasText(latestUserMessage)) {
            return false;
        }
        String normalized = latestUserMessage.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        if (SMALL_TALK.contains(normalized)) {
            return true;
        }
        String stripped = normalized.replaceAll("[!?.,…]+$", "").trim();
        return SMALL_TALK.contains(stripped) && stripped.length() <= 24;
    }
}
