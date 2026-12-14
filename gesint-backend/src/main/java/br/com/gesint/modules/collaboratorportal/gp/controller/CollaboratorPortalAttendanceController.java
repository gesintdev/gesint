package br.com.gesint.modules.collaboratorportal.gp.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import br.com.gesint.modules.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.collaboratorportal.gp.dto.CollaboratorPortalJourneyResponseDto;
import br.com.gesint.modules.collaboratorportal.gp.service.CollaboratorPortalAttendanceService;
import br.com.gesint.modules.collaboratorportal.gp.service.CollaboratorPortalClockService;
import br.com.gesint.modules.gp.attendance.dto.AttendanceRecordResponseDto;
import br.com.gesint.modules.gp.hourbank.dto.HourBankResponseDto;
import br.com.gesint.modules.gp.timesheet.dto.TimesheetResponseDto;

/**
 * Ponto do proprio colaborador. Registrar com selfie e por aqui (o upload do Client exige permissao); ver as
 * marcacoes e pedir ajuste usam as rotas do Client ja liberadas ao portal ({@link CollaboratorPortalSecurity#SHARED_PATHS}).
 */
@RestController
@RequestMapping(CollaboratorPortalSecurity.API_PREFIX + "/attendance")
public class CollaboratorPortalAttendanceController {

    private final CollaboratorPortalAttendanceService attendanceService;
    private final CollaboratorPortalClockService clockService;

    public CollaboratorPortalAttendanceController(
            CollaboratorPortalAttendanceService attendanceService, CollaboratorPortalClockService clockService) {
        this.attendanceService = attendanceService;
        this.clockService = clockService;
    }

    @PostMapping(value = "/clock", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AttendanceRecordResponseDto> clock(
            @RequestPart(name = "photo", required = false) MultipartFile photo,
            @RequestParam(required = false) BigDecimal latitude,
            @RequestParam(required = false) BigDecimal longitude,
            @RequestParam(required = false) BigDecimal accuracy) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clockService.clock(collaboratorId(), photo, latitude, longitude, accuracy));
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
