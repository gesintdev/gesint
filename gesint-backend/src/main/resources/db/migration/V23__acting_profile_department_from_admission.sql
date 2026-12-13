-- Abrangencia Departamento nao aponta mais para um departamento fixo.
-- O departamento passa a ser o da admissao de quem recebe o perfil.

UPDATE public.acting_profile
SET scope_ref = NULL
WHERE data_scope = 'DEPARTMENT'::gesint_types.data_scope_enum
  AND scope_ref IS NOT NULL;

UPDATE public.acting_profile
SET description = 'Usa o departamento da admissão de quem recebe o perfil.'
WHERE preset = true
  AND data_scope = 'DEPARTMENT'::gesint_types.data_scope_enum
  AND description = 'Restringe aos registros do departamento do vínculo.';

UPDATE public.user_acting_profile
SET scope_ref = NULL
WHERE data_scope = 'DEPARTMENT'
  AND scope_ref IS NOT NULL;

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
            'UPDATE %I.acting_profile
                SET scope_ref = NULL
              WHERE data_scope = ''DEPARTMENT''::gesint_types.data_scope_enum
                AND scope_ref IS NOT NULL',
            tenant_schema
        );
        EXECUTE format(
            'UPDATE %I.acting_profile
                SET description = ''Usa o departamento da admissão de quem recebe o perfil.''
              WHERE preset = true
                AND data_scope = ''DEPARTMENT''::gesint_types.data_scope_enum
                AND description = ''Restringe aos registros do departamento do vínculo.''',
            tenant_schema
        );
        IF to_regclass(format('%I.user_acting_profile', tenant_schema)) IS NOT NULL THEN
            EXECUTE format(
                'UPDATE %I.user_acting_profile
                    SET scope_ref = NULL
                  WHERE data_scope = ''DEPARTMENT''
                    AND scope_ref IS NOT NULL',
                tenant_schema
            );
        END IF;
    END LOOP;
END
$$;
