-- Perfis de atuacao padrao: um por sistema (sem CFG) e por tipo de abrangencia, em cada filial.
-- preset = true marca o catalogo inserido automaticamente. Nome e descricao podem ser editados;
-- sistema e abrangencia permanecem. O reseed nao sobrescreve o que o cliente ja alterou.

ALTER TABLE public.acting_profile
    ADD COLUMN IF NOT EXISTS preset boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS uq_acting_profile_preset_scope
    ON public.acting_profile USING btree (company_id, system, data_scope)
    WHERE preset AND (status <> 'DELETED'::gesint_types.status_enum);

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
            'ALTER TABLE %I.acting_profile ADD COLUMN IF NOT EXISTS preset boolean NOT NULL DEFAULT false',
            tenant_schema
        );
        EXECUTE format(
            'CREATE UNIQUE INDEX IF NOT EXISTS uq_acting_profile_preset_scope
                ON %I.acting_profile USING btree (company_id, system, data_scope)
                WHERE preset AND (status <> ''DELETED''::gesint_types.status_enum)',
            tenant_schema
        );
    END LOOP;
END
$$;

CREATE OR REPLACE FUNCTION public.gesint_seed_acting_profile_presets(target_schema text)
RETURNS integer
LANGUAGE plpgsql
AS $fn$
DECLARE
    inserted integer := 0;
BEGIN
    IF target_schema IS NULL OR target_schema !~ '^[A-Za-z_][A-Za-z0-9_]*$' THEN
        RAISE EXCEPTION 'gesint_seed_acting_profile_presets: schema invalido';
    END IF;

    IF to_regclass(format('%I.company', target_schema)) IS NULL
       OR to_regclass(format('%I.acting_profile', target_schema)) IS NULL THEN
        RETURN 0;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = target_schema
          AND table_name = 'acting_profile'
          AND column_name = 'preset'
    ) THEN
        RETURN 0;
    END IF;

    EXECUTE format($sql$
        INSERT INTO %1$I.acting_profile (
            id, code, status, name, description, system, data_scope, company_id, preset, created_at
        )
        SELECT
            gen_random_uuid(),
            COALESCE((SELECT MAX(code) FROM %1$I.acting_profile), 0)
                + ROW_NUMBER() OVER (ORDER BY c.id, s.ord, d.ord),
            'ACTIVE'::gesint_types.status_enum,
            'Gestor ' || s.sigla || ' - ' || d.short_name,
            d.description,
            s.system::gesint_types.system_scope_enum,
            d.scope::gesint_types.data_scope_enum,
            c.id,
            true,
            now()
        FROM %1$I.company c
        CROSS JOIN (VALUES
            (1, 'DP', 'DP'),
            (2, 'RH', 'RH'),
            (3, 'CONTABILIDADE', 'CTB'),
            (4, 'PONTO', 'GP')
        ) AS s(ord, system, sigla)
        CROSS JOIN (VALUES
            (1, 'ALL', 'Filial', 'Vê todos os registros da filial.'),
            (2, 'DEPARTMENT', 'Departamento', 'Restringe aos registros do departamento do vínculo.'),
            (3, 'TEAM', 'Equipe', 'Equipe direta: colaboradores cujo gestor é o usuário vinculado.'),
            (4, 'ASSIGNED', 'Atribuídas', 'Restringe a registros atribuídos ao usuário.'),
            (5, 'SELF', 'Próprio', 'Apenas os próprios registros do colaborador.')
        ) AS d(ord, scope, short_name, description)
        WHERE c.status <> 'DELETED'::gesint_types.status_enum
          AND NOT EXISTS (
              SELECT 1
              FROM %1$I.acting_profile p
              WHERE p.company_id = c.id
                AND p.system = s.system::gesint_types.system_scope_enum
                AND p.data_scope = d.scope::gesint_types.data_scope_enum
                AND p.preset = true
                AND p.status <> 'DELETED'::gesint_types.status_enum
          )
          AND NOT EXISTS (
              SELECT 1
              FROM %1$I.acting_profile p
              WHERE p.company_id = c.id
                AND p.system = s.system::gesint_types.system_scope_enum
                AND lower(p.name) = lower('Gestor ' || s.sigla || ' - ' || d.short_name)
                AND p.status <> 'DELETED'::gesint_types.status_enum
          )
    $sql$, target_schema);

    GET DIAGNOSTICS inserted = ROW_COUNT;
    RETURN inserted;
END;
$fn$;

SELECT public.gesint_audit_sync_table('acting_profile');
