-- Conta Gesint em um lugar so (www.gesint.com.br/account/login). A pagina de carreiras da empresa abre essa tela
-- num popup; depois do login (Google, senha ou codigo) o site emite um codigo de uso unico que o portal da empresa
-- troca pelo token de candidato dela. O Google so aceita redirecionamentos cadastrados um a um: com o login no site,
-- nenhum subdominio de empresa precisa ser cadastrado.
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
