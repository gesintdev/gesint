-- Gestao de Ponto: cada menu com permissao propria.
-- Antes Controle de ponto, Solicitacoes de ajuste, Agenda de ausencias, Status dos colaboradores e
-- Preferencias de ponto usavam todos attendance:*; no cadastro de perfil marcar um marcava os outros.
--   attendancerequest  -> Solicitacoes de ajuste (consultar / aprovar e recusar)
--   absencecalendar    -> Agenda de ausencias (consultar)
--   attendancestatus   -> Status dos colaboradores (consultar / exportar)
--   attendancesettings -> Preferencias de ponto (consultar / editar)
-- attendance:* continua sendo o Controle de ponto (marcacoes).

INSERT INTO public.permission (id, authority, module, description, code) VALUES
    ('5c000000-0000-0000-0000-000000000001', 'attendancerequest:read', 'attendancerequest', 'Consultar solicitações de ajuste de ponto', 10091),
    ('5c000000-0000-0000-0000-000000000002', 'attendancerequest:write', 'attendancerequest', 'Aprovar e recusar solicitações de ajuste de ponto', 10092),
    ('5c000000-0000-0000-0000-000000000003', 'absencecalendar:read', 'absencecalendar', 'Consultar a agenda de ausências', 10093),
    ('5c000000-0000-0000-0000-000000000004', 'attendancestatus:read', 'attendancestatus', 'Consultar o status dos colaboradores no ponto', 10094),
    ('5c000000-0000-0000-0000-000000000005', 'attendancestatus:export', 'attendancestatus', 'Exportar o status dos colaboradores no ponto', 10095),
    ('5c000000-0000-0000-0000-000000000006', 'attendancesettings:read', 'attendancesettings', 'Consultar as preferências de ponto', 10096),
    ('5c000000-0000-0000-0000-000000000007', 'attendancesettings:write', 'attendancesettings', 'Editar as preferências de ponto e rodar a verificação de pendências', 10097)
ON CONFLICT DO NOTHING;

-- Quem ja tinha a permissao antiga continua com o mesmo acesso: (authority antiga -> nova).
INSERT INTO public.role_permission (role_id, permission_id)
SELECT DISTINCT rp.role_id, np.id
FROM public.role_permission rp
JOIN public.permission op ON op.id = rp.permission_id
JOIN (VALUES ('attendance:read', 'attendancerequest:read'), ('attendance:write', 'attendancerequest:write'), ('attendance:read', 'absencecalendar:read'), ('attendance:read', 'attendancestatus:read'), ('attendance:export', 'attendancestatus:export'), ('attendance:read', 'attendancesettings:read'), ('attendance:write', 'attendancesettings:write')) AS m(old_authority, new_authority)
    ON m.old_authority = op.authority
JOIN public.permission np ON np.authority = m.new_authority
WHERE NOT EXISTS (
    SELECT 1 FROM public.role_permission x WHERE x.role_id = rp.role_id AND x.permission_id = np.id);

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
             WHERE p.module IN (''attendancerequest'', ''absencecalendar'', ''attendancestatus'', ''attendancesettings'')
             ON CONFLICT DO NOTHING',
            tenant_schema);

        IF to_regclass(format('%I.role_permission', tenant_schema)) IS NOT NULL THEN
            EXECUTE format(
                'INSERT INTO %I.role_permission (role_id, permission_id)
                 SELECT DISTINCT rp.role_id, np.id
                 FROM %I.role_permission rp
                 JOIN %I.permission op ON op.id = rp.permission_id
                 JOIN (VALUES (''attendance:read'', ''attendancerequest:read''), (''attendance:write'', ''attendancerequest:write''), (''attendance:read'', ''absencecalendar:read''), (''attendance:read'', ''attendancestatus:read''), (''attendance:export'', ''attendancestatus:export''), (''attendance:read'', ''attendancesettings:read''), (''attendance:write'', ''attendancesettings:write'')) AS m(old_authority, new_authority)
                   ON m.old_authority = op.authority
                 JOIN %I.permission np ON np.authority = m.new_authority
                 WHERE NOT EXISTS (
                     SELECT 1 FROM %I.role_permission x WHERE x.role_id = rp.role_id AND x.permission_id = np.id)',
                tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema);
        END IF;
    END LOOP;
END
$$;
