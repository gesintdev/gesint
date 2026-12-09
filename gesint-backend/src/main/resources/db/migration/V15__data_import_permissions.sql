-- Importacao Excel ganha permissao propria (modulo dataimport, sistema CFG).
-- Antes o menu dependia de department/jobposition/admission: no cadastro de perfil ele nao era
-- um menu independente e marcar "Processo de Admissao" tambem liberava a importacao.
-- Enviar planilha continua exigindo a permissao de escrita do cadastro importado (anti-escalada).

INSERT INTO public.permission (id, authority, module, description, code) VALUES
    ('5b000000-0000-0000-0000-000000000001', 'dataimport:read', 'dataimport', 'Acessar a importação Excel e acompanhar as importações', 10089),
    ('5b000000-0000-0000-0000-000000000002', 'dataimport:write', 'dataimport', 'Baixar modelos e enviar planilhas para importação', 10090)
ON CONFLICT DO NOTHING;

-- Administrador global com permissoes explicitas (mesmo criterio da V12).
INSERT INTO public.role_permission (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000001'::uuid, p.id
FROM public.permission p
WHERE p.module = 'dataimport'
  AND EXISTS (SELECT 1 FROM public.role r WHERE r.id = '00000000-0000-0000-0000-000000000001')
  AND NOT EXISTS (
      SELECT 1 FROM public.role_permission rp
      WHERE rp.role_id = '00000000-0000-0000-0000-000000000001' AND rp.permission_id = p.id);

-- Perfis CFG customizados que ja viam a importacao (tinham admission:write) continuam vendo.
INSERT INTO public.role_permission (role_id, permission_id)
SELECT DISTINCT r.id, p.id
FROM public.role r
JOIN public.role_permission grp ON grp.role_id = r.id
JOIN public.permission gp ON gp.id = grp.permission_id AND gp.authority = 'admission:write'
JOIN public.permission p ON p.module = 'dataimport'
WHERE r.system = 'CFG'
  AND r.role_type = 'CUSTOM'
  AND NOT EXISTS (
      SELECT 1 FROM public.role_permission rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);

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
             WHERE p.module = ''dataimport''
             ON CONFLICT DO NOTHING',
            tenant_schema);

        IF to_regclass(format('%I.role', tenant_schema)) IS NOT NULL
           AND to_regclass(format('%I.role_permission', tenant_schema)) IS NOT NULL THEN
            EXECUTE format(
                'INSERT INTO %I.role_permission (role_id, permission_id)
                 SELECT ''00000000-0000-0000-0000-000000000001''::uuid, p.id
                 FROM %I.permission p
                 WHERE p.module = ''dataimport''
                   AND EXISTS (SELECT 1 FROM %I.role r WHERE r.id = ''00000000-0000-0000-0000-000000000001'')
                   AND NOT EXISTS (
                       SELECT 1 FROM %I.role_permission rp
                       WHERE rp.role_id = ''00000000-0000-0000-0000-000000000001'' AND rp.permission_id = p.id)',
                tenant_schema, tenant_schema, tenant_schema, tenant_schema);

            EXECUTE format(
                'INSERT INTO %I.role_permission (role_id, permission_id)
                 SELECT DISTINCT r.id, p.id
                 FROM %I.role r
                 JOIN %I.role_permission grp ON grp.role_id = r.id
                 JOIN %I.permission gp ON gp.id = grp.permission_id AND gp.authority = ''admission:write''
                 JOIN %I.permission p ON p.module = ''dataimport''
                 WHERE r.system = ''CFG''
                   AND r.role_type = ''CUSTOM''
                   AND NOT EXISTS (
                       SELECT 1 FROM %I.role_permission rp WHERE rp.role_id = r.id AND rp.permission_id = p.id)',
                tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema);
        END IF;
    END LOOP;
END
$$;
