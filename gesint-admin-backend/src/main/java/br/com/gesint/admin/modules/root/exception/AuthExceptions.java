package br.com.gesint.admin.modules.root.exception;

public final class AuthExceptions {

    private AuthExceptions() {}

    public static final String INVALID_CREDENTIALS_CODE = "AUTH_INVALID_CREDENTIALS";
    public static final String INVALID_CREDENTIALS_MSG = "Usuário ou senha inválidos";

    public static final String INVALID_REFRESH_CODE = "AUTH_INVALID_REFRESH";
    public static final String INVALID_REFRESH_MSG = "Token de atualização inválido";

    public static final String REVOKED_REFRESH_CODE = "AUTH_REVOKED_REFRESH";
    public static final String REVOKED_REFRESH_MSG = "Sessão expirada. Faça login novamente";

    public static final String EXPIRED_REFRESH_CODE = "AUTH_EXPIRED_REFRESH";
    public static final String EXPIRED_REFRESH_MSG = "Sessão expirada. Faça login novamente";

    public static final String USER_NOT_FOUND_CODE = "AUTH_USER_NOT_FOUND";
    public static final String USER_NOT_FOUND_MSG = "Usuário não encontrado";

    public static final String INVALID_ACCESS_TOKEN_CODE = "AUTH_INVALID_ACCESS_TOKEN";
    public static final String INVALID_ACCESS_TOKEN_MSG =
            "Código inválido ou expirado. Confira os números ou peça um novo código.";

    public static final String ACCESS_CODE_ATTEMPTS_CODE = "AUTH_ACCESS_CODE_ATTEMPTS";
    public static final String ACCESS_CODE_ATTEMPTS_MSG = "Muitas tentativas com este código. Peça um novo código.";

    public static final String TOO_MANY_REQUESTS_CODE = "AUTH_TOO_MANY_REQUESTS";
    public static final String TOO_MANY_REQUESTS_MSG = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";

    public static final String PASSWORD_MISMATCH_CODE = "AUTH_PASSWORD_MISMATCH";
    public static final String PASSWORD_MISMATCH_MSG = "A senha e a confirmação não conferem";

    public static final String PASSWORD_TOO_SHORT_CODE = "AUTH_PASSWORD_TOO_SHORT";
    public static final String PASSWORD_TOO_SHORT_MSG = "A senha deve ter no mínimo 8 caracteres";
}
