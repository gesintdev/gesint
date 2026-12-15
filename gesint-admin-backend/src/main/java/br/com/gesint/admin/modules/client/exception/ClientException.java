package br.com.gesint.admin.modules.client.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.admin.core.exception.BusinessException;

public final class ClientException {

    private ClientException() {}

    public static BusinessException notFound() {
        return new BusinessException("CLIENT_NOT_FOUND", "Cliente não encontrado", HttpStatus.NOT_FOUND);
    }

    public static BusinessException slugAlreadyExists() {
        return new BusinessException("CLIENT_SLUG_EXISTS", "Slug já cadastrado", HttpStatus.CONFLICT);
    }

    public static BusinessException slugInvalid() {
        return new BusinessException(
                "CLIENT_SLUG_INVALID",
                "Informe o slug com letras minúsculas, números e hífen. Esse valor é o endereço do cliente.",
                HttpStatus.BAD_REQUEST);
    }

    public static BusinessException databaseConfigIncomplete(String detail) {
        return new BusinessException("CLIENT_DB_CONFIG_INCOMPLETE", detail, HttpStatus.BAD_REQUEST);
    }

    public static BusinessException databaseConnectionFailed(String detail) {
        return new BusinessException("CLIENT_DB_CONNECTION_FAILED", detail, HttpStatus.BAD_GATEWAY);
    }

    public static BusinessException provisioningInProgress() {
        return new BusinessException(
                "CLIENT_PROVISIONING_IN_PROGRESS",
                "Provisionamento já está em andamento para este cliente",
                HttpStatus.CONFLICT);
    }

    public static BusinessException statusChangeRequiresReason() {
        return new BusinessException(
                "CLIENT_STATUS_REQUIRES_REASON",
                "Use Bloquear/Desbloquear ou Inativar/Ativar na listagem de clientes para informar o motivo.",
                HttpStatus.BAD_REQUEST);
    }

    public static BusinessException statusPeriodInvalid() {
        return new BusinessException(
                "CLIENT_STATUS_PERIOD_INVALID",
                "A data fim não pode ser anterior à data início.",
                HttpStatus.BAD_REQUEST);
    }

    public static BusinessException purgePasswordInvalid() {
        return new BusinessException(
                "CLIENT_PURGE_PASSWORD_INVALID",
                "Senha incorreta. A exclusão não foi feita.",
                HttpStatus.UNPROCESSABLE_ENTITY);
    }

    public static BusinessException purgeConfirmationMismatch() {
        return new BusinessException(
                "CLIENT_PURGE_CONFIRMATION_MISMATCH",
                "O slug digitado não confere com o cliente. A exclusão não foi feita.",
                HttpStatus.UNPROCESSABLE_ENTITY);
    }

    public static BusinessException purgePublicResetDisabled() {
        return new BusinessException(
                "CLIENT_PURGE_PUBLIC_RESET_DISABLED",
                "Este cliente usa o schema public. A limpeza do public só é permitida em desenvolvimento.",
                HttpStatus.CONFLICT);
    }

    public static BusinessException purgeSchemaShared() {
        return new BusinessException(
                "CLIENT_PURGE_SCHEMA_SHARED",
                "Outro cliente usa o mesmo schema. A exclusão não foi feita para não apagar dados dele.",
                HttpStatus.CONFLICT);
    }

    public static BusinessException purgeSchemaNotAllowed() {
        return new BusinessException(
                "CLIENT_PURGE_SCHEMA_NOT_ALLOWED",
                "O schema configurado para este cliente é reservado da plataforma. A exclusão não foi feita.",
                HttpStatus.CONFLICT);
    }

    public static BusinessException purgeExternalDatabase() {
        return new BusinessException(
                "CLIENT_PURGE_EXTERNAL_DATABASE",
                "Cliente com banco dedicado externo não pode ser excluído por aqui. Apague o banco no servidor dele e tente de novo.",
                HttpStatus.CONFLICT);
    }

    public static BusinessException environmentConfigNotFound() {
        return new BusinessException(
                "CLIENT_ENVIRONMENT_CONFIG_NOT_FOUND",
                "Configuração de ambiente do cliente não encontrada",
                HttpStatus.NOT_FOUND);
    }
}
