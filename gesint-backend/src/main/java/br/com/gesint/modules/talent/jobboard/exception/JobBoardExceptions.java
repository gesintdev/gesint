package br.com.gesint.modules.talent.jobboard.exception;

public final class JobBoardExceptions {
    private JobBoardExceptions() {}

    public static final String JOB_NOT_FOUND_CODE = "JOB_BOARD_JOB_NOT_FOUND";
    public static final String JOB_NOT_FOUND_MSG = "Vaga não encontrada ou já encerrada.";
    public static final String COMPANY_NOT_FOUND_CODE = "JOB_BOARD_COMPANY_NOT_FOUND";
    public static final String COMPANY_NOT_FOUND_MSG = "Empresa sem vagas abertas no momento.";
    public static final String TOO_MANY_APPLICATIONS_CODE = "JOB_BOARD_TOO_MANY_APPLICATIONS";
    public static final String TOO_MANY_APPLICATIONS_MSG =
            "Muitas candidaturas em pouco tempo. Aguarde alguns minutos e tente de novo.";
}
