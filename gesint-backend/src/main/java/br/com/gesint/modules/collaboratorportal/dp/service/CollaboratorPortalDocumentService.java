package br.com.gesint.modules.collaboratorportal.dp.service;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.collaboratorportal.dp.dto.CollaboratorPortalDocumentKindEnum;
import br.com.gesint.modules.collaboratorportal.dp.dto.CollaboratorPortalDocumentResponseDto;
import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.collaboratorportal.service.CollaboratorPortalEmploymentService;
import br.com.gesint.modules.ctb.payroll.entity.PayrollRun;
import br.com.gesint.modules.ctb.payroll.entity.PayrollStatusEnum;
import br.com.gesint.modules.ctb.payroll.payslip.entity.Payslip;
import br.com.gesint.modules.ctb.payroll.payslip.pdf.IPayslipPdfService;
import br.com.gesint.modules.ctb.payroll.payslip.repository.PayslipRepository;
import br.com.gesint.modules.ctb.payroll.repository.PayrollRunRepository;
import br.com.gesint.modules.storage.dto.StorageObjectLinkResponseDto;
import br.com.gesint.modules.storage.service.IStorageService;

/**
 * Documentos do Portal do Colaborador (plano, §4.1 item 2): holerite e arquivo da admissao exigem permissao
 * no ERP, entao o portal confere que o documento e do colaborador do token e chama os mesmos services, nas
 * versoes {@code *Internal}. So entra o que ja e definitivo (D18): holerite de folha fechada e arquivo de
 * admissao concluida.
 */
@Service
public class CollaboratorPortalDocumentService {

    static final String ADMISSION_ENTITY_TYPE = "admission_process";
    static final String CONTRACT_ROLE = "CONTRACT";
    static final String DOCUMENT_ROLE = "DOCUMENT";

    private final PayslipRepository payslipRepository;
    private final PayrollRunRepository payrollRunRepository;
    private final IPayslipPdfService payslipPdfService;
    private final IStorageService storageService;
    private final CollaboratorPortalEmploymentService employmentService;

    public CollaboratorPortalDocumentService(
            PayslipRepository payslipRepository,
            PayrollRunRepository payrollRunRepository,
            IPayslipPdfService payslipPdfService,
            IStorageService storageService,
            CollaboratorPortalEmploymentService employmentService) {
        this.payslipRepository = payslipRepository;
        this.payrollRunRepository = payrollRunRepository;
        this.payslipPdfService = payslipPdfService;
        this.storageService = storageService;
        this.employmentService = employmentService;
    }

    /** Arquivo pronto para o download, com nome e tipo. */
    public record DocumentFile(String filename, String contentType, InputStream content) {}

    @Transactional(readOnly = true)
    public List<CollaboratorPortalDocumentResponseDto> list(UUID collaboratorId) {
        List<CollaboratorPortalDocumentResponseDto> documents = new ArrayList<>(payslips(collaboratorId));
        documents.addAll(admissionFiles(collaboratorId).stream().map(CollaboratorPortalDocumentService::toDocument).toList());
        return documents;
    }

    @Transactional(readOnly = true)
    public DocumentFile payslipPdf(UUID collaboratorId, UUID payslipId) {
        Payslip payslip = closedPayslips(collaboratorId).stream()
                .filter(item -> item.getId().equals(payslipId))
                .findFirst()
                .orElseThrow(CollaboratorPortalException::documentNotFound);
        byte[] pdf = payslipPdfService.generatePdfInternal(payslip.getId());
        return new DocumentFile(
                payslipPdfService.buildFilename(payslip.getId(), payslip.getCode()),
                "application/pdf",
                new ByteArrayInputStream(pdf));
    }

    @Transactional(readOnly = true)
    public DocumentFile admissionFile(UUID collaboratorId, UUID linkId) {
        StorageObjectLinkResponseDto link = admissionFiles(collaboratorId).stream()
                .filter(item -> item.getId().equals(linkId))
                .findFirst()
                .orElseThrow(CollaboratorPortalException::documentNotFound);
        String contentType = link.getStorageObject().getContentType() != null
                ? link.getStorageObject().getContentType()
                : "application/octet-stream";
        return new DocumentFile(filename(link), contentType, storageService.downloadInternal(link.getStorageObjectId()));
    }

    private List<Payslip> closedPayslips(UUID collaboratorId) {
        return payslipRepository.findByCollaboratorInRunStatus(collaboratorId, PayrollStatusEnum.CLOSED, StatusEnum.DELETED);
    }

    private List<CollaboratorPortalDocumentResponseDto> payslips(UUID collaboratorId) {
        List<Payslip> payslips = closedPayslips(collaboratorId);
        Map<UUID, PayrollRun> runs = payrollRunRepository
                .findAllById(payslips.stream().map(Payslip::getPayrollRunId).distinct().toList())
                .stream()
                .collect(Collectors.toMap(PayrollRun::getId, Function.identity()));
        return payslips.stream()
                .map(payslip -> {
                    PayrollRun run = runs.get(payslip.getPayrollRunId());
                    return CollaboratorPortalDocumentResponseDto.builder()
                            .id(payslip.getId())
                            .kind(CollaboratorPortalDocumentKindEnum.PAYSLIP)
                            .title("Holerite")
                            .referenceDate(run != null ? run.getReferenceDate() : null)
                            .netAmount(payslip.getNetAmount())
                            .contentType("application/pdf")
                            .availableAt(run != null && run.getClosedAt() != null ? run.getClosedAt() : payslip.getGeneratedAt())
                            .build();
                })
                .toList();
    }

    /** Contrato e documentos das admissoes concluidas do colaborador. */
    private List<StorageObjectLinkResponseDto> admissionFiles(UUID collaboratorId) {
        return employmentService.completedAdmissions(collaboratorId).stream()
                .flatMap(admission -> storageService.listByEntityInternal(ADMISSION_ENTITY_TYPE, admission.getId()).stream())
                .filter(link -> CONTRACT_ROLE.equalsIgnoreCase(link.getLinkRole()) || DOCUMENT_ROLE.equalsIgnoreCase(link.getLinkRole()))
                .filter(link -> link.getStorageObject() != null)
                .sorted(Comparator.comparing(StorageObjectLinkResponseDto::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    private static CollaboratorPortalDocumentResponseDto toDocument(StorageObjectLinkResponseDto link) {
        boolean contract = CONTRACT_ROLE.equalsIgnoreCase(link.getLinkRole());
        String title = StringUtils.hasText(link.getDisplayName())
                ? link.getDisplayName()
                : contract ? "Contrato de trabalho" : "Documento da admissão";
        return CollaboratorPortalDocumentResponseDto.builder()
                .id(link.getId())
                .kind(contract ? CollaboratorPortalDocumentKindEnum.CONTRACT : CollaboratorPortalDocumentKindEnum.ADMISSION_DOCUMENT)
                .title(title)
                .contentType(link.getStorageObject().getContentType())
                .availableAt(link.getCreatedAt())
                .build();
    }

    private static String filename(StorageObjectLinkResponseDto link) {
        String key = link.getStorageObject().getObjectKey();
        return key != null ? Path.of(key).getFileName().toString() : link.getStorageObjectId().toString();
    }
}
