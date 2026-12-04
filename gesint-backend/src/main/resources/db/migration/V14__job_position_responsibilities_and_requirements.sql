-- Textos livres do cargo: responsabilidades e requisitos.
ALTER TABLE public.job_position
    ADD COLUMN IF NOT EXISTS responsibilities text,
    ADD COLUMN IF NOT EXISTS requirements text;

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
        EXECUTE format(
            'ALTER TABLE %I.job_position ADD COLUMN IF NOT EXISTS responsibilities text',
            tenant_schema
        );
        EXECUTE format(
            'ALTER TABLE %I.job_position ADD COLUMN IF NOT EXISTS requirements text',
            tenant_schema
        );
    END LOOP;
END
$$;

SELECT public.gesint_audit_sync_table('job_position');
