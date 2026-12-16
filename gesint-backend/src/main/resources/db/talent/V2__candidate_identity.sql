-- Conta unica do candidato (Portal de Vagas, fase 2). Guarda so identidade e vinculos: os dados de cada
-- candidatura continuam no schema da empresa, que segue controladora deles (LGPD).

-- Identidade do candidato. Entra so pelo Google: e-mail verificado pelo Google e o id da conta Google (sub).
CREATE TABLE IF NOT EXISTS candidate_identity (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    google_sub character varying(128) NOT NULL,
    email character varying(200) NOT NULL,
    full_name character varying(200) NOT NULL,
    status character varying(20) NOT NULL DEFAULT 'ACTIVE',
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    last_login_at timestamp with time zone,
    CONSTRAINT uk_candidate_identity_google_sub UNIQUE (google_sub)
);

CREATE INDEX IF NOT EXISTS idx_candidate_identity_email ON candidate_identity (lower(email));

-- Sessoes do candidato no site. O token so vale com a sessao ativa: sair encerra de verdade.
CREATE TABLE IF NOT EXISTS candidate_session (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    identity_id uuid NOT NULL REFERENCES candidate_identity (id) ON DELETE CASCADE,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone
);

CREATE INDEX IF NOT EXISTS idx_candidate_session_identity ON candidate_session (identity_id);

-- Vinculo da identidade com o candidato de cada empresa. So nasce pelo e-mail verificado pelo Google:
-- ninguem ve candidatura feita com outro e-mail.
CREATE TABLE IF NOT EXISTS candidate_identity_link (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    identity_id uuid NOT NULL REFERENCES candidate_identity (id) ON DELETE CASCADE,
    client_id uuid NOT NULL,
    tenant_slug character varying(100) NOT NULL,
    candidate_id uuid NOT NULL,
    linked_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT uk_candidate_identity_link UNIQUE (identity_id, client_id, candidate_id)
);

CREATE INDEX IF NOT EXISTS idx_candidate_identity_link_client ON candidate_identity_link (client_id);
