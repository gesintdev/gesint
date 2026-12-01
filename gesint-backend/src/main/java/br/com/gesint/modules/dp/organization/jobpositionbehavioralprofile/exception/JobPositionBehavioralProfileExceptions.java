package br.com.gesint.modules.dp.organization.jobpositionbehavioralprofile.exception;

public final class JobPositionBehavioralProfileExceptions {

    private JobPositionBehavioralProfileExceptions() {}

    public static final String NOT_FOUND_CODE = "JOB_POSITION_BEHAVIORAL_PROFILE_NOT_FOUND";
    public static final String NOT_FOUND_MSG = "Perfil comportamental do cargo nao encontrado.";

    public static final String ALREADY_EXISTS_CODE = "JOB_POSITION_BEHAVIORAL_PROFILE_ALREADY_EXISTS";
    public static final String ALREADY_EXISTS_MSG =
            "O cargo ja possui perfil comportamental. Atualize a tela e edite o perfil existente.";

    public static final String JOB_POSITION_CHANGED_CODE = "JOB_POSITION_BEHAVIORAL_PROFILE_JOB_POSITION_CHANGED";
    public static final String JOB_POSITION_CHANGED_MSG =
            "O perfil comportamental nao pode ser movido para outro cargo.";
}
