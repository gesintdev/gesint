package br.com.gesint.modules.cfg.access.actingprofile.exception;

public final class ActingProfileExceptions {

    private ActingProfileExceptions() {}

    public static final String NOT_FOUND_CODE = "ACTING_PROFILE_NOT_FOUND";
    public static final String NOT_FOUND_MSG = "Perfil de atua\u00e7\u00e3o n\u00e3o encontrado.";

    public static final String DUPLICATE_NAME_CODE = "ACTING_PROFILE_DUPLICATE_NAME";
    public static final String DUPLICATE_NAME_MSG =
            "J\u00e1 existe um perfil de atua\u00e7\u00e3o com este nome neste sistema.";

    public static final String SYSTEM_NOT_CONTRACTED_CODE = "ACTING_PROFILE_SYSTEM_NOT_CONTRACTED";
    public static final String SYSTEM_NOT_CONTRACTED_MSG =
            "Este sistema n\u00e3o est\u00e1 contratado pelo cliente.";

    public static final String SCOPE_REF_REQUIRED_CODE = "ACTING_PROFILE_SCOPE_REF_REQUIRED";
    public static final String SCOPE_REF_REQUIRED_MSG =
            "Informe o departamento quando a abrang\u00eancia for Departamento.";

    public static final String SYSTEM_NOT_ASSIGNABLE_CODE = "ACTING_PROFILE_SYSTEM_NOT_ASSIGNABLE";
    public static final String SYSTEM_NOT_ASSIGNABLE_MSG =
            "Configura\u00e7\u00f5es n\u00e3o usa perfil de atua\u00e7\u00e3o.";

    public static final String PRESET_LOCKED_CODE = "ACTING_PROFILE_PRESET_LOCKED";
    public static final String PRESET_LOCKED_MSG =
            "Neste perfil padr\u00e3o s\u00f3 o nome e a descri\u00e7\u00e3o podem ser alterados.";
}
