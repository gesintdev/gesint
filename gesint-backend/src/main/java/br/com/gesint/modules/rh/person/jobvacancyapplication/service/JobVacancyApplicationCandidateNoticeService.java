package br.com.gesint.modules.rh.person.jobvacancyapplication.service;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.mail.CandidateEmail;
import br.com.gesint.core.mail.EmailMessage;
import br.com.gesint.core.mail.EmailSendResult;
import br.com.gesint.core.mail.EmailService;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.rh.person.admissionprocess.kanbancolumn.entity.AdmissionProcessKanbanColumn;
import br.com.gesint.modules.rh.person.admissionprocess.kanbancolumn.repository.AdmissionProcessKanbanColumnRepository;
import br.com.gesint.modules.rh.person.candidate.entity.Candidate;
import br.com.gesint.modules.rh.person.candidate.repository.CandidateRepository;
import br.com.gesint.modules.rh.person.jobvacancy.entity.JobVacancy;
import br.com.gesint.modules.rh.person.jobvacancy.repository.JobVacancyRepository;
import br.com.gesint.modules.rh.person.jobvacancyapplication.entity.JobVacancyApplication;
import br.com.gesint.modules.rh.person.jobvacancyapplication.entity.JobVacancyApplicationStatusEnum;
import br.com.gesint.modules.rh.person.jobvacancyapplication.repository.JobVacancyApplicationRepository;

/**
 * Avisos por e-mail ao candidato sobre a propria candidatura:
 *
 * <ul>
 *   <li>Etapa: o card entrou numa coluna do Kanban marcada para avisar ({@code notify_candidate}). O e-mail leva o
 *       nome da coluna e o link do portal; nunca notas, comentarios, nota de IA ou motivo interno.</li>
 *   <li>Vaga encerrada: a vaga foi desativada ou excluida com o candidato ainda em andamento. Vai uma vez so.</li>
 * </ul>
 *
 * Vaga confidencial nao leva o nome da empresa nem o endereco dela: o link vai para "Minhas candidaturas" do site.
 */
@Service
public class JobVacancyApplicationCandidateNoticeService {

    private static final Logger log = LoggerFactory.getLogger(JobVacancyApplicationCandidateNoticeService.class);
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Set<JobVacancyApplicationStatusEnum> IN_PROGRESS = EnumSet.of(
            JobVacancyApplicationStatusEnum.APPLIED,
            JobVacancyApplicationStatusEnum.SCREENING,
            JobVacancyApplicationStatusEnum.INTERVIEW);

    private final JobVacancyApplicationRepository applicationRepository;
    private final CandidateRepository candidateRepository;
    private final JobVacancyRepository vacancyRepository;
    private final AdmissionProcessKanbanColumnRepository columnRepository;
    private final EmailService emailService;
    private final ClientPublicUrl clientPublicUrl;
    private final TransactionTemplate transactionTemplate;

    public JobVacancyApplicationCandidateNoticeService(
            JobVacancyApplicationRepository applicationRepository,
            CandidateRepository candidateRepository,
            JobVacancyRepository vacancyRepository,
            AdmissionProcessKanbanColumnRepository columnRepository,
            EmailService emailService,
            ClientPublicUrl clientPublicUrl,
            TransactionTemplate transactionTemplate) {
        this.applicationRepository = applicationRepository;
        this.candidateRepository = candidateRepository;
        this.vacancyRepository = vacancyRepository;
        this.columnRepository = columnRepository;
        this.emailService = emailService;
        this.clientPublicUrl = clientPublicUrl;
        this.transactionTemplate = transactionTemplate;
    }

    /** O card entrou numa coluna marcada para avisar o candidato. */
    @Async("mailExecutor")
    public void sendStageNoticeAsync(UUID applicationId, String columnKey) {
        EmailMessage message = transactionTemplate.execute(status -> buildStageNotice(applicationId, columnKey));
        if (message == null) {
            return;
        }
        EmailSendResult result = emailService.send(message);
        if (!result.isSent()) {
            log.warn("Aviso de etapa nao enviado para a candidatura {}: {}", applicationId, result.detail());
            return;
        }
        transactionTemplate.executeWithoutResult(status -> applicationRepository
                .findByIdAndStatusNot(applicationId, StatusEnum.DELETED)
                .ifPresent(application -> {
                    application.setCandidateNotifiedColumnKey(columnKey);
                    applicationRepository.save(application);
                }));
    }

    /** A vaga foi encerrada: avisa quem ainda estava em andamento. */
    @Async("mailExecutor")
    public void sendVacancyClosedAsync(UUID vacancyId) {
        List<UUID> pending = transactionTemplate.execute(status -> applicationRepository
                .findByJobVacancyIdAndStatusNotOrderByAppliedAtDesc(vacancyId, StatusEnum.DELETED)
                .stream()
                .filter(JobVacancyApplicationCandidateNoticeService::stillInProgress)
                .filter(application -> application.getVacancyClosedNotifiedAt() == null)
                .map(JobVacancyApplication::getId)
                .toList());
        for (UUID applicationId : pending == null ? List.<UUID>of() : pending) {
            try {
                sendVacancyClosed(applicationId);
            } catch (RuntimeException ex) {
                // Um candidato com problema nao impede o aviso aos demais.
                log.warn("Aviso de vaga encerrada falhou para a candidatura {}: {}", applicationId, ex.getMessage());
            }
        }
    }

    private void sendVacancyClosed(UUID applicationId) {
        EmailMessage message = transactionTemplate.execute(status -> buildVacancyClosed(applicationId));
        if (message == null) {
            return;
        }
        EmailSendResult result = emailService.send(message);
        if (!result.isSent()) {
            log.warn("Aviso de vaga encerrada nao enviado para a candidatura {}: {}", applicationId, result.detail());
            return;
        }
        transactionTemplate.executeWithoutResult(status -> applicationRepository
                .findByIdAndStatusNot(applicationId, StatusEnum.DELETED)
                .ifPresent(application -> {
                    application.setVacancyClosedNotifiedAt(OffsetDateTime.now());
                    applicationRepository.save(application);
                }));
    }

    private EmailMessage buildStageNotice(UUID applicationId, String columnKey) {
        JobVacancyApplication application =
                applicationRepository.findByIdAndStatusNot(applicationId, StatusEnum.DELETED).orElse(null);
        if (application == null
                || application.isRejected()
                || columnKey == null
                || !columnKey.equals(application.getKanbanColumnKey())
                || columnKey.equals(application.getCandidateNotifiedColumnKey())) {
            return null;
        }
        AdmissionProcessKanbanColumn column = columnRepository
                .findAllByStatusNotOrderByDisplayOrderAscNameAsc(StatusEnum.DELETED)
                .stream()
                .filter(item -> columnKey.equals(item.getColumnKey()))
                .filter(AdmissionProcessKanbanColumn::isNotifyCandidate)
                .filter(item -> !item.isSystemColumn())
                .findFirst()
                .orElse(null);
        Recipient recipient = recipient(application);
        if (column == null || recipient == null) {
            return null;
        }
        String text = "Olá, " + CandidateEmail.firstName(recipient.candidate().getFullName()) + ".\n\n"
                + "Sua candidatura para a vaga " + recipient.vacancyTitle() + recipient.atCompany()
                + " avançou para a etapa: " + column.getName().trim() + ".\n\n"
                + "Acompanhe o andamento em " + recipient.vacancyUrl() + ".\n\n"
                + recipient.signature();
        return CandidateEmail.of(
                recipient.candidate().getEmail(), "Sua candidatura avançou - " + recipient.vacancyTitle(), text);
    }

    private EmailMessage buildVacancyClosed(UUID applicationId) {
        JobVacancyApplication application =
                applicationRepository.findByIdAndStatusNot(applicationId, StatusEnum.DELETED).orElse(null);
        if (application == null || !stillInProgress(application) || application.getVacancyClosedNotifiedAt() != null) {
            return null;
        }
        Recipient recipient = recipient(application);
        if (recipient == null) {
            return null;
        }
        LocalDate poolUntil = application.getTalentPoolConsentUntil();
        boolean inTalentPool = application.getTalentPoolConsentAt() != null
                && (poolUntil == null || !poolUntil.isBefore(LocalDate.now()));
        String talentPool = inTalentPool
                ? "Como você autorizou, seu currículo continua no banco de talentos"
                        + (poolUntil != null ? " até " + poolUntil.format(DATE_BR) : "")
                        + " e pode ser considerado em novas vagas."
                : "Se quiser que seu currículo seja considerado em novas vagas, autorize o banco de talentos em "
                        + recipient.portalUrl() + ".";
        String text = "Olá, " + CandidateEmail.firstName(recipient.candidate().getFullName()) + ".\n\n"
                + "A vaga " + recipient.vacancyTitle() + recipient.atCompany()
                + " foi encerrada. Agradecemos seu interesse e o tempo dedicado ao processo.\n\n"
                + talentPool + "\n\n"
                + recipient.signature();
        return CandidateEmail.of(recipient.candidate().getEmail(), "Vaga encerrada - " + recipient.vacancyTitle(), text);
    }

    private Recipient recipient(JobVacancyApplication application) {
        Candidate candidate = candidateRepository.findById(application.getCandidateId()).orElse(null);
        if (candidate == null || candidate.getEmail() == null || candidate.getEmail().isBlank()) {
            return null;
        }
        JobVacancy vacancy = vacancyRepository.findById(application.getJobVacancyId()).orElse(null);
        String title = vacancy != null && vacancy.getJobTitle() != null ? vacancy.getJobTitle().trim() : "a vaga";
        boolean confidential = vacancy != null && Boolean.TRUE.equals(vacancy.getConfidential());
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        String organization = tenant != null && tenant.name() != null && !tenant.name().isBlank() ? tenant.name() : null;
        if (confidential || organization == null) {
            String site = clientPublicUrl.siteBase() + "/vagas/minhas-candidaturas";
            return new Recipient(candidate, title, "", site, site, "Equipe de recrutamento");
        }
        String base = clientPublicUrl.appBase(tenant.slug());
        // A pagina da vaga mostra a candidatura daquela vaga para o candidato que entra com a conta dele.
        String vacancyUrl = vacancy != null && vacancy.getSlug() != null && !vacancy.getSlug().isBlank()
                ? base + "/careers/" + vacancy.getSlug().trim()
                : base + "/careers";
        return new Recipient(candidate, title, " na " + organization, vacancyUrl, base + "/careers/portal", organization);
    }

    private static boolean stillInProgress(JobVacancyApplication application) {
        return !application.isRejected() && IN_PROGRESS.contains(application.getApplicationStatus());
    }

    private record Recipient(
            Candidate candidate,
            String vacancyTitle,
            String atCompany,
            String vacancyUrl,
            String portalUrl,
            String signature) {}
}
