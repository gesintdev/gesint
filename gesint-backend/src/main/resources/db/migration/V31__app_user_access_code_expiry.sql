-- Codigo de primeiro acesso / nova senha (S1 do levantamento de seguranca):
-- * o codigo passa a ter 6 numeros, hash bcrypt em access_token_hash, e so vale junto com o e-mail;
-- * expira (access_token_expires_at), aceita poucas tentativas (access_token_attempts) e tem intervalo
--   minimo entre envios (access_token_sent_at).
--
-- Os tokens antigos (8 digitos, SHA-256, sem validade) deixam de valer: sem data de validade, o backend
-- os trata como vencidos. Quem tinha um pendente pede um codigo novo em "Esqueci minha senha".

ALTER TABLE public.app_user
    ADD COLUMN IF NOT EXISTS access_token_expires_at timestamp with time zone,
    ADD COLUMN IF NOT EXISTS access_token_attempts integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS access_token_sent_at timestamp with time zone;

UPDATE public.app_user SET access_token_hash = NULL WHERE access_token_hash IS NOT NULL;

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'gesint_types', 'information_schema', 'site', 'talent')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.app_user', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        EXECUTE format(
            'ALTER TABLE %I.app_user
                ADD COLUMN IF NOT EXISTS access_token_expires_at timestamp with time zone,
                ADD COLUMN IF NOT EXISTS access_token_attempts integer NOT NULL DEFAULT 0,
                ADD COLUMN IF NOT EXISTS access_token_sent_at timestamp with time zone',
            tenant_schema
        );
        EXECUTE format(
            'UPDATE %I.app_user SET access_token_hash = NULL WHERE access_token_hash IS NOT NULL',
            tenant_schema
        );
    END LOOP;
END
$$;
