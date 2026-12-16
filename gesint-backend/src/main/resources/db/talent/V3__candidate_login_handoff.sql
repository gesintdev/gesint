-- Login unico no portal de cada empresa (fase 3 do Portal de Vagas). Depois do login no site, o candidato
-- volta ao portal da empresa com um codigo de uso unico, que o ERP troca pelo token de candidato daquela empresa.
-- Guarda so o hash do codigo; vale 60 s, uma vez, e so na empresa para a qual foi emitido.
CREATE TABLE IF NOT EXISTS candidate_login_handoff (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code_hash character varying(64) NOT NULL,
    identity_id uuid NOT NULL REFERENCES candidate_identity (id) ON DELETE CASCADE,
    client_id uuid NOT NULL,
    tenant_slug character varying(100) NOT NULL,
    tenant_schema character varying(100) NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    CONSTRAINT uq_candidate_login_handoff_code UNIQUE (code_hash)
);

CREATE INDEX IF NOT EXISTS ix_candidate_login_handoff_expires ON candidate_login_handoff (expires_at);
CREATE INDEX IF NOT EXISTS ix_candidate_login_handoff_client ON candidate_login_handoff (client_id);
