package br.com.gesint.modules.rh.person.collaborators.people.service;

import java.util.UUID;

import org.springframework.stereotype.Component;

import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.storage.service.StorageObjectReferences;

/** Foto do colaborador ainda em uso: a foto trocada so vai para a lixeira quando nenhum registro aponta para ela. */
@Component
public class CollaboratorPhotoReferences implements StorageObjectReferences {

    private final CollaboratorRepository repository;

    public CollaboratorPhotoReferences(CollaboratorRepository repository) {
        this.repository = repository;
    }

    @Override
    public boolean isReferenced(UUID objectId) {
        return repository.existsAnyByPhotoObjectId(objectId);
    }
}
