-- O seed anterior so gravava empresa marcada como matriz ou com parent_id.
-- Estabelecimento sem essa marca ficava de fora, e a tela da filial aberta vinha vazia.
-- Cada company ativa recebe o conjunto. Sem company, o catalogo fica com company_id nulo.

CREATE OR REPLACE FUNCTION public.gesint_seed_acting_profile_presets(target_schema text)
RETURNS integer
LANGUAGE plpgsql
AS $fn$
DECLARE
    inserted integer := 0;
    moved integer := 0;
    batch integer := 0;
    has_headquarters boolean := false;
BEGIN
    IF target_schema IS NULL OR target_schema !~ '^[A-Za-z_][A-Za-z0-9_]*$' THEN
        RAISE EXCEPTION 'gesint_seed_acting_profile_presets: schema invalido';
    END IF;

    IF to_regclass(format('%I.company', target_schema)) IS NULL
       OR to_regclass(format('%I.acting_profile', target_schema)) IS NULL THEN
        RETURN 0;
    END IF;

    EXECUTE format(
        'ALTER TABLE %I.acting_profile ADD COLUMN IF NOT EXISTS company_id uuid',
        target_schema);
    EXECUTE format(
        'ALTER TABLE %I.acting_profile ADD COLUMN IF NOT EXISTS preset boolean NOT NULL DEFAULT false',
        target_schema);

    IF EXISTS (
        SELECT 1
        FROM pg_indexes
        WHERE schemaname = target_schema
          AND indexname = 'uq_acting_profile_name_system_active'
          AND indexdef NOT ILIKE '%company_id%'
    ) THEN
        EXECUTE format(
            'DROP INDEX %I.uq_acting_profile_name_system_active',
            target_schema);
    END IF;

    EXECUTE format(
        'CREATE UNIQUE INDEX IF NOT EXISTS uq_acting_profile_name_system_active
            ON %I.acting_profile USING btree (
                lower((name)::text),
                system,
                COALESCE(company_id, ''00000000-0000-0000-0000-000000000000''::uuid))
            WHERE (status <> ''DELETED''::gesint_types.status_enum)',
        target_schema);

    EXECUTE format(
        'CREATE UNIQUE INDEX IF NOT EXISTS uq_acting_profile_preset_scope
            ON %I.acting_profile USING btree (company_id, system, data_scope)
            WHERE preset AND (status <> ''DELETED''::gesint_types.status_enum)',
        target_schema);

    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = target_schema
          AND table_name = 'company'
          AND column_name = 'is_headquarters'
    ) INTO has_headquarters;

    IF has_headquarters THEN
        EXECUTE format($sql$
            UPDATE %1$I.acting_profile p
            SET company_id = hq.id,
                updated_at = now()
            FROM %1$I.company hq
            WHERE hq.is_headquarters = true
              AND hq.status <> 'DELETED'::gesint_types.status_enum
              AND p.preset = true
              AND p.company_id IS NULL
              AND p.status <> 'DELETED'::gesint_types.status_enum
              AND NOT EXISTS (
                  SELECT 1
                  FROM %1$I.acting_profile other
                  WHERE other.company_id = hq.id
                    AND other.system = p.system
                    AND other.data_scope = p.data_scope
                    AND other.preset = true
                    AND other.status <> 'DELETED'::gesint_types.status_enum
              )
        $sql$, target_schema);
        GET DIAGNOSTICS moved = ROW_COUNT;
    END IF;

    EXECUTE format($sql$
        INSERT INTO %1$I.acting_profile (
            id, code, status, name, description, system, data_scope, company_id, preset, created_at
        )
        SELECT
            gen_random_uuid(),
            COALESCE((SELECT MAX(code) FROM %1$I.acting_profile), 0)
                + ROW_NUMBER() OVER (ORDER BY c.code, c.id, s.ord, d.ord),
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
            (2, 'DEPARTMENT', 'Departamento', 'Usa o departamento da admissão de quem recebe o perfil.'),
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
    GET DIAGNOSTICS batch = ROW_COUNT;
    inserted := inserted + batch;

    EXECUTE format($sql$
        INSERT INTO %1$I.acting_profile (
            id, code, status, name, description, system, data_scope, company_id, preset, created_at
        )
        SELECT
            gen_random_uuid(),
            COALESCE((SELECT MAX(code) FROM %1$I.acting_profile), 0)
                + ROW_NUMBER() OVER (ORDER BY s.ord, d.ord),
            'ACTIVE'::gesint_types.status_enum,
            'Gestor ' || s.sigla || ' - ' || d.short_name,
            d.description,
            s.system::gesint_types.system_scope_enum,
            d.scope::gesint_types.data_scope_enum,
            NULL,
            true,
            now()
        FROM (VALUES
            (1, 'DP', 'DP'),
            (2, 'RH', 'RH'),
            (3, 'CONTABILIDADE', 'CTB'),
            (4, 'PONTO', 'GP')
        ) AS s(ord, system, sigla)
        CROSS JOIN (VALUES
            (1, 'ALL', 'Filial', 'Vê todos os registros da filial.'),
            (2, 'DEPARTMENT', 'Departamento', 'Usa o departamento da admissão de quem recebe o perfil.'),
            (3, 'TEAM', 'Equipe', 'Equipe direta: colaboradores cujo gestor é o usuário vinculado.'),
            (4, 'ASSIGNED', 'Atribuídas', 'Restringe a registros atribuídos ao usuário.'),
            (5, 'SELF', 'Próprio', 'Apenas os próprios registros do colaborador.')
        ) AS d(ord, scope, short_name, description)
        WHERE NOT EXISTS (
            SELECT 1
            FROM %1$I.company c
            WHERE c.status <> 'DELETED'::gesint_types.status_enum
        )
          AND NOT EXISTS (
              SELECT 1
              FROM %1$I.acting_profile p
              WHERE p.company_id IS NULL
                AND p.system = s.system::gesint_types.system_scope_enum
                AND p.data_scope = d.scope::gesint_types.data_scope_enum
                AND p.preset = true
                AND p.status <> 'DELETED'::gesint_types.status_enum
          )
          AND NOT EXISTS (
              SELECT 1
              FROM %1$I.acting_profile p
              WHERE p.company_id IS NULL
                AND p.system = s.system::gesint_types.system_scope_enum
                AND lower(p.name) = lower('Gestor ' || s.sigla || ' - ' || d.short_name)
                AND p.status <> 'DELETED'::gesint_types.status_enum
          )
    $sql$, target_schema);
    GET DIAGNOSTICS batch = ROW_COUNT;

    EXECUTE format($sql$
        UPDATE %1$I.acting_profile p
        SET status = 'DELETED'::gesint_types.status_enum,
            updated_at = now()
        WHERE p.preset = true
          AND p.company_id IS NULL
          AND p.status <> 'DELETED'::gesint_types.status_enum
          AND EXISTS (
              SELECT 1
              FROM %1$I.company c
              WHERE c.status <> 'DELETED'::gesint_types.status_enum
          )
    $sql$, target_schema);

    RETURN inserted + batch + moved;
END;
$fn$;
