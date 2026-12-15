-- Schema de plataforma do Portal de Vagas (gesint-site). Dono: gesint-backend (TalentSchemaMigrator).
-- Nao e tenant: nao entra no catalogo de tabelas de tenant nem no sync de schema.

-- Indice das vagas publicadas de todas as empresas. So campos que ja sao publicos na pagina da vaga.
-- Vaga confidencial nao guarda nome, logo nem slug da empresa.
CREATE TABLE IF NOT EXISTS job_board_listing (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    public_slug character varying(200) NOT NULL,
    client_id uuid NOT NULL,
    tenant_slug character varying(100) NOT NULL,
    vacancy_id uuid NOT NULL,
    vacancy_slug character varying(160) NOT NULL,
    confidential boolean NOT NULL DEFAULT false,
    company_name character varying(200),
    company_slug character varying(100),
    company_logo_object_id uuid,
    job_title character varying(200) NOT NULL,
    department character varying(200),
    location_text character varying(200),
    city_name character varying(150),
    state_code character varying(2),
    work_modality character varying(20),
    contract_type character varying(20),
    seniority_level character varying(20),
    work_schedule character varying(200),
    salary_min numeric(14, 2),
    salary_max numeric(14, 2),
    affirmative_pcd boolean NOT NULL DEFAULT false,
    publish_google_jobs boolean NOT NULL DEFAULT true,
    return_sla_days integer,
    description text,
    activities text,
    assignments text,
    requirements text,
    benefits text,
    published_at timestamp with time zone,
    expected_completion_date date,
    search_text text NOT NULL DEFAULT '',
    indexed_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT uq_job_board_listing_public_slug UNIQUE (public_slug),
    CONSTRAINT uq_job_board_listing_vacancy UNIQUE (client_id, vacancy_id)
);

CREATE INDEX IF NOT EXISTS ix_job_board_listing_published ON job_board_listing (published_at DESC);
CREATE INDEX IF NOT EXISTS ix_job_board_listing_state ON job_board_listing (state_code);
CREATE INDEX IF NOT EXISTS ix_job_board_listing_company ON job_board_listing (company_slug);
