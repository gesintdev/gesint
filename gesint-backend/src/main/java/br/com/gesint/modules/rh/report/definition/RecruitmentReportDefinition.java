package br.com.gesint.modules.rh.report.definition;

import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;
import br.com.gesint.modules.rh.person.jobvacancy.repository.JobVacancyRepository;
import br.com.gesint.modules.rh.person.jobvacancyapplication.entity.JobVacancyApplication;
import br.com.gesint.modules.rh.person.jobvacancyapplication.entity.JobVacancyApplicationStatusEnum;
import br.com.gesint.modules.rh.person.jobvacancyapplication.repository.JobVacancyApplicationRepository;

/** Vagas do periodo e o funil de candidaturas: inscritos, em processo, reprovados e contratados. */
@Component
public class RecruitmentReportDefinition extends BaseCatalogReport<RecruitmentReportDefinition.Funnel> {

    private static final Set<JobVacancyApplicationStatusEnum> IN_PROCESS = EnumSet.of(
            JobVacancyApplicationStatusEnum.SCREENING, JobVacancyApplicationStatusEnum.INTERVIEW, JobVacancyApplicationStatusEnum.OFFER);

    private final JobVacancyRepository vacancyRepository;
    private final JobVacancyApplicationRepository applicationRepository;

    public RecruitmentReportDefinition(JobVacancyRepository vacancyRepository, JobVacancyApplicationRepository applicationRepository) {
        super("rh", "recruitment", "jobvacancy:read");
        this.vacancyRepository = vacancyRepository;
        this.applicationRepository = applicationRepository;
    }

    @Override
    public String title() {
        return "Vagas e candidaturas";
    }

    @Override
    protected String slug() {
        return "vagas-e-candidaturas";
    }

    @Override
    protected String description() {
        return "Funil de recrutamento por vaga";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Funnel> load(ReportFilterDto filter) {
        Map<UUID, List<JobVacancyApplication>> applications = applicationRepository
                .findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(a -> a.getJobVacancyId() != null)
                .collect(Collectors.groupingBy(JobVacancyApplication::getJobVacancyId));
        return vacancyRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(v -> v.getStatus() == StatusEnum.ACTIVE || filter.covers(opened(v)))
                .filter(v -> !opened(v).isAfter(filter.getEndDate()))
                .map(v -> new Funnel(v, applications.getOrDefault(v.getId(), List.of())))
                .sorted((a, b) -> opened(a.vacancy()).compareTo(opened(b.vacancy())))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Funnel> rows) {
        long open = rows.stream().filter(f -> f.vacancy().getStatus() == StatusEnum.ACTIVE).count();
        int positions = rows.stream().mapToInt(f -> f.vacancy().getPositionsCount() == null ? 1 : f.vacancy().getPositionsCount()).sum();
        long applied = rows.stream().mapToLong(f -> f.applications().size()).sum();
        long hired = rows.stream().mapToLong(f -> f.count(EnumSet.of(JobVacancyApplicationStatusEnum.HIRED))).sum();
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Vagas", String.valueOf(rows.size())),
                        new Kpi("Abertas", String.valueOf(open), ReportTone.PRIMARY),
                        Kpi.of("Posições", String.valueOf(positions)),
                        Kpi.of("Candidaturas", String.valueOf(applied)),
                        new Kpi("Contratados", String.valueOf(hired), ReportTone.SUCCESS),
                        Kpi.of("Conversão", ReportFormat.percent(hired, applied)))
                .table(
                        List.of(
                                Column.left("Vaga", 2f),
                                Column.left("Departamento", 1.2f),
                                Column.center("Aberta em", 0.75f),
                                Column.center("Posições", 0.6f),
                                Column.center("Inscritos", 0.6f),
                                Column.center("Em processo", 0.75f),
                                Column.center("Reprovados", 0.7f),
                                Column.center("Desistências", 0.75f),
                                Column.center("Contratados", 0.75f),
                                Column.left("Situação", 0.7f)),
                        rows.stream().map(f -> Row.of(
                                Cell.of(ReportFormat.orDash(f.vacancy().getJobTitle())),
                                Cell.muted(ReportFormat.orDash(f.vacancy().getDepartment())),
                                Cell.of(ReportFormat.date(opened(f.vacancy()))),
                                Cell.of(String.valueOf(f.vacancy().getPositionsCount() == null ? 1 : f.vacancy().getPositionsCount())),
                                Cell.strong(String.valueOf(f.applications().size()), ReportTone.DEFAULT),
                                Cell.of(String.valueOf(f.count(IN_PROCESS))),
                                Cell.of(String.valueOf(f.count(EnumSet.of(JobVacancyApplicationStatusEnum.REJECTED)))),
                                Cell.muted(String.valueOf(f.count(EnumSet.of(JobVacancyApplicationStatusEnum.WITHDRAWN)))),
                                Cell.strong(String.valueOf(f.count(EnumSet.of(JobVacancyApplicationStatusEnum.HIRED))), ReportTone.SUCCESS),
                                f.vacancy().getStatus() == StatusEnum.ACTIVE
                                        ? Cell.strong("Aberta", ReportTone.PRIMARY)
                                        : Cell.muted("Encerrada"))).toList(),
                        "Nenhuma vaga no período.")
                .note("Vagas abertas hoje ou criadas no período. Conversão = contratados dividido por candidaturas.");
    }

    private static LocalDate opened(JobVacancy vacancy) {
        if (vacancy.getPublishedAt() != null) {
            return vacancy.getPublishedAt().atZoneSameInstant(ReportFormat.ZONE).toLocalDate();
        }
        return vacancy.getCreatedAt().atZoneSameInstant(ReportFormat.ZONE).toLocalDate();
    }

    /** Vaga e as candidaturas dela. */
    public record Funnel(JobVacancy vacancy, List<JobVacancyApplication> applications) {
        long count(Set<JobVacancyApplicationStatusEnum> statuses) {
            return applications.stream().filter(a -> statuses.contains(a.getApplicationStatus())).count();
        }
    }
}
