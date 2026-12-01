-- Perfil comportamental requerido do cargo (DP > Organizacao > Cargos).
-- Um perfil por cargo; cada traco e uma posicao de 0 a 100 entre os dois polos.
CREATE TABLE IF NOT EXISTS public.job_position_behavioral_profile (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code integer NOT NULL,
    status gesint_types.status_enum DEFAULT 'ACTIVE'::gesint_types.status_enum NOT NULL,
    company_id uuid,
    job_position_id uuid NOT NULL,
    decision_making integer DEFAULT 50 NOT NULL,
    work_pace integer DEFAULT 50 NOT NULL,
    work_style integer DEFAULT 50 NOT NULL,
    autonomy integer DEFAULT 50 NOT NULL,
    risk_management integer DEFAULT 50 NOT NULL,
    social_interaction integer DEFAULT 50 NOT NULL,
    communication integer DEFAULT 50 NOT NULL,
    relationship integer DEFAULT 50 NOT NULL,
    motivation integer DEFAULT 50 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone,
    CONSTRAINT job_position_behavioral_profile_pkey PRIMARY KEY (id),
    CONSTRAINT job_position_behavioral_profile_job_position_id_fkey
        FOREIGN KEY (job_position_id) REFERENCES public.job_position(id),
    CONSTRAINT job_position_behavioral_profile_traits_check CHECK (
        decision_making BETWEEN 0 AND 100
        AND work_pace BETWEEN 0 AND 100
        AND work_style BETWEEN 0 AND 100
        AND autonomy BETWEEN 0 AND 100
        AND risk_management BETWEEN 0 AND 100
        AND social_interaction BETWEEN 0 AND 100
        AND communication BETWEEN 0 AND 100
        AND relationship BETWEEN 0 AND 100
        AND motivation BETWEEN 0 AND 100
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_job_position_behavioral_profile_code
    ON public.job_position_behavioral_profile USING btree (code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_job_position_behavioral_profile_job_position
    ON public.job_position_behavioral_profile USING btree (job_position_id)
    WHERE (status <> 'DELETED'::gesint_types.status_enum);
CREATE INDEX IF NOT EXISTS idx_job_position_behavioral_profile_company
    ON public.job_position_behavioral_profile USING btree (company_id);

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.job_position', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        IF to_regclass(format('%I.job_position_behavioral_profile', tenant_schema)) IS NULL THEN
            EXECUTE format(
                'CREATE TABLE %I.job_position_behavioral_profile
                     (LIKE public.job_position_behavioral_profile INCLUDING ALL)',
                tenant_schema);
            EXECUTE format(
                'ALTER TABLE %I.job_position_behavioral_profile
                     ADD CONSTRAINT job_position_behavioral_profile_job_position_id_fkey
                     FOREIGN KEY (job_position_id) REFERENCES %I.job_position(id)',
                tenant_schema, tenant_schema);
        END IF;
    END LOOP;
END
$$;

SELECT public.gesint_audit_sync_table('job_position_behavioral_profile');
