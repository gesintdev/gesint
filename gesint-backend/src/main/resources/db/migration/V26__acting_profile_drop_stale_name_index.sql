-- Tenants clonados de public com LIKE ... INCLUDING ALL antes da V18 ficaram com o indice unico
-- antigo (lower(name), system) sob o nome gerado pelo Postgres (acting_profile_lower_system_idx).
-- A V18 so removia o indice pelo nome uq_acting_profile_name_system_active, entao esse ficou, e o
-- mesmo nome de perfil nao podia existir em duas filiais: o seed falhava em tenant com filial.
-- O indice e encontrado pela definicao, nao pelo nome. Depois o catalogo e completado.

DO $$
DECLARE
    target TEXT;
    stale RECORD;
BEGIN
    FOR target IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('admin', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.acting_profile', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        FOR stale IN
            SELECT i.indexname
            FROM pg_indexes i
            WHERE i.schemaname = target
              AND i.tablename = 'acting_profile'
              AND i.indexdef ILIKE 'CREATE UNIQUE INDEX%'
              AND i.indexdef ILIKE '%lower(%name%'
              AND i.indexdef NOT ILIKE '%company_id%'
        LOOP
            EXECUTE format('DROP INDEX %I.%I', target, stale.indexname);
            RAISE NOTICE 'Indice % removido de %.acting_profile', stale.indexname, target;
        END LOOP;

        EXECUTE format(
            'CREATE UNIQUE INDEX IF NOT EXISTS uq_acting_profile_name_system_active
                ON %I.acting_profile USING btree (
                    lower((name)::text),
                    system,
                    COALESCE(company_id, ''00000000-0000-0000-0000-000000000000''::uuid))
                WHERE (status <> ''DELETED''::gesint_types.status_enum)',
            target);

        IF to_regclass(format('%I.company', target)) IS NOT NULL THEN
            BEGIN
                PERFORM public.gesint_seed_acting_profile_presets(target);
            EXCEPTION WHEN OTHERS THEN
                RAISE WARNING 'Perfis de atuacao nao semeados em %: %', target, SQLERRM;
            END;
        END IF;
    END LOOP;
END
$$;
