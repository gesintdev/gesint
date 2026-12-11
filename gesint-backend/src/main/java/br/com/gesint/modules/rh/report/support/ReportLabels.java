package br.com.gesint.modules.rh.report.support;

import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExamLifecycleStatusEnum;
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExamResultEnum;
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExamTypeEnum;
import br.com.gesint.modules.dp.offboarding.entity.DismissalTypeEnum;
import br.com.gesint.modules.dp.offboarding.entity.NoticeTypeEnum;
import br.com.gesint.modules.rh.person.collaborators.people.entity.GenderEnum;
import br.com.gesint.modules.rh.person.contract.entity.ContractTypeEnum;
import br.com.gesint.modules.rh.person.developmentplan.entity.DevelopmentPlanStatusEnum;
import br.com.gesint.modules.rh.person.exitinterview.entity.ExitInterviewReasonEnum;
import br.com.gesint.modules.rh.person.exitinterview.entity.ExitInterviewRehireAnswerEnum;
import br.com.gesint.modules.rh.person.experience.entity.ExperienceDecisionEnum;
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisitionReasonEnum;
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisitionStatusEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveAbsenceStatusEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.entity.VacationReviewStatusEnum;
import br.com.gesint.modules.rh.person.performance.entity.PerformanceRatingEnum;

/** Rotulos em portugues dos enums de DP e RH usados nos relatorios. Nulo vira "-". */
public final class ReportLabels {

    private ReportLabels() {}

    public static String contractType(ContractTypeEnum type) {
        if (type == null) {
            return "-";
        }
        return switch (type) {
            case CLT -> "CLT";
            case PJ -> "PJ";
            case INTERMITTENT -> "Intermitente";
            case APPRENTICE -> "Aprendiz";
            case INTERN -> "Estágio";
        };
    }

    public static String gender(GenderEnum gender) {
        if (gender == null) {
            return "Não informado";
        }
        return switch (gender) {
            case MALE -> "Masculino";
            case FEMALE -> "Feminino";
            case OTHER -> "Outro";
            case NOT_INFORMED -> "Não informado";
        };
    }

    public static String dismissalType(DismissalTypeEnum type) {
        if (type == null) {
            return "-";
        }
        return switch (type) {
            case WITHOUT_CAUSE -> "Sem justa causa";
            case WITH_CAUSE -> "Por justa causa";
            case RESIGNATION -> "Pedido de demissão";
            case AGREEMENT -> "Acordo (art. 484-A)";
            case END_OF_CONTRACT -> "Fim de contrato";
            case OTHER -> "Outro";
        };
    }

    /** Pedido de demissao e o unico desligamento voluntario. */
    public static boolean voluntary(DismissalTypeEnum type) {
        return type == DismissalTypeEnum.RESIGNATION;
    }

    public static String noticeType(NoticeTypeEnum type) {
        if (type == null) {
            return "-";
        }
        return switch (type) {
            case WORKED_BY_EMPLOYEE -> "Trabalhado (colaborador)";
            case WORKED_BY_EMPLOYER -> "Trabalhado (empresa)";
            case INDEMNIFIED -> "Indenizado";
            case NOT_APPLICABLE -> "Não se aplica";
        };
    }

    public static String leaveType(LeaveTypeEnum type) {
        if (type == null) {
            return "-";
        }
        return switch (type) {
            case MEDICAL -> "Afastamento médico";
            case MEDICAL_CERTIFICATE -> "Atestado médico";
            case SICK_LEAVE_INSS -> "Auxílio-doença / INSS";
            case OCCUPATIONAL_ACCIDENT -> "Acidente de trabalho";
            case MATERNITY -> "Licença-maternidade";
            case PATERNITY -> "Licença-paternidade";
            case BEREAVEMENT -> "Licença por falecimento";
            case MARRIAGE -> "Licença-casamento";
            case BLOOD_DONATION -> "Doação de sangue";
            case ELECTORAL_SERVICE -> "Serviço eleitoral";
            case MILITARY_SERVICE -> "Serviço militar";
            case JURY_DUTY -> "Júri";
            case UNION_REPRESENTATION -> "Representação sindical";
            case UNPAID, UNPAID_LEAVE -> "Licença não remunerada";
            case SUSPENSION -> "Suspensão";
            case UNJUSTIFIED_ABSENCE -> "Falta injustificada";
            case OTHER -> "Outro";
            case VACATION -> "Férias";
        };
    }

    public static String absenceStatus(LeaveAbsenceStatusEnum status, Boolean approved) {
        if (status == null) {
            return Boolean.TRUE.equals(approved) ? "Aprovado" : "Pendente";
        }
        return switch (status) {
            case PENDING -> "Pendente";
            case VALIDATED -> "Validado";
            case REFERRED_INSS -> "Encaminhado ao INSS";
            case APPROVED_INSS -> "Aprovado pelo INSS";
            case FINALIZED -> "Finalizado";
            case CANCELLED -> "Cancelado";
        };
    }

    public static String vacationReview(VacationReviewStatusEnum status) {
        if (status == null) {
            return "-";
        }
        return switch (status) {
            case PENDING -> "Aguardando aprovação";
            case APPROVED -> "Aprovada";
            case RETURNED -> "Devolvida para ajuste";
            case REJECTED -> "Recusada";
        };
    }

    public static String examType(OccupationalExamTypeEnum type) {
        if (type == null) {
            return "-";
        }
        return switch (type) {
            case ADMISSIONAL -> "Admissional";
            case PERIODICO -> "Periódico";
            case RETORNO_AO_TRABALHO -> "Retorno ao trabalho";
            case MUDANCA_DE_RISCO_OCUPACIONAL -> "Mudança de risco";
            case DEMISSIONAL -> "Demissional";
        };
    }

    public static String examStatus(OccupationalExamLifecycleStatusEnum status) {
        if (status == null) {
            return "-";
        }
        return switch (status) {
            case PREVISTO -> "Previsto";
            case CONVOCADO -> "Convocado";
            case REALIZADO -> "Realizado";
            case REGISTRADO -> "Registrado";
            case TRANSMITIDO -> "Transmitido ao eSocial";
            case ARQUIVADO -> "Arquivado";
            case VENCIDO_INADIMPLENTE -> "Vencido";
        };
    }

    public static String examResult(OccupationalExamResultEnum result) {
        if (result == null) {
            return "-";
        }
        return result == OccupationalExamResultEnum.FIT ? "Apto" : "Inapto";
    }

    public static String rating(PerformanceRatingEnum rating) {
        if (rating == null) {
            return "-";
        }
        return switch (rating) {
            case NEEDS_IMPROVEMENT -> "Precisa melhorar";
            case MEETS -> "Atende";
            case EXCEEDS -> "Supera";
            case OUTSTANDING -> "Excepcional";
        };
    }

    public static ReportTone ratingTone(PerformanceRatingEnum rating) {
        if (rating == null) {
            return ReportTone.MUTED;
        }
        return switch (rating) {
            case NEEDS_IMPROVEMENT -> ReportTone.ERROR;
            case MEETS -> ReportTone.DEFAULT;
            case EXCEEDS -> ReportTone.SUCCESS;
            case OUTSTANDING -> ReportTone.PRIMARY;
        };
    }

    public static String planStatus(DevelopmentPlanStatusEnum status) {
        if (status == null) {
            return "-";
        }
        return switch (status) {
            case DRAFT -> "Rascunho";
            case PENDING_APPROVAL -> "Aguardando aprovação";
            case IN_PROGRESS -> "Em andamento";
            case IN_REVIEW -> "Em revisão";
            case COMPLETED -> "Concluído";
            case CANCELED -> "Cancelado";
            case OVERDUE -> "Atrasado";
        };
    }

    public static ReportTone planTone(DevelopmentPlanStatusEnum status) {
        if (status == null) {
            return ReportTone.MUTED;
        }
        return switch (status) {
            case COMPLETED -> ReportTone.SUCCESS;
            case OVERDUE, CANCELED -> ReportTone.ERROR;
            case IN_PROGRESS, IN_REVIEW -> ReportTone.PRIMARY;
            default -> ReportTone.WARNING;
        };
    }

    public static String experienceDecision(ExperienceDecisionEnum decision) {
        if (decision == null) {
            return "Aguardando decisão";
        }
        return switch (decision) {
            case EFFECTIVE -> "Efetivado";
            case EXTEND -> "Prorrogado";
            case END -> "Encerrado";
            case AUTO_EFFECTIVE -> "Efetivado (automático)";
        };
    }

    public static ReportTone experienceTone(ExperienceDecisionEnum decision) {
        if (decision == null) {
            return ReportTone.WARNING;
        }
        return switch (decision) {
            case EFFECTIVE, AUTO_EFFECTIVE -> ReportTone.SUCCESS;
            case EXTEND -> ReportTone.INFO;
            case END -> ReportTone.ERROR;
        };
    }

    public static String exitReason(ExitInterviewReasonEnum reason) {
        if (reason == null) {
            return "Não informado";
        }
        return switch (reason) {
            case COMPENSATION -> "Remuneração";
            case BENEFITS -> "Benefícios";
            case EXTERNAL_OFFER -> "Proposta externa";
            case LACK_OF_GROWTH -> "Falta de crescimento";
            case LEADERSHIP -> "Liderança";
            case ORGANIZATIONAL_CLIMATE -> "Clima organizacional";
            case CULTURE -> "Cultura";
            case WORKLOAD -> "Carga de trabalho";
            case RELOCATION -> "Mudança de cidade";
            case PERSONAL_REASONS -> "Motivos pessoais";
            case HEALTH -> "Saúde";
            case PERFORMANCE -> "Desempenho";
            case CONTRACT_END -> "Fim de contrato";
            case PROCESS_DISSATISFACTION -> "Insatisfação com processos";
            case OTHER -> "Outro";
        };
    }

    public static String rehire(ExitInterviewRehireAnswerEnum answer) {
        if (answer == null) {
            return "-";
        }
        return switch (answer) {
            case YES -> "Sim";
            case NO -> "Não";
            case MAYBE -> "Talvez";
        };
    }

    public static String requisitionStatus(JobRequisitionStatusEnum status) {
        if (status == null) {
            return "-";
        }
        return switch (status) {
            case DRAFT -> "Rascunho";
            case PENDING_MANAGER -> "Aguardando gestor";
            case PENDING_HR -> "Aguardando RH";
            case PENDING_DIRECTOR -> "Aguardando diretoria";
            case APPROVED -> "Aprovada";
            case REJECTED -> "Recusada";
            case CANCELED -> "Cancelada";
        };
    }

    public static ReportTone requisitionTone(JobRequisitionStatusEnum status) {
        if (status == null) {
            return ReportTone.MUTED;
        }
        if (status.isPending()) {
            return ReportTone.WARNING;
        }
        return switch (status) {
            case APPROVED -> ReportTone.SUCCESS;
            case REJECTED, CANCELED -> ReportTone.ERROR;
            default -> ReportTone.MUTED;
        };
    }

    public static String requisitionReason(JobRequisitionReasonEnum reason) {
        if (reason == null) {
            return "-";
        }
        return reason == JobRequisitionReasonEnum.REPLACEMENT ? "Substituição" : "Aumento de quadro";
    }
}
