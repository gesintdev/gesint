package br.com.gesint.modules.talent.account.exception;

public final class TalentAccountExceptions {
    private TalentAccountExceptions() {}

    public static final String SESSION_INVALID_CODE = "TALENT_SESSION_INVALID";
    public static final String SESSION_INVALID_MSG = "Sua sessão terminou. Entre de novo para continuar.";
    public static final String LOGIN_INVALID_CODE = "TALENT_LOGIN_INVALID";
    public static final String LOGIN_INVALID_MSG = "Não foi possível confirmar o login com o Google. Tente de novo.";
    public static final String TOO_MANY_LOGINS_CODE = "TALENT_TOO_MANY_LOGINS";
    public static final String TOO_MANY_LOGINS_MSG = "Muitas tentativas de login. Aguarde alguns minutos e tente de novo.";
}
