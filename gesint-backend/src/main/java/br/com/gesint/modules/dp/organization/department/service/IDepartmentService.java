package br.com.gesint.modules.dp.organization.department.service;

import java.util.List;
import java.util.UUID;

import br.com.gesint.core.base.dto.PageableResponseDto;
import br.com.gesint.core.base.service.IBaseService;
import br.com.gesint.modules.dp.organization.department.dto.DepartmentManagerCandidateDto;
import br.com.gesint.modules.dp.organization.department.dto.DepartmentRequestDto;
import br.com.gesint.modules.dp.organization.department.dto.DepartmentResponseDto;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorPickerDiagnosis;

public interface IDepartmentService extends IBaseService<DepartmentRequestDto, DepartmentResponseDto> {

    PageableResponseDto<DepartmentResponseDto> search(int page, int size, String name, String costCenter);

    /** Usuarios ativos com perfil de atuacao ativo valido na filial do departamento (nula = todas). */
    List<DepartmentManagerCandidateDto> findManagerCandidates(UUID companyId);

    /** Por que a pessoa aparece ou nao na lista de gestores do departamento. */
    CollaboratorPickerDiagnosis explainManagerCandidate(String nameQuery);

    /** Gestor responsavel do colaborador, pelo departamento da admissao. */
    CollaboratorPickerDiagnosis describeManagerOf(String nameQuery);

    /** Departamentos e equipe de um gestor. */
    CollaboratorPickerDiagnosis describeTeamOf(String nameQuery);
}
