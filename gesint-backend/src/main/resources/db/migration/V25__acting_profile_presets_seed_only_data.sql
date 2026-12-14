-- A funcao de seed so grava dados. Coluna e indice ficam com as migrations (V18, V20) e com o
-- sync de estrutura do Admin; a V24 alterava a tabela a cada chamada.
-- Cada estabelecimento ativo (matriz e filiais) recebe um perfil por sistema e abrangencia.
-- O catalogo sem filial deixado pela V22 passa para a matriz.

CREATE OR REPLACE FUNCTION public.gesint_seed_acting_profile_presets(target_schema text)
RETURNS integer
LANGUAGE plpgsql
AS $fn$
DECLARE
    moved integer := 0;
    inserted integer := 0;
BEGIN
    IF target_schema IS NULL OR target_schema !~ '^[A-Za-z_][A-Za-z0-9_]*$' THEN
        RAISE EXCEPTION 'gesint_seed_acting_profile_presets: schema invalido';
    END IF;

    IF to_regclass(format('%I.company', target_schema)) IS NULL
       OR to_regclass(format('%I.acting_profile', target_schema)) IS NULL
       OR NOT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = target_schema
              AND table_name = 'acting_profile'
              AND column_name = 'preset'
       ) THEN
        RETURN 0;
    END IF;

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

    EXECUTE format($sql$
        INSERT INTO %1$I.acting_profile (
            id, code, status, name, description, system, data_scope, company_id, preset, created_at
        )
        SELECT
            gen_random_uuid(),
            COALESCE((SELECT MAX(code) FROM %1$I.acting_profile), 0)
                + ROW_NUMBER() OVER (ORDER BY c.is_headquarters DESC, c.code, c.id, s.ord, d.ord),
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
                AND p.status <> 'DELETED'::gesint_types.status_enum
                AND (
                    (p.preset = true AND p.data_scope = d.scope::gesint_types.data_scope_enum)
                    OR lower(p.name) = lower('Gestor ' || s.sigla || ' - ' || d.short_name)
                )
          )
    $sql$, target_schema);
    GET DIAGNOSTICS inserted = ROW_COUNT;

    RETURN moved + inserted;
END;
$fn$;

-- Completa o catalogo de public e de cada schema de cliente ja existente. Um schema com problema
-- fica registrado no aviso e nao impede a subida; o Admin repete o seed no proximo sync.
DO $$
DECLARE
    target TEXT;
BEGIN
    FOR target IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('admin', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.company', n.nspname)) IS NOT NULL
          AND to_regclass(format('%I.acting_profile', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        BEGIN
            PERFORM public.gesint_seed_acting_profile_presets(target);
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'Perfis de atuacao nao semeados em %: %', target, SQLERRM;
        END;
    END LOOP;
END
$$;
