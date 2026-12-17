package br.com.gesint.modules.storage.exception;

public final class StorageExceptions {

    private StorageExceptions() {}

    public static final String NOT_FOUND_CODE = "STORAGE_NOT_FOUND";
    public static final String NOT_FOUND_MSG = "Arquivo não encontrado";

    public static final String UPLOAD_FAILED_CODE = "STORAGE_UPLOAD_FAILED";
    public static final String UPLOAD_FAILED_MSG = "Falha ao enviar arquivo";

    public static final String FILE_TOO_LARGE_CODE = "STORAGE_FILE_TOO_LARGE";
    public static final String FILE_TOO_LARGE_MSG = "Arquivo excede o tamanho máximo permitido (25 MB)";

    public static final String FILE_MISSING_CODE = "STORAGE_FILE_MISSING";
    public static final String FILE_MISSING_MSG = "Arquivo físico não encontrado no storage local";

    public static final String LINK_NOT_FOUND_CODE = "STORAGE_LINK_NOT_FOUND";
    public static final String LINK_NOT_FOUND_MSG = "Vínculo do arquivo não encontrado";

    public static final String ACCESS_DENIED_CODE = "STORAGE_ACCESS_DENIED";
    public static final String ACCESS_DENIED_MSG = "Sem permissão para baixar este anexo";

    public static final String FILE_TYPE_NOT_ALLOWED_CODE = "STORAGE_FILE_TYPE_NOT_ALLOWED";

    public static final String BRANCH_REQUIRED_CODE = "STORAGE_BRANCH_REQUIRED";
    public static final String BRANCH_REQUIRED_MSG = "Selecione uma filial para acessar anexos";
}
