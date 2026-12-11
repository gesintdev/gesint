package br.com.gesint.modules.cfg.access.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;

class PermissionModuleCatalogTest {

    /**
     * Exames ocupacionais vivem no rail DP (clinicas/medicos em Organizacao; matriz no Cargo;
     * aba Exames na Admissao). Sem o modulo em DP, o cadastro de perfis nao concede as authorities.
     */
    @Test
    void dpDeveExporOModuloDeExamesOcupacionais() {
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.DP)).contains("occupationalexam");
    }

    @Test
    void moduloDeExamesResolveParaDp() {
        assertThat(PermissionModuleCatalog.systemForModule("occupationalexam")).isEqualTo(SystemScopeEnum.DP);
    }

    @Test
    void rhNaoExpoeMaisOModuloDeExamesOcupacionais() {
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.RH)).doesNotContain("occupationalexam");
    }

    /**
     * Trilha de auditoria e concedida no perfil CFG, mas o administrador do sistema (ADM:CFG)
     * nao a herda: so GLOBAL_ADMIN e perfis com audit:read (Auditor) enxergam.
     */
    @Test
    void trilhaDeAuditoriaFicaEmCfgSemCoberturaDoAdministradorDoSistema() {
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.CFG)).contains("audit");
        assertThat(PermissionModuleCatalog.systemAdminModulesFor(SystemScopeEnum.CFG))
                .doesNotContain("audit")
                .contains("role");
    }

    /** Importacao Excel e um menu proprio do CFG: nao herda o acesso de admission/department/jobposition. */
    @Test
    void dataImportHasOwnCfgModule() {
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.CFG)).contains("dataimport");
        assertThat(PermissionModuleCatalog.systemForModule("dataimport")).isEqualTo(SystemScopeEnum.CFG);
    }

    /** Cada menu da Gestao de Ponto tem modulo proprio: marcar um no perfil nao marca os outros. */
    @Test
    void timeTrackingMenusHaveOwnModules() {
        for (String module : new String[] {"attendancerequest", "absencecalendar", "attendancestatus", "attendancesettings"}) {
            assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.PONTO)).contains(module);
            assertThat(PermissionModuleCatalog.systemForModule(module)).isEqualTo(SystemScopeEnum.PONTO);
        }
    }

    /** PDI settings, clinics, physicians and reports are separate menus, each with its own module. */
    @Test
    void sharedMenuModulesWereSplit() {
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.CFG))
                .contains("competency", "proficiencylevel", "developmenttrack", "developmentactiontemplate",
                        "evidencetype", "developmentplanorigin")
                .doesNotContain("developmentplanconfig");
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.DP))
                .contains("medicalclinic", "occupationalphysician", "dpreport");
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.RH)).contains("rhreport");
        assertThat(PermissionModuleCatalog.systemForModule("medicalclinic")).isEqualTo(SystemScopeEnum.DP);
        assertThat(PermissionModuleCatalog.systemForModule("competency")).isEqualTo(SystemScopeEnum.CFG);
    }

    /** Todo modulo exposto por um sistema precisa ser alcancavel por allModules(). */
    @Test
    void todosOsModulosDeCadaSistemaEstaoEmAllModules() {
        for (SystemScopeEnum system : SystemScopeEnum.values()) {
            assertThat(PermissionModuleCatalog.allModules())
                    .as("modulos de %s", system)
                    .containsAll(PermissionModuleCatalog.modulesFor(system));
        }
    }

    /** Ponto saiu de DP e de CFG: vive so no sistema Gestao de Ponto. */
    @Test
    void pontoViveSoNaGestaoDePonto() {
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.PONTO))
                .contains("attendance", "hourbank", "timesheet", "gpreport");
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.DP)).doesNotContain("attendance");
        assertThat(PermissionModuleCatalog.modulesFor(SystemScopeEnum.CFG)).doesNotContain("attendance");
        assertThat(PermissionModuleCatalog.systemForModule("attendance")).isEqualTo(SystemScopeEnum.PONTO);
        assertThat(PermissionModuleCatalog.systemForModule("hourbank")).isEqualTo(SystemScopeEnum.PONTO);
        assertThat(PermissionModuleCatalog.systemForModule("timesheet")).isEqualTo(SystemScopeEnum.PONTO);
        assertThat(PermissionModuleCatalog.systemForModule("gpreport")).isEqualTo(SystemScopeEnum.PONTO);
    }
}
