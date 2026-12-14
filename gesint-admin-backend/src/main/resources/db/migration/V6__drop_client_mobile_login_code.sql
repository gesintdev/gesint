-- Etapa contract do código da empresa (ver V5): o gesint-backend já lê company_code,
-- então a coluna antiga, a trigger de sincronização e o índice saem.
DROP TRIGGER IF EXISTS trg_client_sync_legacy_company_code ON admin.client;
DROP FUNCTION IF EXISTS admin.client_sync_legacy_company_code();
DROP INDEX IF EXISTS admin.idx_client_mobile_login_code;
ALTER TABLE admin.client
    DROP COLUMN IF EXISTS mobile_login_code;
