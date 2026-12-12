package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.branch.BranchContextHolder;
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
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.entity.DataScopeEnum;
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.department.service.DepartmentManagerDirectory;
import br.com.gesint.modules.dp.organization.department.service.DepartmentManagerDirectory.TeamMember;
import br.com.gesint.modules.dp.report.model.ManagerTeamReportRow;
import br.com.gesint.modules.dp.report.model.ManagerTeamReportRow.Member;
import br.com.gesint.modules.dp.report.model.ManagerTeamReportRow.Profile;
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;

/**
 * Equipes dos gestores responsaveis agrupadas pelo perfil de atuacao de cada gestor.
 *
 * Mesmas regras do cadastro de departamento e do assistente ({@link DepartmentManagerDirectory}):
 * gestor e quem esta em "Gestores responsaveis" do departamento; a equipe sao os colaboradores
 * ativos admitidos nesse departamento (ou em um abaixo dele sem gestor proprio). Quem tem mais de
 * um perfil aparece em cada um deles.
 */
@Component
public class ManagerTeamReportDefinition extends BaseCatalogReport<ManagerTeamReportRow> {

    private static final String NO_TEAM = "Sem equipe";

    private final DepartmentManagerDirectory directory;
    private final DepartmentRepository departmentRepository;
    private final ReportPeople people;

    public ManagerTeamReportDefinition(
            DepartmentManagerDirectory directory, DepartmentRepository departmentRepository, ReportPeople people) {
        super("dp", "manager-teams", "department:read");
        this.directory = directory;
        this.departmentRepository = departmentRepository;
        this.people = people;
    }

    @Override
    public String title() {
        return "Equipes por perfil de atuação";
    }

    @Override
    protected String slug() {
        return "equipes-por-perfil-de-atuacao";
    }

    @Override
    protected String description() {
        return "Gestores responsáveis e suas equipes, por perfil de atuação";
    }

    @Override
    public boolean requiresPeriod() {
        return false;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ManagerTeamReportRow> load(ReportFilterDto filter) {
        List<Department> departments = departmentRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED);
        Map<UUID, Department> departmentsById = departments.stream()
                .collect(Collectors.toMap(Department::getId, Function.identity(), (left, right) -> left));
        List<TeamMember> members = directory.activeTeamMembers(directory.cachedDepartmentLoader(departments));
        Map<UUID, List<ActingProfile>> profiles =
                directory.activeProfilesByCollaborator(BranchContextHolder.getOptional().orElse(null));
        ReportPeople.Directory directoryOfPeople = people.load();

        // Gestores: quem esta nos responsaveis de algum departamento e quem chefia alguem (via departamento pai).
        Set<UUID> managerIds = new LinkedHashSet<>();
        for (Department department : departments) {
            if (department.getResponsibleCollaboratorIds() != null) {
                managerIds.addAll(department.getResponsibleCollaboratorIds());
            }
        }
        members.forEach(member -> managerIds.addAll(member.managerIds()));
        managerIds.remove(null);

        Set<UUID> everyone = new LinkedHashSet<>(managerIds);
        members.forEach(member -> everyone.add(member.collaboratorId()));
        Map<UUID, String> fallbackNames = new HashMap<>(directory.collaboratorNames(everyone));
        Function<UUID, String> nameOf = id -> {
            String name = directoryOfPeople.name(id);
            return name != null ? name : fallbackNames.get(id);
        };

        Map<UUID, List<Member>> teams = new HashMap<>();
        List<Member> unmanaged = new ArrayList<>();
        for (TeamMember member : members) {
            Member row = member(member, departmentsById, directoryOfPeople, nameOf);
            if (row == null) {
                continue;
            }
            if (member.managerIds().isEmpty()) {
                unmanaged.add(row);
            } else {
                member.managerIds().forEach(id -> teams.computeIfAbsent(id, key -> new ArrayList<>()).add(row));
            }
        }

        List<ManagerTeamReportRow> rows = new ArrayList<>();
        for (UUID managerId : managerIds) {
            String name = nameOf.apply(managerId);
            if (name == null) {
                continue; // colaborador excluido que ficou na lista do departamento
            }
            Person person = directoryOfPeople.get(managerId);
            List<String> managed = departments.stream()
                    .filter(department -> department.getResponsibleCollaboratorIds() != null
                            && department.getResponsibleCollaboratorIds().contains(managerId))
                    .map(Department::getName)
                    .sorted(String.CASE_INSENSITIVE_ORDER)
                    .toList();
            List<Profile> profileRows = profiles.getOrDefault(managerId, List.of()).stream()
                    .map(profile -> new Profile(profile.getName(), profile.getDataScope()))
                    .sorted(Comparator.comparing(Profile::name, String.CASE_INSENSITIVE_ORDER))
                    .toList();
            rows.add(new ManagerTeamReportRow(
                    name, person == null ? null : person.code(), managed, profileRows, sorted(teams.get(managerId))));
        }
        rows.sort(Comparator.comparing(ManagerTeamReportRow::managerName, String.CASE_INSENSITIVE_ORDER));
        if (!unmanaged.isEmpty()) {
            rows.add(new ManagerTeamReportRow(null, null, List.of(), List.of(), sorted(unmanaged)));
        }
        return rows;
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<ManagerTeamReportRow> rows) {
        List<ManagerTeamReportRow> managers = rows.stream().filter(row -> !row.unmanaged()).toList();
        List<Member> unmanaged = rows.stream()
                .filter(ManagerTeamReportRow::unmanaged)
                .flatMap(row -> row.members().stream())
                .toList();
        long managedPeople = managers.stream()
                .flatMap(row -> row.members().stream())
                .map(member -> member.name() + "\u0000" + member.code())
                .distinct()
                .count();

        // Perfil -> gestores com esse perfil (quem tem mais de um aparece em cada).
        Map<String, List<ManagerTeamReportRow>> byProfile = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        Map<String, DataScopeEnum> scopeByProfile = new HashMap<>();
        List<ManagerTeamReportRow> withoutProfile = new ArrayList<>();
        for (ManagerTeamReportRow manager : managers) {
            if (manager.profiles().isEmpty()) {
                withoutProfile.add(manager);
                continue;
            }
            for (Profile profile : manager.profiles()) {
                byProfile.computeIfAbsent(profile.name(), key -> new ArrayList<>()).add(manager);
                scopeByProfile.putIfAbsent(profile.name(), profile.dataScope());
            }
        }

        ReportDocument document = start(filter)
                .subtitle("Posição em " + ReportFormat.date(LocalDate.now(ReportFormat.ZONE)) + " · " + description())
                .landscape()
                .kpis(
                        new Kpi("Gestores responsáveis", String.valueOf(managers.size()), ReportTone.PRIMARY),
                        Kpi.of("Perfis de atuação", String.valueOf(byProfile.size())),
                        Kpi.of("Colaboradores com gestor", String.valueOf(managedPeople)),
                        new Kpi("Sem gestor", String.valueOf(unmanaged.size()),
                                ReportTone.forCount(unmanaged.size(), ReportTone.WARNING)))
                .note("O gestor vem de Gestores responsáveis no cadastro do departamento; quando o departamento não "
                        + "tem outro gestor, vale o do departamento acima. Quem tem mais de um perfil de atuação "
                        + "aparece em cada perfil.");

        if (managers.isEmpty()) {
            document.note("Nenhum departamento tem gestor responsável. Informe os gestores em DP › Organização › "
                    + "Departamentos; só aparecem usuários ativos com perfil de atuação ativo.");
        }
        byProfile.forEach((profileName, profileManagers) -> {
            long teamSize = profileManagers.stream().mapToLong(manager -> manager.members().size()).sum();
            document.section(
                    profileName,
                    "Abrangência: " + scopeLabel(scopeByProfile.get(profileName)) + " · "
                            + plural(profileManagers.size(), "gestor", "gestores") + " · "
                            + plural(teamSize, "pessoa na equipe", "pessoas nas equipes"));
            document.table(teamColumns(), teamRows(profileManagers), "Nenhum gestor com este perfil.");
        });
        if (!withoutProfile.isEmpty()) {
            document.section(
                    "Gestores sem perfil de atuação ativo",
                    "Continuam no departamento, mas não seriam aceitos como gestor hoje. Vincule um perfil ativo "
                            + "em CFG › Usuários ou troque o gestor do departamento.");
            document.table(teamColumns(), teamRows(withoutProfile), "Nenhum gestor sem perfil.");
        }
        document.section(
                "Colaboradores sem gestor responsável",
                "O departamento da admissão (e os acima dele) não tem gestor, ou a admissão está sem departamento.");
        document.table(
                List.of(
                        Column.left("Colaborador", 2f),
                        Column.left("Departamento", 1.6f),
                        Column.left("Cargo", 1.6f)),
                unmanaged.stream()
                        .map(member -> Row.of(
                                person(member.name(), member.code()),
                                departmentCell(member.department()),
                                Cell.of(ReportFormat.orDash(member.jobPosition()))))
                        .toList(),
                "Todos os colaboradores ativos têm gestor responsável.");
        return document;
    }

    private static List<Column> teamColumns() {
        return List.of(
                Column.left("Gestor", 1.6f),
                Column.left("Departamentos geridos", 1.6f),
                Column.left("Colaborador", 1.8f),
                Column.left("Departamento", 1.4f),
                Column.left("Cargo", 1.4f));
    }

    private static List<Row> teamRows(List<ManagerTeamReportRow> managers) {
        List<Row> rows = new ArrayList<>();
        for (ManagerTeamReportRow manager : managers) {
            Cell managerCell = person(manager.managerName(), manager.managerCode());
            Cell managerStrong = Cell.strong(managerCell.text(), ReportTone.DEFAULT).withSuffix(managerCell.suffix());
            Cell departmentsCell = manager.managedDepartments().isEmpty()
                    ? Cell.muted("Herdado do departamento abaixo")
                    : Cell.of(String.join(", ", manager.managedDepartments()));
            if (manager.members().isEmpty()) {
                rows.add(Row.of(managerStrong, departmentsCell, Cell.muted(NO_TEAM), Cell.of(""), Cell.of("")));
                continue;
            }
            boolean first = true;
            for (Member member : manager.members()) {
                rows.add(Row.of(
                        first ? managerStrong : Cell.of(""),
                        first ? departmentsCell : Cell.of(""),
                        person(member.name(), member.code()),
                        departmentCell(member.department()),
                        Cell.of(ReportFormat.orDash(member.jobPosition()))));
                first = false;
            }
        }
        return rows;
    }

    private static Member member(
            TeamMember member,
            Map<UUID, Department> departments,
            ReportPeople.Directory directoryOfPeople,
            Function<UUID, String> nameOf) {
        String name = nameOf.apply(member.collaboratorId());
        if (name == null) {
            return null;
        }
        Person person = directoryOfPeople.get(member.collaboratorId());
        Department department = member.departmentId() == null ? null : departments.get(member.departmentId());
        return new Member(
                name,
                person == null ? null : person.code(),
                department == null ? null : department.getName(),
                person == null ? null : person.jobPosition());
    }

    private static List<Member> sorted(List<Member> members) {
        if (members == null) {
            return List.of();
        }
        return members.stream().sorted(Comparator.comparing(Member::name, String.CASE_INSENSITIVE_ORDER)).toList();
    }

    private static Cell departmentCell(String department) {
        return department == null ? Cell.muted("Sem departamento") : Cell.of(department);
    }

    private static String plural(long count, String singular, String pluralForm) {
        return count + " " + (count == 1 ? singular : pluralForm);
    }

    /** Mesmos rotulos da tela de perfis de atuacao. */
    static String scopeLabel(DataScopeEnum scope) {
        if (scope == null) {
            return "—";
        }
        return switch (scope) {
            case ALL -> "Toda a filial";
            case DEPARTMENT -> "Departamento";
            case TEAM -> "Minha equipe direta";
            case ASSIGNED -> "Vagas atribuídas a mim";
            case SELF -> "Somente o próprio";
        };
    }
}
