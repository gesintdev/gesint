package br.com.gesint.modules.rh.person.collaborators.admission.service;

import java.util.UUID;

import org.springframework.stereotype.Component;

import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.storage.service.StorageObjectReferences;

/** Foto da admissao ainda em uso: a foto trocada so vai para a lixeira quando nenhum registro aponta para ela. */
@Component
public class AdmissionPhotoReferences implements StorageObjectReferences {

    private final AdmissionProcessRepository repository;

    public AdmissionPhotoReferences(AdmissionProcessRepository repository) {
        this.repository = repository;
    }

    @Override
    public boolean isReferenced(UUID objectId) {
        return repository.existsAnyByPhotoObjectId(objectId);
    }
}
