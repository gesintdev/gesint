-- Gestao de Ponto > Relatorios: central de relatorios PDF do GP (espelhos em lote, banco de horas,
-- horas extras, absenteismo, conformidade CLT...). A permissao abre o menu; cada relatorio ainda
-- exige a permissao dos dados que mostra (attendance:read, hourbank:read, timesheet:export...).
-- Perfis que ja enxergam algum relatorio/consulta do ponto recebem a nova permissao.

INSERT INTO public.permission (id, authority, module, description, code) VALUES
    ('5e000000-0000-0000-0000-000000000001', 'gpreport:read', 'gpreport', 'Acessar os relatórios da Gestão de Ponto', 10124)
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permission (role_id, permission_id)
SELECT DISTINCT rp.role_id, np.id
FROM public.role_permission rp
JOIN public.permission op ON op.id = rp.permission_id
JOIN public.permission np ON np.authority = 'gpreport:read'
WHERE op.authority IN ('attendancestatus:read', 'timesheet:read', 'hourbank:read')
  AND NOT EXISTS (SELECT 1 FROM public.role_permission x WHERE x.role_id = rp.role_id AND x.permission_id = np.id);

INSERT INTO public.role_permission (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000001'::uuid, p.id
FROM public.permission p
WHERE p.authority = 'gpreport:read'
  AND EXISTS (SELECT 1 FROM public.role r WHERE r.id = '00000000-0000-0000-0000-000000000001')
  AND NOT EXISTS (SELECT 1 FROM public.role_permission x
                  WHERE x.role_id = '00000000-0000-0000-0000-000000000001' AND x.permission_id = p.id);

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.permission', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        EXECUTE format(
            'INSERT INTO %I.permission (id, code, authority, module, description)
             SELECT p.id, p.code, p.authority, p.module, p.description
             FROM public.permission p
             WHERE p.module = ''gpreport''
             ON CONFLICT DO NOTHING',
            tenant_schema);

        IF to_regclass(format('%I.role', tenant_schema)) IS NOT NULL
           AND to_regclass(format('%I.role_permission', tenant_schema)) IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO %I.role_permission (role_id, permission_id)
             SELECT DISTINCT rp.role_id, np.id
             FROM %I.role_permission rp
             JOIN %I.permission op ON op.id = rp.permission_id
             JOIN %I.permission np ON np.authority = ''gpreport:read''
             WHERE op.authority IN (''attendancestatus:read'', ''timesheet:read'', ''hourbank:read'')
               AND NOT EXISTS (SELECT 1 FROM %I.role_permission x WHERE x.role_id = rp.role_id AND x.permission_id = np.id)',
            tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema);

        EXECUTE format(
            'INSERT INTO %I.role_permission (role_id, permission_id)
             SELECT ''00000000-0000-0000-0000-000000000001''::uuid, p.id
             FROM %I.permission p
             WHERE p.authority = ''gpreport:read''
               AND EXISTS (SELECT 1 FROM %I.role r WHERE r.id = ''00000000-0000-0000-0000-000000000001'')
               AND NOT EXISTS (SELECT 1 FROM %I.role_permission x
                               WHERE x.role_id = ''00000000-0000-0000-0000-000000000001'' AND x.permission_id = p.id)',
            tenant_schema, tenant_schema, tenant_schema, tenant_schema);
        END IF;
    END LOOP;
END
$$;
