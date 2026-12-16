package br.com.gesint.modules.talent.account.exception;

public final class TalentAccountExceptions {
    private TalentAccountExceptions() {}

    public static final String SESSION_INVALID_CODE = "TALENT_SESSION_INVALID";
    public static final String SESSION_INVALID_MSG = "Sua sessão terminou. Entre de novo para continuar.";
    public static final String LOGIN_INVALID_CODE = "TALENT_LOGIN_INVALID";
    public static final String LOGIN_INVALID_MSG = "Não foi possível confirmar o login com o Google. Tente de novo.";
    public static final String TOO_MANY_LOGINS_CODE = "TALENT_TOO_MANY_LOGINS";
    public static final String TOO_MANY_LOGINS_MSG = "Muitas tentativas de login. Aguarde alguns minutos e tente de novo.";
    public static final String NAME_REQUIRED_CODE = "TALENT_NAME_REQUIRED";
    public static final String NAME_REQUIRED_MSG = "Informe seu nome completo.";
    public static final String EMAIL_INVALID_CODE = "TALENT_EMAIL_INVALID";
    public static final String EMAIL_INVALID_MSG = "Informe um e-mail válido.";
    public static final String PASSWORD_WEAK_CODE = "TALENT_PASSWORD_WEAK";
    public static final String PASSWORD_WEAK_MSG = "A senha precisa ter de 8 a 72 caracteres, com letras e números.";
    public static final String CODE_INVALID_CODE = "TALENT_CODE_INVALID";
    public static final String CODE_INVALID_MSG = "Código incorreto. Confira o e-mail e tente de novo.";
    public static final String CODE_EXPIRED_CODE = "TALENT_CODE_EXPIRED";
    public static final String CODE_EXPIRED_MSG = "O código venceu. Peça um novo código.";
    public static final String CODE_ATTEMPTS_CODE = "TALENT_CODE_ATTEMPTS";
    public static final String CODE_ATTEMPTS_MSG = "Muitas tentativas com este código. Peça um novo código.";
    public static final String RESEND_WAIT_CODE = "TALENT_RESEND_WAIT";
    public static final String RESEND_WAIT_MSG = "Aguarde um minuto para pedir outro código.";
    public static final String TOO_MANY_CODES_CODE = "TALENT_TOO_MANY_CODES";
    public static final String TOO_MANY_CODES_MSG = "Muitos códigos pedidos para este e-mail. Tente de novo em uma hora.";
    public static final String PASSWORD_LOGIN_INVALID_CODE = "TALENT_PASSWORD_LOGIN_INVALID";
    public static final String PASSWORD_LOGIN_INVALID_MSG = "E-mail ou senha incorretos.";
    public static final String EMAIL_TAKEN_CODE = "TALENT_EMAIL_TAKEN";
    public static final String EMAIL_TAKEN_MSG = "Este e-mail já tem uma conta Gesint. Entre com ele.";
    public static final String HANDOFF_TARGET_INVALID_CODE = "TALENT_HANDOFF_TARGET_INVALID";
    public static final String HANDOFF_TARGET_INVALID_MSG = "Não encontramos a página de carreiras dessa empresa.";
    public static final String HANDOFF_INVALID_CODE = "TALENT_HANDOFF_INVALID";
    public static final String HANDOFF_INVALID_MSG = "O acesso expirou. Entre de novo pela página da vaga.";
}
