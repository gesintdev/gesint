package br.com.gesint.core.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import java.lang.reflect.Constructor;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import br.com.gesint.modules.dp.report.definition.BirthdayReportDefinition;
import br.com.gesint.modules.dp.report.definition.DismissalReportDefinition;
import br.com.gesint.modules.dp.report.definition.EmployeeRosterReportDefinition;
import br.com.gesint.modules.dp.report.definition.ExamDueReportDefinition;
import br.com.gesint.modules.dp.report.definition.ExperienceContractReportDefinition;
import br.com.gesint.modules.dp.report.definition.HeadcountReportDefinition;
import br.com.gesint.modules.dp.report.definition.ManagerTeamReportDefinition;
import br.com.gesint.modules.dp.report.definition.OccupationalExamReportDefinition;
import br.com.gesint.modules.dp.report.definition.TurnoverReportDefinition;
import br.com.gesint.modules.dp.report.definition.VacationBalanceReportDefinition;
import br.com.gesint.modules.dp.report.definition.VacationReportDefinition;
import br.com.gesint.modules.rh.report.definition.AdmissionReportDefinition;
import br.com.gesint.modules.rh.report.definition.DevelopmentPlanReportDefinition;
import br.com.gesint.modules.rh.report.definition.ExitInterviewReportDefinition;
import br.com.gesint.modules.rh.report.definition.ExperienceEvaluationReportDefinition;
import br.com.gesint.modules.rh.report.definition.JobRequisitionReportDefinition;
import br.com.gesint.modules.rh.report.definition.LeaveReportDefinition;
import br.com.gesint.modules.rh.report.definition.PeopleIndicatorsReportDefinition;
import br.com.gesint.modules.rh.report.definition.PerformanceReviewReportDefinition;
import br.com.gesint.modules.rh.report.definition.RecruitmentReportDefinition;
import br.com.gesint.modules.rh.report.support.ReportPeople;

/** Cada relatorio de DP/RH gera um PDF valido sem dados, e o catalogo nao tem chave repetida. */
class CatalogReportSmokeTest {

    private static final ReportHeader HEADER = new ReportHeader(
            "Empresa Teste Ltda", "12345678000190", "Maria Gestora",
            OffsetDateTime.of(2026, 12, 11, 9, 30, 0, 0, ZoneOffset.ofHours(-3)));

    private static final List<Class<? extends CatalogReport<?>>> REPORTS = List.of(
            EmployeeRosterReportDefinition.class, HeadcountReportDefinition.class, TurnoverReportDefinition.class,
            DismissalReportDefinition.class, VacationReportDefinition.class, VacationBalanceReportDefinition.class,
            OccupationalExamReportDefinition.class, ExamDueReportDefinition.class,
            ExperienceContractReportDefinition.class, BirthdayReportDefinition.class, AdmissionReportDefinition.class,
            LeaveReportDefinition.class, DevelopmentPlanReportDefinition.class, PerformanceReviewReportDefinition.class,
            ExperienceEvaluationReportDefinition.class, ExitInterviewReportDefinition.class,
            RecruitmentReportDefinition.class, JobRequisitionReportDefinition.class,
            PeopleIndicatorsReportDefinition.class, ManagerTeamReportDefinition.class);

    static Stream<CatalogReport<?>> reports() {
        return REPORTS.stream().map(CatalogReportSmokeTest::instantiate);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("reports")
    <R> void rendersWithoutData(CatalogReport<R> report) {
        ReportFilterDto filter = new ReportFilterDto();
        filter.setStartDate(LocalDate.of(2026, 11, 1));
        filter.setEndDate(LocalDate.of(2026, 11, 30));

        List<R> rows = report.load(filter);
        byte[] pdf = new PdfReportRenderer(null).render(report.document(filter, rows), HEADER);

        assertThat(new String(pdf, 0, 5)).isEqualTo("%PDF-");
        assertThat(report.filename(filter)).endsWith(".pdf");
    }

    @Test
    void catalogRejectsNothingAndResolvesEveryKey() {
        List<CatalogReport<?>> all = reports().toList();
        ReportCatalog catalog = new ReportCatalog(all);
        for (CatalogReport<?> report : all) {
            for (String system : report.systems()) {
                assertThat(catalog.authority(system, report.key())).isEqualTo(report.authority());
            }
        }
        assertThat(catalog.authority("dp", "missing")).isEqualTo("report:unknown");
    }

    private static CatalogReport<?> instantiate(Class<? extends CatalogReport<?>> type) {
        try {
            Constructor<?> constructor = type.getConstructors()[0];
            Object[] args = Stream.of(constructor.getParameterTypes()).map(CatalogReportSmokeTest::dependency).toArray();
            return (CatalogReport<?>) constructor.newInstance(args);
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static Object dependency(Class<?> type) {
        if (type == ReportPeople.class) {
            Constructor<?> constructor = ReportPeople.class.getConstructors()[0];
            Object[] repositories = Stream.of(constructor.getParameterTypes()).map(t -> (Object) mock(t)).toArray();
            try {
                return constructor.newInstance(repositories);
            } catch (ReflectiveOperationException ex) {
                throw new IllegalStateException(ex);
            }
        }
        return mock(type);
    }
}
