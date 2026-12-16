-- Portal de Vagas (gesint-site): a vaga publicada entra na vitrine geral por padrao (job_board),
-- pode esconder a empresa (confidential) e ganha UF e cidade do catalogo para o filtro de local.
-- O texto livre "location" continua (bairro, unidade, observacao).

ALTER TABLE public.job_vacancy
    ADD COLUMN IF NOT EXISTS job_board boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS confidential boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS state_id uuid,
    ADD COLUMN IF NOT EXISTS city_id uuid;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_job_vacancy_city' AND connamespace = 'public'::regnamespace
    ) THEN
        ALTER TABLE public.job_vacancy
            ADD CONSTRAINT fk_job_vacancy_city FOREIGN KEY (city_id) REFERENCES public.city (id);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_job_vacancy_state' AND connamespace = 'public'::regnamespace
    ) THEN
        ALTER TABLE public.job_vacancy
            ADD CONSTRAINT fk_job_vacancy_state FOREIGN KEY (state_id) REFERENCES public.state (id);
    END IF;
END
$$;

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'gesint_types', 'information_schema', 'site', 'talent')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.job_vacancy', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        EXECUTE format(
            'ALTER TABLE %I.job_vacancy
                ADD COLUMN IF NOT EXISTS job_board boolean NOT NULL DEFAULT true,
                ADD COLUMN IF NOT EXISTS confidential boolean NOT NULL DEFAULT false,
                ADD COLUMN IF NOT EXISTS state_id uuid,
                ADD COLUMN IF NOT EXISTS city_id uuid',
            tenant_schema
        );
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
            WHERE c.conname = 'fk_job_vacancy_city' AND n.nspname = tenant_schema
        ) THEN
            EXECUTE format(
                'ALTER TABLE %I.job_vacancy
                    ADD CONSTRAINT fk_job_vacancy_city FOREIGN KEY (city_id) REFERENCES public.city (id)',
                tenant_schema
            );
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
            WHERE c.conname = 'fk_job_vacancy_state' AND n.nspname = tenant_schema
        ) THEN
            EXECUTE format(
                'ALTER TABLE %I.job_vacancy
                    ADD CONSTRAINT fk_job_vacancy_state FOREIGN KEY (state_id) REFERENCES public.state (id)',
                tenant_schema
            );
        END IF;
    END LOOP;
END
$$;

SELECT public.gesint_audit_sync_table('job_vacancy');
