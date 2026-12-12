package br.com.gesint.modules.dp.report.model;

import java.util.List;

import br.com.gesint.modules.cfg.access.actingprofile.entity.DataScopeEnum;

/**
 * Equipe de um gestor responsavel no relatorio de equipes por perfil de atuacao.
 *
 * @param managerName nome do gestor; nulo na linha que junta os colaboradores sem gestor
 * @param managedDepartments departamentos em que ele e gestor responsavel
 * @param profiles perfis de atuacao ativos dele (vazio = gestor sem perfil ativo)
 * @param members equipe: colaboradores ativos cujo gestor, pelo departamento, e ele
 */
public record ManagerTeamReportRow(
        String managerName,
        Integer managerCode,
        List<String> managedDepartments,
        List<Profile> profiles,
        List<Member> members) {

    public boolean unmanaged() {
        return managerName == null;
    }

    public record Profile(String name, DataScopeEnum dataScope) {}

    public record Member(String name, Integer code, String department, String jobPosition) {}
}
