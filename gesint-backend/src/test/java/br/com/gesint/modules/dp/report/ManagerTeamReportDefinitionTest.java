package br.com.gesint.modules.dp.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.lang.reflect.Constructor;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.report.PdfReportRenderer;
import br.com.gesint.core.report.ReportBlock;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportHeader;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.entity.DataScopeEnum;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.department.service.DepartmentManagerDirectory;
import br.com.gesint.modules.dp.organization.department.service.DepartmentManagerDirectory.TeamMember;
import br.com.gesint.modules.dp.report.definition.ManagerTeamReportDefinition;
import br.com.gesint.modules.dp.report.model.ManagerTeamReportRow;
import br.com.gesint.modules.rh.report.support.ReportPeople;

class ManagerTeamReportDefinitionTest {

    private static final UUID ANA = UUID.randomUUID();
    private static final UUID BRUNO = UUID.randomUUID();
    private static final UUID CARLA = UUID.randomUUID();
    private static final UUID DIEGO = UUID.randomUUID();
    private static final UUID EVA = UUID.randomUUID();

    private final DepartmentManagerDirectory directory = mock(DepartmentManagerDirectory.class);
    private final DepartmentRepository departmentRepository = mock(DepartmentRepository.class);
    private ManagerTeamReportDefinition report;

    @BeforeEach
    void setUp() throws ReflectiveOperationException {
        Department finance = department("Financeiro", ANA, BRUNO);
        Department sales = department("Comercial", CARLA);
        when(departmentRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED))
                .thenReturn(List.of(finance, sales));
        when(directory.activeTeamMembers(any())).thenReturn(List.of(
                new TeamMember(DIEGO, finance.getId(), List.of(ANA, BRUNO)),
                new TeamMember(EVA, null, List.of())));
        when(directory.activeProfilesByCollaborator(any())).thenReturn(Map.of(
                ANA, List.of(profile("Gestor de área", DataScopeEnum.DEPARTMENT), profile("Aprovador", DataScopeEnum.TEAM)),
                CARLA, List.of(profile("Gestor de área", DataScopeEnum.DEPARTMENT))));
        when(directory.collaboratorNames(any())).thenReturn(Map.of(
                ANA, "Ana", BRUNO, "Bruno", CARLA, "Carla", DIEGO, "Diego", EVA, "Eva"));
        report = new ManagerTeamReportDefinition(directory, departmentRepository, emptyPeople());
    }

    @Test
    void groupsTeamsByActingProfileAndListsPeopleWithoutManager() {
        List<ManagerTeamReportRow> rows = report.load(new ReportFilterDto());

        assertThat(rows).extracting(ManagerTeamReportRow::managerName).containsExactly("Ana", "Bruno", "Carla", null);
        ManagerTeamReportRow ana = rows.getFirst();
        assertThat(ana.profiles()).extracting(ManagerTeamReportRow.Profile::name).containsExactly("Aprovador", "Gestor de área");
        assertThat(ana.members()).extracting(ManagerTeamReportRow.Member::name).containsExactly("Diego");
        assertThat(ana.managedDepartments()).containsExactly("Financeiro");
        assertThat(rows.get(1).profiles()).isEmpty();
        assertThat(rows.get(2).members()).isEmpty();
        assertThat(rows.get(3).members()).extracting(ManagerTeamReportRow.Member::name).containsExactly("Eva");

        ReportDocument document = report.document(new ReportFilterDto(), rows);
        List<String> sections = document.blocks().stream()
                .filter(ReportBlock.Section.class::isInstance)
                .map(block -> ((ReportBlock.Section) block).title())
                .toList();
        assertThat(sections).containsExactly(
                "Aprovador",
                "Gestor de área",
                "Gestores sem perfil de atuação ativo",
                "Colaboradores sem gestor responsável");

        byte[] pdf = new PdfReportRenderer(null).render(document, new ReportHeader(
                "Empresa Teste Ltda", "12345678000190", "Maria Gestora",
                OffsetDateTime.of(2026, 12, 11, 9, 30, 0, 0, ZoneOffset.ofHours(-3))));
        assertThat(new String(pdf, 0, 5)).isEqualTo("%PDF-");
    }

    private static Department department(String name, UUID... responsibles) {
        Department department = new Department();
        department.setId(UUID.randomUUID());
        department.setName(name);
        department.setStatus(StatusEnum.ACTIVE);
        department.setResponsibleCollaboratorIds(List.of(responsibles));
        return department;
    }

    private static ActingProfile profile(String name, DataScopeEnum scope) {
        ActingProfile profile = new ActingProfile();
        profile.setId(UUID.randomUUID());
        profile.setName(name);
        profile.setDataScope(scope);
        profile.setStatus(StatusEnum.ACTIVE);
        return profile;
    }

    private static ReportPeople emptyPeople() throws ReflectiveOperationException {
        Constructor<?> constructor = ReportPeople.class.getConstructors()[0];
        Object[] repositories = Stream.of(constructor.getParameterTypes()).map(type -> (Object) mock(type)).toArray();
        return (ReportPeople) constructor.newInstance(repositories);
    }
}
