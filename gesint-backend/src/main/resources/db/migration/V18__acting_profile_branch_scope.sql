-- Perfis de atuacao passam a pertencer a uma filial, no mesmo padrao de departamento e cargo
-- (BranchCatalogEntity): company_id nulo vale para todas as filiais; preenchido, so para aquela.
-- Os perfis ja existentes ficam nulos e continuam valendo para todas as filiais.
-- O Flyway migra o schema public; os schemas tenant_* recebem a mesma estrutura neste script.

ALTER TABLE public.acting_profile
    ADD COLUMN IF NOT EXISTS company_id uuid;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'acting_profile_company_id_fkey'
          AND connamespace = 'public'::regnamespace
    ) THEN
        ALTER TABLE public.acting_profile
            ADD CONSTRAINT acting_profile_company_id_fkey
            FOREIGN KEY (company_id) REFERENCES public.company (id);
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_acting_profile_company
    ON public.acting_profile USING btree (company_id)
    WHERE (status <> 'DELETED'::gesint_types.status_enum);

-- O mesmo nome pode existir em filiais diferentes; continua unico dentro da filial (e entre os gerais).
DROP INDEX IF EXISTS public.uq_acting_profile_name_system_active;

CREATE UNIQUE INDEX uq_acting_profile_name_system_active
    ON public.acting_profile USING btree (
        lower((name)::text),
        system,
        COALESCE(company_id, '00000000-0000-0000-0000-000000000000'::uuid))
    WHERE (status <> 'DELETED'::gesint_types.status_enum);

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.acting_profile', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        EXECUTE format(
            'ALTER TABLE %I.acting_profile ADD COLUMN IF NOT EXISTS company_id uuid',
            tenant_schema
        );

        IF to_regclass(format('%I.company', tenant_schema)) IS NOT NULL
           AND NOT EXISTS (
                SELECT 1
                FROM pg_constraint c
                JOIN pg_namespace n ON n.oid = c.connamespace
                WHERE c.conname = 'acting_profile_company_id_fkey'
                  AND n.nspname = tenant_schema
           ) THEN
            EXECUTE format(
                'ALTER TABLE %I.acting_profile
                    ADD CONSTRAINT acting_profile_company_id_fkey
                    FOREIGN KEY (company_id) REFERENCES %I.company (id)',
                tenant_schema,
                tenant_schema
            );
        END IF;

        EXECUTE format(
            'CREATE INDEX IF NOT EXISTS idx_acting_profile_company
                ON %I.acting_profile USING btree (company_id)
                WHERE (status <> ''DELETED''::gesint_types.status_enum)',
            tenant_schema
        );

        EXECUTE format(
            'DROP INDEX IF EXISTS %I.uq_acting_profile_name_system_active',
            tenant_schema
        );

        EXECUTE format(
            'CREATE UNIQUE INDEX uq_acting_profile_name_system_active
                ON %I.acting_profile USING btree (
                    lower((name)::text),
                    system,
                    COALESCE(company_id, ''00000000-0000-0000-0000-000000000000''::uuid))
                WHERE (status <> ''DELETED''::gesint_types.status_enum)',
            tenant_schema
        );
    END LOOP;
END
$$;

SELECT public.gesint_audit_sync_table('acting_profile');
