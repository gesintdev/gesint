package br.com.gesint.modules.collaboratorportal.dp.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.core.io.InputStreamResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.gesint.modules.collaboratorportal.auth.CollaboratorPortalSecurity;
import br.com.gesint.modules.collaboratorportal.dp.dto.CollaboratorPortalDocumentResponseDto;
import br.com.gesint.modules.collaboratorportal.dp.service.CollaboratorPortalDocumentService;

@RestController
@RequestMapping(CollaboratorPortalSecurity.API_PREFIX + "/documents")
public class CollaboratorPortalDocumentController {

    private final CollaboratorPortalDocumentService documentService;

    public CollaboratorPortalDocumentController(CollaboratorPortalDocumentService documentService) {
        this.documentService = documentService;
    }

    @GetMapping
    public ResponseEntity<List<CollaboratorPortalDocumentResponseDto>> list() {
        return ResponseEntity.ok(documentService.list(collaboratorId()));
    }

    @GetMapping("/payslips/{payslipId}/pdf")
    public ResponseEntity<InputStreamResource> payslipPdf(@PathVariable UUID payslipId) {
        return file(documentService.payslipPdf(collaboratorId(), payslipId));
    }

    @GetMapping("/files/{linkId}")
    public ResponseEntity<InputStreamResource> admissionFile(@PathVariable UUID linkId) {
        return file(documentService.admissionFile(collaboratorId(), linkId));
    }

    private static ResponseEntity<InputStreamResource> file(CollaboratorPortalDocumentService.DocumentFile file) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(file.filename()).build().toString())
                .contentType(MediaType.parseMediaType(file.contentType()))
                .body(new InputStreamResource(file.content()));
    }

    private static UUID collaboratorId() {
        return CollaboratorPortalSecurity.requirePrincipal().collaboratorId();
    }
}
