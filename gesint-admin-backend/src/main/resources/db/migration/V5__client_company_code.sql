-- Código da empresa (Gesint Ponto): substitui mobile_login_code, que não é mais exclusivo do app.
-- Etapa expand: a coluna antiga continua existindo e sincronizada pela trigger, porque o
-- gesint-backend sobe antes do admin-backend e ainda a lê até a etapa contract (V6).
ALTER TABLE admin.client
    ADD COLUMN IF NOT EXISTS company_code character varying(9);

UPDATE admin.client
SET company_code = mobile_login_code
WHERE company_code IS NULL;

ALTER TABLE admin.client
    ALTER COLUMN company_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_client_company_code
    ON admin.client USING btree (company_code)
    WHERE (status <> 'DELETED'::gesint_types.status_enum);

CREATE OR REPLACE FUNCTION admin.client_sync_legacy_company_code()
    RETURNS trigger
    LANGUAGE plpgsql
AS
$$
BEGIN
    NEW.mobile_login_code := NEW.company_code;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_sync_legacy_company_code ON admin.client;

CREATE TRIGGER trg_client_sync_legacy_company_code
    BEFORE INSERT OR UPDATE OF company_code
    ON admin.client
    FOR EACH ROW
EXECUTE FUNCTION admin.client_sync_legacy_company_code();
