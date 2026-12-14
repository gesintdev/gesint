package br.com.gesint.modules.collaboratorportal.exception;

public final class CollaboratorPortalExceptions {

    private CollaboratorPortalExceptions() {}

    public static final String INVALID_CREDENTIALS_CODE = "COLLABORATOR_PORTAL_INVALID_CREDENTIALS";
    public static final String INVALID_CREDENTIALS_MSG =
            "CPF ou PIN inválidos. Após várias tentativas o acesso fica bloqueado por alguns minutos.";

    public static final String FIRST_ACCESS_INVALID_CODE = "COLLABORATOR_PORTAL_FIRST_ACCESS_INVALID";
    public static final String FIRST_ACCESS_INVALID_MSG =
            "Dados de primeiro acesso inválidos. Confira o código do colaborador e a data de nascimento.";

    public static final String REGISTRATION_INCOMPLETE_CODE = "COLLABORATOR_PORTAL_REGISTRATION_INCOMPLETE";
    public static final String REGISTRATION_INCOMPLETE_MSG =
            "Seu cadastro está incompleto. Procure o RH da sua empresa.";

    public static final String ALREADY_ACTIVATED_CODE = "COLLABORATOR_PORTAL_ALREADY_ACTIVATED";
    public static final String ALREADY_ACTIVATED_MSG =
            "Seu acesso já foi criado. Entre com CPF e PIN ou peça ao RH para redefinir.";

    public static final String PIN_FORMAT_CODE = "COLLABORATOR_PORTAL_PIN_FORMAT";
    public static final String PIN_FORMAT_MSG = "O PIN deve ter exatamente 6 números.";

    public static final String PIN_WEAK_CODE = "COLLABORATOR_PORTAL_PIN_WEAK";
    public static final String PIN_WEAK_MSG =
            "Escolha um PIN de 6 números que não seja fácil de adivinhar.";

    public static final String CURRENT_PIN_INVALID_CODE = "COLLABORATOR_PORTAL_CURRENT_PIN_INVALID";
    public static final String CURRENT_PIN_INVALID_MSG = "O PIN atual não confere.";

    public static final String TOO_MANY_ATTEMPTS_CODE = "COLLABORATOR_PORTAL_TOO_MANY_ATTEMPTS";
    public static final String TOO_MANY_ATTEMPTS_MSG =
            "Muitas tentativas. Aguarde alguns minutos e tente de novo.";

    public static final String UNAUTHORIZED_CODE = "COLLABORATOR_PORTAL_UNAUTHORIZED";
    public static final String UNAUTHORIZED_MSG = "Sua sessão expirou. Entre novamente.";

    public static final String SESSION_NOT_FOUND_CODE = "COLLABORATOR_PORTAL_SESSION_NOT_FOUND";
    public static final String SESSION_NOT_FOUND_MSG = "Aparelho não encontrado.";

    public static final String COMPANY_NOT_FOUND_CODE = "COLLABORATOR_PORTAL_COMPANY_NOT_FOUND";
    public static final String COMPANY_NOT_FOUND_MSG = "Código da empresa não encontrado.";

    public static final String DOCUMENT_NOT_FOUND_CODE = "COLLABORATOR_PORTAL_DOCUMENT_NOT_FOUND";
    public static final String DOCUMENT_NOT_FOUND_MSG = "Documento não encontrado.";

    public static final String PERIOD_TOO_LONG_CODE = "COLLABORATOR_PORTAL_PERIOD_TOO_LONG";
    public static final String PERIOD_TOO_LONG_MSG = "Consulte no máximo 62 dias de cada vez.";

    public static final String PHOTO_INVALID_CODE = "COLLABORATOR_PORTAL_PHOTO_INVALID";
    public static final String PHOTO_INVALID_MSG = "Envie uma foto em JPG, PNG ou WebP de até 5 MB.";

    public static final String PHOTO_REQUIRED_CODE = "COLLABORATOR_PORTAL_PHOTO_REQUIRED";
    public static final String PHOTO_REQUIRED_MSG = "Sua empresa pede uma foto em cada registro de ponto.";

    public static final String LOCATION_REQUIRED_CODE = "COLLABORATOR_PORTAL_LOCATION_REQUIRED";
    public static final String LOCATION_REQUIRED_MSG = "Sua empresa pede a localização em cada registro de ponto.";
}
