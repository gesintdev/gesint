-- Avisos por e-mail ao candidato:
-- * coluna do Kanban marcada com notify_candidate avisa o candidato quando o card entra nela;
-- * a candidatura guarda a ultima coluna avisada (nao repete o mesmo aviso) e quando recebeu o aviso de vaga
--   encerrada (vai uma vez so).

ALTER TABLE public.admission_process_kanban_column
    ADD COLUMN IF NOT EXISTS notify_candidate boolean NOT NULL DEFAULT false;
ALTER TABLE public.job_vacancy_application
    ADD COLUMN IF NOT EXISTS candidate_notified_column_key character varying(80),
    ADD COLUMN IF NOT EXISTS vacancy_closed_notified_at timestamp with time zone;

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'gesint_types', 'information_schema', 'site', 'talent')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.job_vacancy_application', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        IF to_regclass(format('%I.admission_process_kanban_column', tenant_schema)) IS NOT NULL THEN
            EXECUTE format(
                'ALTER TABLE %I.admission_process_kanban_column
                    ADD COLUMN IF NOT EXISTS notify_candidate boolean NOT NULL DEFAULT false',
                tenant_schema
            );
        END IF;
        EXECUTE format(
            'ALTER TABLE %I.job_vacancy_application
                ADD COLUMN IF NOT EXISTS candidate_notified_column_key character varying(80),
                ADD COLUMN IF NOT EXISTS vacancy_closed_notified_at timestamp with time zone',
            tenant_schema
        );
    END LOOP;
END
$$;

SELECT public.gesint_audit_sync_table('admission_process_kanban_column');
SELECT public.gesint_audit_sync_table('job_vacancy_application');
