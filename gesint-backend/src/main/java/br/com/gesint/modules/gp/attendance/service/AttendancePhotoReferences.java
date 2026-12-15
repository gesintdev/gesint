package br.com.gesint.modules.gp.attendance.service;

import java.util.UUID;

import org.springframework.stereotype.Component;

import br.com.gesint.modules.gp.attendance.repository.AttendanceRecordRepository;
import br.com.gesint.modules.storage.service.StorageObjectReferences;

/** Selfie de ponto: o arquivo de uma marcacao nunca vai para a lixeira por troca de foto em outro cadastro. */
@Component
public class AttendancePhotoReferences implements StorageObjectReferences {

    private final AttendanceRecordRepository repository;

    public AttendancePhotoReferences(AttendanceRecordRepository repository) {
        this.repository = repository;
    }

    @Override
    public boolean isReferenced(UUID objectId) {
        return repository.existsAnyByPhotoObjectId(objectId);
    }
}
