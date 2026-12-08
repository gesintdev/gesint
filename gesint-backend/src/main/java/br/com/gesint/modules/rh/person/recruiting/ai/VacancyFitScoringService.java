package br.com.gesint.modules.rh.person.recruiting.ai;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancySeniorityEnum;

@Service
public class VacancyFitScoringService {

    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9\\s]");
    private static final Pattern DATE_RANGE = Pattern.compile(
            "(\\d{2})/(\\d{4})\\s*[\\u2010-\\u2015\\-]+\\s*(?:(\\d{2})/(\\d{4})|atual|presente|hoje|o momento)",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern REQUIRED_DURATION =
            Pattern.compile("(\\d+)\\s*(meses|mes|anos|ano)\\b");
    private static final String RUBRIC_VERSION = "v4";
    private static final Pattern FORMATION = Pattern.compile(
            "(?i)(tecn[oó]logo[^\\n.]{0,90}|bacharel[^\\n.]{0,90}|licenciatura[^\\n.]{0,90}"
                    + "|gradua[cç][aã]o[^\\n.]{0,90}|ensino superior[^\\n.]{0,90}"
                    + "|p[oó]s-gradua[^\\n.]{0,70}|mestrado[^\\n.]{0,70}|cursando[^\\n.]{0,70})");

    private static final Set<String> STOPWORDS = Set.of(
            "a", "o", "os", "as", "de", "da", "do", "das", "dos", "e", "em", "no", "na", "nos", "nas",
            "um", "uma", "para", "por", "com", "sem", "ou", "que", "se", "ao", "aos", "sua", "seu",
            "suas", "seus", "como", "mais", "entre", "sobre", "ate", "ja", "ser", "sao", "nao",
            "pelo", "pela", "pelos", "pelas", "este", "esta", "esse", "essa");

    private static final Set<String> FILLER = Set.of(
            "conhecimento", "conhecimentos", "basico", "basica", "minimo", "minima", "boa", "bom",
            "sera", "considerado", "considerada", "diferencial", "processos", "processo", "atividades",
            "atividade", "inicial", "novos", "novas", "novo", "nova", "setor", "area", "experiencia",
            "experiencias", "colaborador",
            "colaboradores", "funcionario", "funcionarios", "interno", "interna", "simples",
            "apoiar", "realizar", "prestar", "manter", "garantir", "auxiliar", "elaborar", "zelar",
            "contribuir", "acompanhar", "atualizar");

    private static final Set<String> SHORT_TOKENS = Set.of("rh", "dp", "clt", "pj", "ti", "va", "vt");

    /** Uma palavra só, genérica, não prova a rotina. "Integração" de pagamento não é integração de funcionários. */
    private static final Set<String> LONE_GENERIC = Set.of(
            "integracao", "sistemas", "sistema", "documentos", "documento", "informacoes", "informacao",
            "controles", "controle", "processos", "processo", "atualizacao", "atualizados", "rotinas", "rotina");

    public ScoreResult score(
            JobVacancy vacancy,
            List<Map<String, String>> experiences,
            List<String> skills,
            String seniorityGuess,
            boolean hasCurriculum,
            BigDecimal salaryExpectation,
            String resumeText,
            String jobPositionRequirements) {
        Corpus corpus = Corpus.of(resumeText, experiences, skills);
        List<Map<String, Object>> criteria = new ArrayList<>();

        int title = titleScore(experiences, vacancy.getJobTitle(), corpus);
        criteria.add(criterion(
                "title",
                "Cargo semelhante",
                textOr(vacancy.getJobTitle(), "Cargo da vaga"),
                titleFound(title, experiences, vacancy.getJobTitle()),
                title,
                3));

        if (vacancy.getSeniorityLevel() != null) {
            int seniority = seniorityScore(seniorityGuess, vacancy.getSeniorityLevel());
            criteria.add(criterion(
                    "seniority",
                    "Senioridade",
                    seniorityLabel(vacancy.getSeniorityLevel()),
                    seniorityFound(seniorityGuess, vacancy.getSeniorityLevel(), seniority),
                    seniority,
                    2));
        }

        int requirementIndex = 0;
        for (String requirement : requirementsOf(vacancy)) {
            int score = scoreRequirement(requirement, corpus);
            criteria.add(criterion(
                    "req-" + requirementIndex,
                    requirementLabel(requirement, requirementIndex),
                    requirement,
                    requirementFound(score, requirement, corpus),
                    score,
                    2));
            requirementIndex++;
        }

        String routines = joinNonBlank(vacancy.getActivities(), vacancy.getAssignments());
        if (StringUtils.hasText(routines)) {
            LineFit fit = scoreLines(routines, corpus);
            criteria.add(criterion(
                    "activities",
                    "Atividades e atribuições",
                    previewItems(routines),
                    fit.narrative(routines),
                    fit.score(),
                    2));
        }

        if (StringUtils.hasText(jobPositionRequirements)) {
            LineFit fit = scoreLines(jobPositionRequirements, corpus);
            criteria.add(criterion(
                    "job-position",
                    "Requisitos do cargo",
                    previewItems(jobPositionRequirements),
                    fit.narrative(jobPositionRequirements),
                    fit.score(),
                    2));
        }

        int totalScore = criteria.isEmpty() ? 0 : totalFromCriteria(criteria);
        String summary = buildSummary(totalScore, hasCurriculum, criteria, salaryNote(vacancy, salaryExpectation));

        Map<String, Object> analysis = new LinkedHashMap<>();
        analysis.put("summary", summary);
        analysis.put("hasCurriculum", hasCurriculum);
        analysis.put("seniorityGuess", seniorityGuess);
        analysis.put("skills", skills == null ? List.of() : skills);
        analysis.put("matchedSkills", matchedRequirements(requirementsOf(vacancy), corpus, true));
        analysis.put("missingSkills", matchedRequirements(requirementsOf(vacancy), corpus, false));
        analysis.put("criteria", criteria);
        analysis.put("rubricVersion", RUBRIC_VERSION);

        return new ScoreResult(BigDecimal.valueOf(totalScore).setScale(2, RoundingMode.HALF_UP), analysis);
    }

    private static int scoreRequirement(String requirement, Corpus corpus) {
        if (isEducation(requirement)) {
            return educationScore(requirement, corpus);
        }
        Integer months = requiredMonths(requirement);
        if (months != null) {
            return experienceScore(requirement, months, corpus);
        }
        if (isOffice(requirement)) {
            return officeScore(corpus, requirement);
        }
        if (isCommunication(requirement)) {
            return communicationScore(requirement, corpus);
        }
        return coverage(requirement, corpus);
    }

    private static boolean isEducation(String requirement) {
        String normalized = normalize(requirement);
        return normalized.contains("ensino")
                || normalized.contains("superior")
                || normalized.contains("graduac")
                || normalized.contains("cursando")
                || normalized.contains("faculdade")
                || normalized.contains("tecnologo");
    }

    private static int educationScore(String requirement, Corpus corpus) {
        boolean level = corpus.hasAny(
                "cursando", "graduacao", "superior", "tecnologo", "bacharel", "licenciatura",
                "faculdade", "universidade", "pos");
        boolean course = false;
        for (String alternative : courseAlternatives(requirement)) {
            List<String> tokens = contentTokens(alternative, false);
            if (!tokens.isEmpty() && tokens.stream().allMatch(corpus::has)) {
                course = true;
                break;
            }
        }
        if (level && course) {
            return 100;
        }
        if (course) {
            return 90;
        }
        if (level) {
            return 55;
        }
        return coverage(requirement, corpus);
    }

    private static List<String> courseAlternatives(String requirement) {
        String focus = requirement;
        Matcher marker = Pattern.compile("(?i)\\s+em\\s+").matcher(requirement);
        if (marker.find()) {
            focus = requirement.substring(marker.end());
        }
        String[] parts = focus.split("(?i)\\s*,\\s*|\\s+ou\\s+");
        List<String> alternatives = new ArrayList<>();
        for (String part : parts) {
            String trimmed = part.trim();
            if (contentTokens(trimmed, false).size() >= 1) {
                alternatives.add(trimmed);
            }
        }
        return alternatives;
    }

    private static int experienceScore(String requirement, int requiredMonths, Corpus corpus) {
        String domain = requirement.replaceAll("(?i)\\d+\\s*(meses|m[eê]s|anos|ano)", " ");
        int concept = coverage(domain, corpus);
        boolean enoughTime = corpus.months() >= requiredMonths && corpus.months() > 0;
        if (enoughTime && concept >= 50) {
            return 100;
        }
        if (concept >= 70) {
            return 80;
        }
        if (enoughTime && concept >= 40) {
            return 70;
        }
        if (concept >= 40) {
            return 55;
        }
        if (enoughTime) {
            return 25;
        }
        return concept;
    }

    private static boolean isOffice(String requirement) {
        String normalized = normalize(requirement);
        return normalized.contains("office") || normalized.contains("excel") || normalized.contains("pacote");
    }

    private static int officeScore(Corpus corpus, String requirement) {
        boolean suite = corpus.has("office") || corpus.has("pacote");
        boolean excel = corpus.has("excel") || corpus.has("planilha") || corpus.has("planilhas");
        boolean other = corpus.has("word") || corpus.has("powerpoint") || corpus.has("planilha") || corpus.has("planilhas");
        if (suite || (excel && other)) {
            return 100;
        }
        if (excel) {
            return 80;
        }
        return coverage(requirement, corpus);
    }

    private static boolean isCommunication(String requirement) {
        String normalized = normalize(requirement);
        return normalized.contains("comunic") && (normalized.contains("verbal") || normalized.contains("escrit"));
    }

    private static int communicationScore(String requirement, Corpus corpus) {
        String normalized = normalize(requirement);
        int parts = 0;
        int hits = 0;
        if (normalized.contains("comunic")) {
            parts++;
            if (corpus.hasAny("comunicacao", "comunicativo", "comunicativa", "atendimento")) {
                hits++;
            }
        }
        if (normalized.contains("verbal") || normalized.contains("oral")) {
            parts++;
            if (corpus.hasAny("verbal", "oral", "telefonico", "telefonica", "presencial", "atendimento")) {
                hits++;
            }
        }
        if (normalized.contains("escrit")) {
            parts++;
            if (corpus.hasAny("escrita", "escrito", "relatorio", "relatorios", "redacao", "email")) {
                hits++;
            }
        }
        if (parts == 0) {
            return coverage(requirement, corpus);
        }
        return Math.round((hits * 100f) / parts);
    }

    private static int coverage(String expected, Corpus corpus) {
        List<String> tokens = contentTokens(expected, true);
        if (tokens.isEmpty()) {
            tokens = contentTokens(expected, false);
        }
        if (tokens.isEmpty()) {
            return 0;
        }
        int hits = 0;
        for (String token : tokens) {
            if (corpus.has(token)) {
                hits++;
            }
        }
        return Math.round((hits * 100f) / tokens.size());
    }

    private static LineFit scoreLines(String raw, Corpus corpus) {
        List<String> lines = splitItems(raw);
        if (lines.isEmpty()) {
            return new LineFit(0, List.of(), List.of());
        }
        int sum = 0;
        List<String> strong = new ArrayList<>();
        List<String> weak = new ArrayList<>();
        for (String line : lines) {
            int score = scoreRequirement(line, corpus);
            if (onlyGenericHit(line, corpus)) {
                score = 0;
            } else if (score < 70 && substantialHits(line, corpus) >= 2) {
                score = 70;
            }
            sum += score;
            String shortLine = shorten(line);
            if (score >= 70) {
                strong.add(shortLine);
            } else if (score < 40) {
                weak.add(shortLine);
            }
        }
        return new LineFit(Math.round((float) sum / lines.size()), strong, weak);
    }

    private static List<String> requirementsOf(JobVacancy vacancy) {
        if (vacancy.getRequirementItems() != null && !vacancy.getRequirementItems().isEmpty()) {
            List<String> items = new ArrayList<>();
            for (String item : vacancy.getRequirementItems()) {
                if (StringUtils.hasText(item)) {
                    items.add(item.trim());
                }
            }
            if (!items.isEmpty()) {
                return items;
            }
        }
        return splitItems(vacancy.getRequirements());
    }

    private static List<String> splitItems(String value) {
        if (!StringUtils.hasText(value)) {
            return List.of();
        }
        String[] lines = value.split("[\\r\\n;•]+");
        List<String> result = new ArrayList<>();
        for (String line : lines) {
            String trimmed = line == null ? "" : line.trim().replaceFirst("^[-–—]+\\s*", "");
            if (!trimmed.isEmpty()) {
                result.add(trimmed);
            }
        }
        return result;
    }

    private static int titleScore(List<Map<String, String>> experiences, String jobTitle, Corpus corpus) {
        if (!StringUtils.hasText(jobTitle)) {
            return 0;
        }
        int best = 0;
        if (experiences != null) {
            for (Map<String, String> experience : experiences) {
                if (experience == null) {
                    continue;
                }
                String title = firstText(experience, "jobTitle", "title", "role");
                if (StringUtils.hasText(title)) {
                    best = Math.max(best, coverage(jobTitle, Corpus.of(title, List.of(), List.of())));
                }
            }
        }
        return Math.max(best, coverage(jobTitle, corpus));
    }

    private static String titleFound(int score, List<Map<String, String>> experiences, String jobTitle) {
        if (!StringUtils.hasText(jobTitle)) {
            return "A vaga não tem título para comparar.";
        }
        String asked = jobTitle.trim();
        String matched = closestTitle(experiences, jobTitle);
        String listed = joinNatural(listedTitles(experiences));
        if (score >= 70 && StringUtils.hasText(matched)) {
            return "A vaga pede um cargo próximo de \"" + asked + "\". No currículo, o cargo avaliado foi \""
                    + matched + "\".";
        }
        if (score >= 70) {
            return "A vaga pede um cargo próximo de \"" + asked
                    + "\". Os termos desse cargo aparecem no texto do currículo.";
        }
        if (StringUtils.hasText(listed)) {
            String compared = listedTitles(experiences).size() > 1
                    ? "os cargos avaliados foram " + quoteTitles(listedTitles(experiences))
                    : "o cargo avaliado foi \"" + listed + "\"";
            return "A vaga pede um cargo próximo de \"" + asked + "\". No currículo, " + compared
                    + ", sem os termos do pedido.";
        }
        return "A vaga pede um cargo próximo de \"" + asked + "\". O currículo não traz um cargo com esses termos.";
    }

    private static List<String> listedTitles(List<Map<String, String>> experiences) {
        List<String> titles = new ArrayList<>();
        if (experiences == null) {
            return titles;
        }
        for (Map<String, String> experience : experiences) {
            if (experience == null) {
                continue;
            }
            String title = firstText(experience, "jobTitle", "title", "role").trim();
            if (StringUtils.hasText(title) && !titles.contains(title)) {
                titles.add(title);
            }
            if (titles.size() >= 2) {
                break;
            }
        }
        return titles;
    }

    private static String closestTitle(List<Map<String, String>> experiences, String jobTitle) {
        if (experiences == null) {
            return "";
        }
        String bestTitle = "";
        int best = 0;
        for (Map<String, String> experience : experiences) {
            if (experience == null) {
                continue;
            }
            String title = firstText(experience, "jobTitle", "title", "role");
            if (!StringUtils.hasText(title)) {
                continue;
            }
            int score = coverage(jobTitle, Corpus.of(title, List.of(), List.of()));
            if (score > best) {
                best = score;
                bestTitle = title.trim();
            }
        }
        return bestTitle;
    }

    private static String seniorityLabel(JobVacancySeniorityEnum seniority) {
        return switch (seniority) {
            case JUNIOR -> "Júnior";
            case PLENO -> "Pleno";
            case SENIOR -> "Sênior";
        };
    }

    private static int seniorityRank(String value) {
        String normalized = normalize(value);
        if (normalized.contains("senior") || normalized.contains("senio")) {
            return 2;
        }
        if (normalized.contains("pleno")) {
            return 1;
        }
        if (normalized.contains("junior") || normalized.contains("jr")) {
            return 0;
        }
        return -1;
    }

    private static int seniorityScore(String seniorityGuess, JobVacancySeniorityEnum required) {
        if (required == null || !StringUtils.hasText(seniorityGuess)) {
            return 40;
        }
        int guess = seniorityRank(seniorityGuess);
        int expected = seniorityRank(required.name());
        if (guess < 0 || expected < 0) {
            return 40;
        }
        int distance = Math.abs(guess - expected);
        if (distance == 0) {
            return 100;
        }
        if (distance == 1) {
            return 65;
        }
        return 35;
    }

    private static String seniorityFound(String seniorityGuess, JobVacancySeniorityEnum required, int score) {
        String label = seniorityLabel(required).toLowerCase(Locale.ROOT);
        String asked = "A vaga pede nível " + label + ". ";
        String read = seniorityLabelFromGuess(seniorityGuess);
        if (read == null) {
            return asked + "A senioridade não veio explícita no currículo; tratei como neutra para não punir o restante.";
        }
        String trajectory = "No currículo, a trajetória lida foi " + read.toLowerCase(Locale.ROOT);
        if (score >= 90) {
            return asked + trajectory + ", no mesmo nível.";
        }
        if (score >= 60) {
            return asked + trajectory + ", um degrau distante do pedido.";
        }
        return asked + trajectory + ", distante do nível pedido.";
    }

    private static String seniorityLabelFromGuess(String seniorityGuess) {
        if (!StringUtils.hasText(seniorityGuess)) {
            return null;
        }
        int rank = seniorityRank(seniorityGuess);
        if (rank < 0) {
            return null;
        }
        return switch (rank) {
            case 0 -> "Júnior";
            case 1 -> "Pleno";
            default -> "Sênior";
        };
    }

    private static String requirementLabel(String requirement, int index) {
        if (isEducation(requirement)) {
            return "Formação";
        }
        if (requiredMonths(requirement) != null) {
            return "Experiência";
        }
        if (isOffice(requirement)) {
            return "Ferramentas";
        }
        if (isCommunication(requirement)) {
            return "Comunicação";
        }
        String normalized = normalize(requirement);
        if (normalized.contains("organiz") || normalized.contains("detalhe")) {
            return "Organização";
        }
        return "Requisito " + (index + 1);
    }

    private static boolean onlyGenericHit(String line, Corpus corpus) {
        List<String> hits = new ArrayList<>();
        for (String token : contentTokens(line, true)) {
            if (corpus.has(token)) {
                hits.add(token);
            }
        }
        return hits.size() == 1 && LONE_GENERIC.contains(hits.get(0));
    }

    private static int substantialHits(String line, Corpus corpus) {
        int hits = 0;
        for (String token : contentTokens(line, true)) {
            if (token.length() >= 8 && corpus.has(token)) {
                hits++;
            }
        }
        return hits;
    }

    private static String requirementFound(int score, String requirement, Corpus corpus) {
        String asked = "A vaga pede: " + shorten(requirement, 140) + ". ";
        if (isEducation(requirement)) {
            String excerpt = formationExcerpt(corpus.source());
            if (score >= 75) {
                return asked + (excerpt.isEmpty()
                        ? "No currículo, a formação citada atende o curso pedido."
                        : "No currículo, a formação lida foi \"" + excerpt + "\", compatível com o curso pedido.");
            }
            if (!excerpt.isEmpty()) {
                return asked + "No currículo, a formação lida foi \"" + excerpt + "\", que não é o curso pedido.";
            }
            return asked + "No currículo não aparecem o nível nem o curso pedidos.";
        }
        Integer months = requiredMonths(requirement);
        if (months != null) {
            String time = corpus.months() > 0
                    ? "as datas de emprego somam cerca de " + corpus.months()
                            + " meses (o pedido é de " + months + "). "
                    : "não há datas de emprego legíveis para contar o tempo. ";
            return asked + "No currículo, " + time + capitalize(areaVerdict(requirement, corpus));
        }
        if (isOffice(requirement)) {
            return asked + "No currículo, " + officeVerdict(corpus);
        }
        if (isCommunication(requirement)) {
            return asked + "No currículo, " + communicationVerdict(requirement, corpus);
        }
        return asked + "No currículo, " + termsVerdict(score, requirement, corpus);
    }

    private static String areaVerdict(String requirement, Corpus corpus) {
        List<String> hits = visibleHits(requirement, corpus);
        if (hits.isEmpty()) {
            return "não há rotina da área pedida.";
        }
        return "aparecem termos da área (" + joinNatural(hits) + ").";
    }

    private static String officeVerdict(Corpus corpus) {
        List<String> present = new ArrayList<>();
        if (corpus.has("excel") || corpus.has("planilha") || corpus.has("planilhas")) {
            present.add("Excel ou planilha");
        }
        if (corpus.has("word")) {
            present.add("Word");
        }
        if (corpus.has("powerpoint")) {
            present.add("PowerPoint");
        }
        if (corpus.has("office") || corpus.has("pacote")) {
            present.add("pacote Office");
        }
        if (present.isEmpty()) {
            return "não há Excel, Word, PowerPoint nem pacote Office.";
        }
        return "aparecem " + joinNatural(present) + ".";
    }

    private static String communicationVerdict(String requirement, Corpus corpus) {
        String normalized = normalize(requirement);
        List<String> present = new ArrayList<>();
        List<String> absent = new ArrayList<>();
        if (normalized.contains("comunic") || normalized.contains("verbal") || normalized.contains("oral")) {
            if (corpus.hasAny("comunicacao", "comunicativo", "comunicativa", "verbal", "oral", "telefonico", "presencial", "atendimento")) {
                present.add("comunicação falada");
            } else {
                absent.add("comunicação falada");
            }
        }
        if (normalized.contains("escrit")) {
            if (corpus.hasAny("escrita", "escrito", "relatorio", "relatorios", "redacao", "email")) {
                present.add("comunicação escrita");
            } else {
                absent.add("comunicação escrita");
            }
        }
        if (present.isEmpty() && absent.isEmpty()) {
            return termsVerdict(0, requirement, corpus);
        }
        if (present.isEmpty()) {
            if (absent.size() == 2) {
                return "não há " + absent.get(0) + " nem " + absent.get(1) + ".";
            }
            return "não há " + joinNatural(absent) + ".";
        }
        if (absent.isEmpty()) {
            return "aparece " + joinNatural(present) + ".";
        }
        return "aparece " + joinNatural(present) + ", mas não " + joinNatural(absent) + ".";
    }

    private static String termsVerdict(int score, String requirement, Corpus corpus) {
        List<String> hits = visibleHits(requirement, corpus);
        if (hits.isEmpty()) {
            return "esses termos não aparecem.";
        }
        if (score >= 75) {
            return "aparecem " + joinNatural(hits) + ".";
        }
        return "há só parte do pedido (" + joinNatural(hits) + ").";
    }

    private static List<String> visibleHits(String requirement, Corpus corpus) {
        List<String> hits = new ArrayList<>();
        if (!StringUtils.hasText(requirement)) {
            return hits;
        }
        for (String word : requirement.split("\\s+")) {
            String cleaned = word.replaceAll("^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$", "");
            String token = normalize(cleaned);
            if (!StringUtils.hasText(token) || STOPWORDS.contains(token) || FILLER.contains(token)) {
                continue;
            }
            if (token.length() < 3 && !SHORT_TOKENS.contains(token)) {
                continue;
            }
            if (corpus.has(token) && !hits.contains(cleaned)) {
                hits.add(cleaned);
            }
            if (hits.size() >= 4) {
                break;
            }
        }
        return hits;
    }

    private static String formationExcerpt(String source) {
        if (!StringUtils.hasText(source)) {
            return "";
        }
        Matcher matcher = FORMATION.matcher(source.replace('\n', ' '));
        if (!matcher.find()) {
            return "";
        }
        return shorten(matcher.group().replaceAll("\\s+", " "), 90);
    }

    private static String previewItems(String raw) {
        List<String> items = splitItems(raw).stream().map(item -> shorten(item, 80)).toList();
        if (items.isEmpty()) {
            return "Não informado";
        }
        String joined = joinNatural(items.size() <= 4 ? items : items.subList(0, 4));
        return items.size() > 4 ? joined + " e outras" : joined;
    }

    private static List<String> matchedRequirements(List<String> requirements, Corpus corpus, boolean matched) {
        List<String> result = new ArrayList<>();
        for (String requirement : requirements) {
            int score = scoreRequirement(requirement, corpus);
            boolean hit = score >= 60;
            if (hit == matched) {
                result.add(requirement);
            }
        }
        return result;
    }

    private static String buildSummary(
            int totalScore, boolean hasCurriculum, List<Map<String, Object>> criteria, String salaryNote) {
        List<String> strong = labelsWhere(criteria, score -> score >= 75, 3);
        List<String> weak = labelsWhere(criteria, score -> score < 50, 3);
        StringBuilder summary = new StringBuilder();
        summary.append("Leitura do currículo: compatibilidade de ").append(totalScore).append("%. ");
        if (!hasCurriculum) {
            summary.append("Sem o arquivo do currículo, usei só as experiências informadas. ");
        }
        if (!strong.isEmpty()) {
            summary.append("Encaixa bem em ").append(joinNatural(strong)).append(". ");
        }
        if (!weak.isEmpty()) {
            if (totalScore < 50) {
                summary.append("O que a vaga pede não se confirma em ").append(joinNatural(weak)).append('.');
            } else {
                summary.append("Vale confirmar ").append(joinNatural(weak)).append('.');
            }
        } else {
            List<String> partial = labelsWhere(criteria, score -> score >= 50 && score < 75, 2);
            if (!partial.isEmpty()) {
                summary.append("O ponto mais fraco é ").append(joinNatural(partial)).append(".");
            } else if (!strong.isEmpty()) {
                summary.append("Não há lacuna relevante entre o pedido e o que o currículo mostra.");
            }
        }
        if (StringUtils.hasText(salaryNote)) {
            summary.append(' ').append(salaryNote);
        }
        return summary.toString().trim();
    }

    private static String salaryNote(JobVacancy vacancy, BigDecimal expectation) {
        if (expectation == null) {
            return null;
        }
        BigDecimal ceiling = vacancy.getSalaryMax() != null ? vacancy.getSalaryMax() : vacancy.getSalary();
        if (ceiling == null || ceiling.signum() <= 0) {
            return null;
        }
        if (expectation.compareTo(ceiling.multiply(new BigDecimal("1.30"))) > 0) {
            return "A pretensão salarial fica acima da faixa da vaga.";
        }
        return null;
    }

    private static List<String> labelsWhere(
            List<Map<String, Object>> criteria, java.util.function.IntPredicate predicate, int limit) {
        List<String> labels = new ArrayList<>();
        for (Map<String, Object> item : criteria) {
            int score = ((Number) item.get("score")).intValue();
            if (!predicate.test(score)) {
                continue;
            }
            Object label = item.get("label");
            if (label != null && StringUtils.hasText(label.toString())) {
                labels.add(label.toString().toLowerCase(Locale.ROOT));
            }
            if (labels.size() >= limit) {
                break;
            }
        }
        return labels;
    }

    private static Map<String, Object> criterion(
            String key, String label, String expected, String found, int score, int weight) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", key);
        item.put("key", key);
        item.put("label", label);
        item.put("required", expected);
        item.put("expected", expected);
        item.put("found", found);
        item.put("score", score);
        item.put("weight", weight);
        return item;
    }

    private static int totalFromCriteria(List<Map<String, Object>> criteria) {
        int weightedSum = 0;
        int weightTotal = 0;
        for (Map<String, Object> item : criteria) {
            int score = ((Number) item.get("score")).intValue();
            int weight = ((Number) item.get("weight")).intValue();
            weightedSum += score * weight;
            weightTotal += weight;
        }
        if (weightTotal == 0) {
            return 0;
        }
        return Math.round((float) weightedSum / weightTotal);
    }

    private static Integer requiredMonths(String requirement) {
        if (!StringUtils.hasText(requirement)) {
            return null;
        }
        Matcher matcher = REQUIRED_DURATION.matcher(normalize(requirement));
        if (!matcher.find()) {
            return null;
        }
        int amount = Integer.parseInt(matcher.group(1));
        String unit = matcher.group(2);
        if (unit.startsWith("ano")) {
            return amount * 12;
        }
        return amount;
    }

    private static int estimateMonths(String raw) {
        if (!StringUtils.hasText(raw)) {
            return 0;
        }
        Matcher matcher = DATE_RANGE.matcher(raw);
        int total = 0;
        YearMonth today = YearMonth.from(LocalDate.now());
        while (matcher.find()) {
            int startMonth = Integer.parseInt(matcher.group(1));
            int startYear = Integer.parseInt(matcher.group(2));
            YearMonth start = YearMonth.of(startYear, clampMonth(startMonth));
            YearMonth end;
            if (matcher.group(4) != null) {
                end = YearMonth.of(Integer.parseInt(matcher.group(4)), clampMonth(Integer.parseInt(matcher.group(3))));
            } else {
                end = today;
            }
            int months = (end.getYear() - start.getYear()) * 12 + (end.getMonthValue() - start.getMonthValue());
            if (months > 0 && months < 480) {
                total += months;
            }
        }
        return total;
    }

    private static int clampMonth(int month) {
        return Math.max(1, Math.min(12, month));
    }

    private static List<String> contentTokens(String value, boolean dropFiller) {
        String normalized = normalize(value);
        if (!StringUtils.hasText(normalized)) {
            return List.of();
        }
        List<String> tokens = new ArrayList<>();
        for (String token : normalized.split("\\s+")) {
            if (STOPWORDS.contains(token)) {
                continue;
            }
            if (dropFiller && FILLER.contains(token)) {
                continue;
            }
            if (token.length() < 3 && !SHORT_TOKENS.contains(token)) {
                continue;
            }
            tokens.add(token);
        }
        if (normalized.contains("recursos humanos") && !tokens.contains("rh")) {
            tokens.add("rh");
        }
        return tokens;
    }

    private static boolean tokensMatch(String expected, String found) {
        if (expected.equals(found)) {
            return true;
        }
        if (containsAsWord(expected, found) || containsAsWord(found, expected)) {
            return true;
        }
        String expectedStem = stem(expected);
        String foundStem = stem(found);
        if (expectedStem.equals(foundStem)) {
            return true;
        }
        if (expectedStem.length() >= 5 && foundStem.startsWith(expectedStem) && foundStem.length() - expectedStem.length() <= 3) {
            return true;
        }
        if (foundStem.length() >= 5 && expectedStem.startsWith(foundStem) && expectedStem.length() - foundStem.length() <= 3) {
            return true;
        }
        return expected.length() >= 6
                && found.length() >= 6
                && Math.abs(expected.length() - found.length()) <= 2
                && levenshtein(expected, found) <= 1;
    }

    /** "organiza" não pode engolir "organizacional"; o trecho menor precisa ser quase o token inteiro. */
    private static boolean containsAsWord(String shorter, String longer) {
        if (shorter.length() < 4 || shorter.length() > longer.length() || !longer.contains(shorter)) {
            return false;
        }
        return shorter.length() * 100 >= longer.length() * 72;
    }

    private static String stem(String token) {
        String value = token;
        if (value.length() > 4 && value.endsWith("s")) {
            value = value.substring(0, value.length() - 1);
        }
        String[] suffixes = {"mente", "mento", "cao", "coes", "ando", "endo", "indo", "ado", "ada", "ido", "ida"};
        for (String suffix : suffixes) {
            if (value.length() - suffix.length() >= 4 && value.endsWith(suffix)) {
                return value.substring(0, value.length() - suffix.length());
            }
        }
        if (value.length() > 6 && (value.endsWith("ar") || value.endsWith("er") || value.endsWith("ir"))) {
            return value.substring(0, value.length() - 2);
        }
        return value;
    }

    private static int levenshtein(String left, String right) {
        int[] previous = new int[right.length() + 1];
        int[] current = new int[right.length() + 1];
        for (int j = 0; j <= right.length(); j++) {
            previous[j] = j;
        }
        for (int i = 1; i <= left.length(); i++) {
            current[0] = i;
            for (int j = 1; j <= right.length(); j++) {
                int cost = left.charAt(i - 1) == right.charAt(j - 1) ? 0 : 1;
                current[j] = Math.min(Math.min(current[j - 1] + 1, previous[j] + 1), previous[j - 1] + cost);
            }
            int[] swap = previous;
            previous = current;
            current = swap;
        }
        return previous[right.length()];
    }

    private static String firstText(Map<String, String> map, String... keys) {
        for (String key : keys) {
            String value = map.get(key);
            if (StringUtils.hasText(value)) {
                return value;
            }
        }
        return "";
    }

    private static String joinNonBlank(String first, String second) {
        StringBuilder builder = new StringBuilder();
        if (StringUtils.hasText(first)) {
            builder.append(first.trim());
        }
        if (StringUtils.hasText(second)) {
            if (!builder.isEmpty()) {
                builder.append('\n');
            }
            builder.append(second.trim());
        }
        return builder.toString();
    }

    private static String joinNatural(List<String> parts) {
        if (parts.isEmpty()) {
            return "";
        }
        if (parts.size() == 1) {
            return parts.get(0);
        }
        if (parts.size() == 2) {
            return parts.get(0) + " e " + parts.get(1);
        }
        return String.join(", ", parts.subList(0, parts.size() - 1)) + " e " + parts.get(parts.size() - 1);
    }

    private static String shorten(String value) {
        return shorten(value, 72);
    }

    private static String shorten(String value, int max) {
        String trimmed = value.trim().replaceFirst("^[-–—]+\\s*", "").replaceFirst("[.\\s]+$", "");
        if (trimmed.length() <= max) {
            return trimmed;
        }
        return trimmed.substring(0, Math.max(1, max - 1)) + "…";
    }

    private static String quoteTitles(List<String> titles) {
        List<String> quoted = new ArrayList<>();
        for (String title : titles) {
            quoted.add("\"" + title + "\"");
        }
        return joinNatural(quoted);
    }

    private static String capitalize(String value) {
        if (!StringUtils.hasText(value)) {
            return value;
        }
        return Character.toUpperCase(value.charAt(0)) + value.substring(1);
    }

    private static String textOr(String value, String fallback) {
        return StringUtils.hasText(value) ? value.trim() : fallback;
    }

    private static String normalize(String value) {
        if (value == null) {
            return "";
        }
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT);
        return NON_ALNUM.matcher(normalized).replaceAll(" ").replaceAll("\\s+", " ").trim();
    }

    private record LineFit(int score, List<String> strong, List<String> weak) {
        private String narrative(String rawAsked) {
            List<String> asked = splitItems(rawAsked).stream().map(VacancyFitScoringService::shorten).toList();
            StringBuilder text = new StringBuilder();
            if (!asked.isEmpty()) {
                text.append("A vaga pede: ").append(joinNatural(limit(asked, 3)));
                if (asked.size() > 3) {
                    text.append(" e outras");
                }
                text.append(". ");
            }
            if (!strong.isEmpty()) {
                text.append("No currículo aparece: ").append(joinNatural(limit(strong, 3))).append(". ");
            }
            if (!weak.isEmpty()) {
                text.append("Não apareceu no currículo: ").append(joinNatural(limit(weak, 3))).append('.');
            } else if (strong.isEmpty()) {
                text.append(score >= 50
                        ? "Há sinais parciais dessas rotinas no currículo."
                        : "No currículo essas rotinas não aparecem.");
            }
            return text.toString().trim();
        }

        private static List<String> limit(List<String> values, int max) {
            return values.size() <= max ? values : values.subList(0, max);
        }
    }

    private record Corpus(String text, Set<String> tokens, int months, String source) {
        private static Corpus of(String resumeText, List<Map<String, String>> experiences, List<String> skills) {
            StringBuilder raw = new StringBuilder();
            if (StringUtils.hasText(resumeText)) {
                raw.append(resumeText).append('\n');
            }
            if (experiences != null) {
                for (Map<String, String> experience : experiences) {
                    if (experience == null) {
                        continue;
                    }
                    experience.values().forEach(value -> {
                        if (StringUtils.hasText(value)) {
                            raw.append(' ').append(value);
                        }
                    });
                }
            }
            if (skills != null) {
                for (String skill : skills) {
                    if (StringUtils.hasText(skill)) {
                        raw.append(' ').append(skill);
                    }
                }
            }
            String source = raw.toString();
            String normalized = normalize(source);
            Set<String> tokens = new LinkedHashSet<>(contentTokens(normalized, false));
            if (normalized.contains("recursos humanos")) {
                tokens.add("rh");
            }
            return new Corpus(normalized, tokens, estimateMonths(source), source);
        }

        private boolean has(String token) {
            if (tokens.contains(token)) {
                return true;
            }
            if ("rh".equals(token) && text.contains("recursos humanos")) {
                return true;
            }
            for (String candidate : tokens) {
                if (tokensMatch(token, candidate)) {
                    return true;
                }
            }
            return false;
        }

        private boolean hasAny(String... options) {
            for (String option : options) {
                if (has(option)) {
                    return true;
                }
            }
            return false;
        }
    }

    public record ScoreResult(BigDecimal score, Map<String, Object> analysis) {}
}
