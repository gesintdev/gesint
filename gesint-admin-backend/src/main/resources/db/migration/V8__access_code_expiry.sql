-- Codigo de primeiro acesso / nova senha (S1 do levantamento de seguranca), igual ao gesint-backend (V31):
-- 6 numeros, hash bcrypt em access_token_hash, so vale com o e-mail, expira e aceita poucas tentativas.
--
-- admin.client_user so guarda a validade: o codigo do primeiro usuario do cliente e conferido pelo
-- gesint-backend, depois de copiado para o app_user do tenant (as tentativas contam la).
--
-- Os tokens antigos (8 digitos, SHA-256, sem validade) deixam de valer: sem access_token_expires_at o codigo
-- conta como vencido. Em client_user o hash antigo fica (o provisionamento exige senha ou hash), mas nao vale.

ALTER TABLE admin.admin_user
    ADD COLUMN IF NOT EXISTS access_token_expires_at timestamp with time zone,
    ADD COLUMN IF NOT EXISTS access_token_attempts integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS access_token_sent_at timestamp with time zone;

ALTER TABLE admin.client_user
    ADD COLUMN IF NOT EXISTS access_token_expires_at timestamp with time zone;

UPDATE admin.admin_user SET access_token_hash = NULL WHERE access_token_hash IS NOT NULL;
