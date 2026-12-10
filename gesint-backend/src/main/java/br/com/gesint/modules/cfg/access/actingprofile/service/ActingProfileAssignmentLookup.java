package br.com.gesint.modules.cfg.access.actingprofile.service;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Component;

import br.com.gesint.core.branch.BranchUnscoped;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.cfg.access.actingprofile.entity.ActingProfile;
import br.com.gesint.modules.cfg.access.actingprofile.repository.ActingProfileRepository;

/**
 * Leitura de perfis de atuacao sem o filtro da filial ativa, so para as atribuicoes do usuario.
 *
 * O cadastro do usuario mostra e regrava as atribuicoes de todas as filiais de uma vez; com o
 * filtro ligado, um perfil de outra filial sumiria da tela e seria descartado ao salvar. Quem
 * chama continua responsavel por conferir a filial do perfil contra a da atribuicao.
 */
@Component
public class ActingProfileAssignmentLookup {

    private final ActingProfileRepository repository;

    public ActingProfileAssignmentLookup(ActingProfileRepository repository) {
        this.repository = repository;
    }

    @BranchUnscoped
    public List<ActingProfile> findAllByIds(Collection<UUID> ids) {
        return repository.findAllById(ids);
    }

    @BranchUnscoped
    public Optional<ActingProfile> findActive(UUID id) {
        return repository.findByIdAndStatusNot(id, StatusEnum.DELETED)
                .filter(profile -> profile.getStatus() == StatusEnum.ACTIVE);
    }
}
