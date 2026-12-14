package br.com.gesint.modules.collaboratorportal.gp.controller;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.collaboratorportal.gp.dto.CollaboratorPortalJourneyResponseDto;
import br.com.gesint.modules.collaboratorportal.gp.service.CollaboratorPortalAttendanceService;
import br.com.gesint.modules.gp.hourbank.dto.HourBankResponseDto;
import br.com.gesint.modules.gp.timesheet.dto.TimesheetResponseDto;

/**
 * Ponto do proprio colaborador. Registrar o ponto, ver as marcacoes e pedir ajuste usam as rotas do Client ja
 * liberadas ao portal ({@link CollaboratorPortalSecurity#SHARED_PATHS}).
 */
@RestController
@RequestMapping(CollaboratorPortalSecurity.API_PREFIX + "/attendance")
public class CollaboratorPortalAttendanceController {

    private final CollaboratorPortalAttendanceService attendanceService;

    public CollaboratorPortalAttendanceController(CollaboratorPortalAttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @GetMapping("/timesheet")
    public ResponseEntity<TimesheetResponseDto.Detail> timesheet(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(attendanceService.timesheet(collaboratorId(), from, to));
    }

    @GetMapping("/hour-bank")
    public ResponseEntity<HourBankResponseDto.Statement> hourBank(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(attendanceService.hourBank(collaboratorId(), from, to));
    }

    @GetMapping("/journey")
    public ResponseEntity<CollaboratorPortalJourneyResponseDto> journey() {
        return ResponseEntity.ok(attendanceService.journey(collaboratorId()));
    }

    private static UUID collaboratorId() {
        return CollaboratorPortalSecurity.requirePrincipal().collaboratorId();
    }
}
