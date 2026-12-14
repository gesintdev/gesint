-- O usuario master (perfil GLOBAL_ADMIN, criado pelo Admin) e vinculado sem filial: vale em todas.
-- O backfill de filial do Admin preenchia company_id nulo em toda tabela, user_role inclusive, e
-- prendia esse vinculo a matriz. O backfill passou a ignorar user_role; aqui o vinculo volta a nulo.
-- Se o mesmo usuario ja tem o perfil sem filial, a linha presa a filial fica como esta.

DO $$
DECLARE
    target TEXT;
    restored INTEGER;
BEGIN
    FOR target IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('admin', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.user_role', n.nspname)) IS NOT NULL
          AND to_regclass(format('%I.role', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = target
              AND table_name = 'user_role'
              AND column_name = 'company_id'
        ) THEN
            CONTINUE;
        END IF;

        BEGIN
            EXECUTE format($sql$
                UPDATE %1$I.user_role ur
                SET company_id = NULL
                FROM %1$I.role r
                WHERE r.id = ur.role_id
                  AND r.role_type = 'GLOBAL_ADMIN'
                  AND ur.company_id IS NOT NULL
                  AND NOT EXISTS (
                      SELECT 1
                      FROM %1$I.user_role other
                      WHERE other.user_id = ur.user_id
                        AND other.role_id = ur.role_id
                        AND other.company_id IS NULL
                  )
            $sql$, target);
            GET DIAGNOSTICS restored = ROW_COUNT;
            IF restored > 0 THEN
                RAISE NOTICE 'Vinculo GLOBAL_ADMIN liberado para todas as filiais em %: %', target, restored;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'Vinculo GLOBAL_ADMIN nao ajustado em %: %', target, SQLERRM;
        END;
    END LOOP;
END
$$;
