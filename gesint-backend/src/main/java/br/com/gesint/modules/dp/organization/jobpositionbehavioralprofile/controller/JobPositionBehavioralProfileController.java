package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.core.base.controller.BaseController;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileRequestDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.dto.JobPositionBehavioralProfileResponseDto;
import br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.service.IJobPositionBehavioralProfileService;

@RestController
@RequestMapping("/api/v1/job-position-behavioral-profiles")
public class JobPositionBehavioralProfileController
        extends BaseController<JobPositionBehavioralProfileRequestDto, JobPositionBehavioralProfileResponseDto> {

    private final IJobPositionBehavioralProfileService behavioralProfileService;

    public JobPositionBehavioralProfileController(IJobPositionBehavioralProfileService service) {
        super(service);
        this.behavioralProfileService = service;
    }

    /** Cargo sem perfil cadastrado: 204 (mesmo padrao da tabela salarial vigente). */
    @GetMapping("/by-job-position/{jobPositionId}")
    public ResponseEntity<JobPositionBehavioralProfileResponseDto> byJobPosition(@PathVariable UUID jobPositionId) {
        return behavioralProfileService
                .findByJobPositionId(jobPositionId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
