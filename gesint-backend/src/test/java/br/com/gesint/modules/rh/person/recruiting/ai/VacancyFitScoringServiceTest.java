package br.com.gesint.modules.rh.person.recruiting.ai;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancySeniorityEnum;

class VacancyFitScoringServiceTest {

    private final VacancyFitScoringService scoring = new VacancyFitScoringService();

    @Test
    void alignedHrResumeScoresLikeARecruiterNotAKeywordCounter() {
        JobVacancy vacancy = assistantVacancy();
        VacancyFitScoringService.ScoreResult result = scoring.score(
                vacancy,
                List.of(Map.of(
                        "jobTitle", "Assistente de Recursos Humanos",
                        "company", "Horizonte Serviços Empresariais Ltda.",
                        "description", "Apoio a recrutamento e seleção")),
                List.of("Pacote Office", "Organização"),
                "JUNIOR",
                true,
                null,
                MARINA_RESUME,
                """
                - Recrutamento e seleção.
                - Pacote Office.
                - Sistemas de RH.
                - Gestão de documentos.
                - Comunicação interna.
                - Noções de legislação trabalhista.
                """);

        int score = result.score().intValue();
        assertTrue(score >= 80, () -> "esperava >= 80, veio " + score + " " + result.analysis().get("summary"));
        assertTrue(criterion(result, "title") >= 90, "cargo com typo Assitente precisa reconhecer Assistente");
        assertTrue(criterion(result, "req-0") >= 80, "tecnólogo cursando em Gestão de RH atende a formação");
        assertTrue(criterion(result, "req-1") >= 80, "6 meses de RH não pode zerar quem tem anos de rotina");
        assertTrue(criterion(result, "req-2") >= 90, "Pacote Office citado no currículo");
        String summary = String.valueOf(result.analysis().get("summary"));
        assertTrue(summary.contains("Leitura do currículo"), summary);
    }

    @Test
    void unrelatedDeveloperResumeStaysLow() {
        VacancyFitScoringService.ScoreResult result = scoring.score(
                assistantVacancy(),
                List.of(Map.of("jobTitle", "Desenvolvedor Java", "description", "Microsserviços e AWS")),
                List.of("Java", "Spring Boot"),
                "SENIOR",
                true,
                null,
                """
                RICARDO MENDES OLIVEIRA
                Desenvolvedor de Software Sênior
                Experiência
                Desenvolvedor de Software Sênior - Nuvem Atlântica Ltda. 03/2019 - 11/2026
                Projeto e evolução de APIs em Java e Spring Boot. Microsserviços e implantação em AWS.
                Desenvolvedor de Software Pleno - Oficina Digital Ltda. 01/2016 - 02/2019
                Manutenção de sistemas web em Java. Integração com serviços de pagamento.
                Formação
                Bacharelado em Ciência da Computação. Concluído em 2015.
                Conhecimentos
                Java, Spring Boot, PostgreSQL, Docker, Kubernetes, AWS.
                """,
                "- Recrutamento e seleção.\n- Pacote Office.");

        int score = result.score().intValue();
        assertTrue(score < 45, () -> "currículo de outra área não pode passar de 45, veio " + score);
        String title = found(result, "title");
        assertTrue(title.contains("A vaga pede") && title.contains("Desenvolvedor Java"), title);
        String education = found(result, "req-0");
        assertTrue(education.contains("A vaga pede") && education.toLowerCase(java.util.Locale.ROOT).contains("computa"), education);
        String activities = found(result, "activities");
        assertTrue(activities.contains("A vaga pede") && activities.contains("Não apareceu no currículo"), activities);
        assertTrue(criterion(result, "req-1") < 50, () -> "anos de software não são rotina de RH: " + found(result, "req-1"));
        assertTrue(!activities.contains("integração de novos"), activities);

        VacancyFitScoringService.ScoreResult dumped = scoring.score(
                assistantVacancy(),
                List.of(
                        Map.of(
                                "jobTitle", "Desenvolvedor de Software Sênior",
                                "company", "Nuvem Atlântica Ltda.",
                                "description", "APIs em Java e Spring Boot, microsserviços e AWS"),
                        Map.of(
                                "jobTitle", "Desenvolvedor de Software Pleno",
                                "company", "Oficina Digital Ltda.",
                                "description", "Sistemas web em Java e integração com serviços de pagamento")),
                List.of("Java", "Spring Boot", "PostgreSQL", "Docker", "Kubernetes", "AWS", "Git", "Testes automatizados"),
                "SENIOR",
                true,
                null,
                """
                RICARDO MENDES OLIVEIRA
                Desenvolvedor de Software Sênior
                Experiência
                Desenvolvedor de Software Sênior - Nuvem Atlântica Ltda. 03/2019 - 11/2026
                Projeto e evolução de APIs em Java e Spring Boot. Microsserviços e implantação em AWS.
                Desenvolvedor de Software Pleno - Oficina Digital Ltda. 01/2016 - 02/2019
                Manutenção de sistemas web em Java. Integração com serviços de pagamento.
                Formação
                Bacharelado em Ciência da Computação. Concluído em 2015.
                """,
                """
                - Recrutamento e seleção.
                - Pacote Office.
                - Sistemas de RH.
                - Gestão de documentos.
                - Comunicação interna.
                - Noções de legislação trabalhista.
                """);
        assertTrue(dumped.score().intValue() < 45, dumped.analysis().get("summary").toString());
    }

    private static String found(VacancyFitScoringService.ScoreResult result, String key) {
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> criteria = (List<Map<String, Object>>) result.analysis().get("criteria");
        return criteria.stream()
                .filter(item -> key.equals(item.get("key")))
                .map(item -> String.valueOf(item.get("found")))
                .findFirst()
                .orElse("");
    }

    private static int criterion(VacancyFitScoringService.ScoreResult result, String key) {
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> criteria = (List<Map<String, Object>>) result.analysis().get("criteria");
        return criteria.stream()
                .filter(item -> key.equals(item.get("key")))
                .map(item -> ((Number) item.get("score")).intValue())
                .findFirst()
                .orElse(-1);
    }

    private static JobVacancy assistantVacancy() {
        JobVacancy vacancy = new JobVacancy();
        vacancy.setJobTitle("Assitente de Recursos Humanos");
        vacancy.setSeniorityLevel(JobVacancySeniorityEnum.JUNIOR);
        vacancy.setRequirementItems(List.of(
                "Ensino Superior cursando em Gestão de Recursos Humanos, Psicologia ou Administração",
                "Experiência mínima de 6 meses em atividades administrativas ou de RH",
                "Conhecimento básico em Pacote Office",
                "Boa comunicação verbal e escrita",
                "Organização e atenção aos detalhes",
                "Conhecimento básico em processos de recrutamento e seleção será considerado diferencial"));
        vacancy.setActivities(
                "Apoiar os processos de recrutamento e seleção; Realizar triagem e análise inicial de currículos; "
                        + "Agendar entrevistas com candidatos; Apoiar o processo de admissão de novos colaboradores; "
                        + "Organizar e manter atualizados os documentos dos colaboradores; Auxiliar na integração de novos funcionários; "
                        + "Apoiar ações de treinamento e desenvolvimento; Auxiliar na aplicação de pesquisas de clima organizacional; "
                        + "Prestar atendimento aos colaboradores para esclarecimento de dúvidas; "
                        + "Elaborar relatórios e controles administrativos de RH");
        vacancy.setAssignments(
                "Manter a organização dos processos e documentos do setor de Recursos Humanos; "
                        + "Garantir a atualização das informações cadastrais dos colaboradores; "
                        + "Acompanhar os prazos dos processos seletivos; Prestar suporte aos analistas e gestores de RH; "
                        + "Contribuir para a melhoria dos processos internos; "
                        + "Zelar pela confidencialidade das informações dos colaboradores");
        return vacancy;
    }

    private static final String MARINA_RESUME = """
            MARINA ALVES COSTA Assistente de Recursos Humanos
            RESUMO Profissional de Recursos Humanos com experiência em rotinas administrativas de RH,
            apoio a recrutamento e seleção, organização de documentos admissionais e integração de novos colaboradores.
            Vivência com triagem de currículos, agendamento de entrevistas, atualização de cadastros e elaboração de controles e relatórios.
            Perfil organizado, comunicativo e colaborativo, com atenção aos detalhes e cuidado no tratamento de informações confidenciais.
            EXPERIÊNCIA Assistente de Recursos Humanos — Horizonte Serviços 02/2024 – 11/2026
            Apoio às etapas operacionais de recrutamento e seleção, triagem inicial de currículos e contato com candidatos.
            Agendamento de entrevistas. Conferência e organização de documentos admissionais.
            Apoio à integração de novos colaboradores. Planilhas de vagas, admissões, treinamentos e indicadores de RH.
            Atendimento inicial a colaboradores.
            Auxiliar Administrativo — Centro Empresarial 08/2022 – 01/2024
            Organização de documentos e arquivos administrativos. Atendimento telefônico e presencial.
            FORMAÇÃO Tecnólogo em Gestão de Recursos Humanos. Cursando.
            CURSOS Recrutamento e Seleção na Prática. Rotinas de Departamento Pessoal e Admissão. Excel Intermediário.
            Comunicação e Atendimento ao Cliente.
            CONHECIMENTOS triagem de currículos, recrutamento e seleção, admissão, integração, gestão de documentos,
            Excel intermediário, pacote Office e sistemas de RH.
            Comportamentais: organização, comunicação interpessoal, atenção aos detalhes e confidencialidade.
            """;
}
