-- Each profile menu gets its own permission module, so ticking one menu never ticks another.
--   developmentplanconfig (6 PDI menus) -> competency, proficiencylevel, developmenttrack,
--                                          developmentactiontemplate, evidencetype, developmentplanorigin
--   occupationalexam (Clinicas medicas / Medicos ocupacionais) -> medicalclinic, occupationalphysician
--   DP / RH Relatorios (no permission of their own) -> dpreport, rhreport
-- Reading the registers stays open to the screens that use them as pickers (exams, PDI, job position).
-- Profiles keep today's access: every old grant is copied to the matching new permission.

INSERT INTO public.permission (id, authority, module, description, code) VALUES
    ('5d000000-0000-0000-0000-000000000001', 'competency:read', 'competency', 'Consultar competências de PDI', 10098),
    ('5d000000-0000-0000-0000-000000000002', 'competency:write', 'competency', 'Cadastrar e editar competências de PDI', 10099),
    ('5d000000-0000-0000-0000-000000000003', 'competency:delete', 'competency', 'Excluir competências de PDI', 10100),
    ('5d000000-0000-0000-0000-000000000004', 'proficiencylevel:read', 'proficiencylevel', 'Consultar níveis de proficiência', 10101),
    ('5d000000-0000-0000-0000-000000000005', 'proficiencylevel:write', 'proficiencylevel', 'Cadastrar e editar níveis de proficiência', 10102),
    ('5d000000-0000-0000-0000-000000000006', 'proficiencylevel:delete', 'proficiencylevel', 'Excluir níveis de proficiência', 10103),
    ('5d000000-0000-0000-0000-000000000007', 'developmenttrack:read', 'developmenttrack', 'Consultar trilhas de desenvolvimento', 10104),
    ('5d000000-0000-0000-0000-000000000008', 'developmenttrack:write', 'developmenttrack', 'Cadastrar e editar trilhas de desenvolvimento', 10105),
    ('5d000000-0000-0000-0000-000000000009', 'developmenttrack:delete', 'developmenttrack', 'Excluir trilhas de desenvolvimento', 10106),
    ('5d000000-0000-0000-0000-000000000010', 'developmentactiontemplate:read', 'developmentactiontemplate', 'Consultar modelos de ação de PDI', 10107),
    ('5d000000-0000-0000-0000-000000000011', 'developmentactiontemplate:write', 'developmentactiontemplate', 'Cadastrar e editar modelos de ação de PDI', 10108),
    ('5d000000-0000-0000-0000-000000000012', 'developmentactiontemplate:delete', 'developmentactiontemplate', 'Excluir modelos de ação de PDI', 10109),
    ('5d000000-0000-0000-0000-000000000013', 'evidencetype:read', 'evidencetype', 'Consultar tipos de evidência', 10110),
    ('5d000000-0000-0000-0000-000000000014', 'evidencetype:write', 'evidencetype', 'Cadastrar e editar tipos de evidência', 10111),
    ('5d000000-0000-0000-0000-000000000015', 'evidencetype:delete', 'evidencetype', 'Excluir tipos de evidência', 10112),
    ('5d000000-0000-0000-0000-000000000016', 'developmentplanorigin:read', 'developmentplanorigin', 'Consultar origens de PDI', 10113),
    ('5d000000-0000-0000-0000-000000000017', 'developmentplanorigin:write', 'developmentplanorigin', 'Cadastrar e editar origens de PDI', 10114),
    ('5d000000-0000-0000-0000-000000000018', 'developmentplanorigin:delete', 'developmentplanorigin', 'Excluir origens de PDI', 10115),
    ('5d000000-0000-0000-0000-000000000019', 'medicalclinic:read', 'medicalclinic', 'Consultar clínicas médicas', 10116),
    ('5d000000-0000-0000-0000-000000000020', 'medicalclinic:write', 'medicalclinic', 'Cadastrar e editar clínicas médicas', 10117),
    ('5d000000-0000-0000-0000-000000000021', 'medicalclinic:delete', 'medicalclinic', 'Excluir clínicas médicas', 10118),
    ('5d000000-0000-0000-0000-000000000022', 'occupationalphysician:read', 'occupationalphysician', 'Consultar médicos ocupacionais', 10119),
    ('5d000000-0000-0000-0000-000000000023', 'occupationalphysician:write', 'occupationalphysician', 'Cadastrar e editar médicos ocupacionais', 10120),
    ('5d000000-0000-0000-0000-000000000024', 'occupationalphysician:delete', 'occupationalphysician', 'Excluir médicos ocupacionais', 10121),
    ('5d000000-0000-0000-0000-000000000025', 'dpreport:read', 'dpreport', 'Acessar os relatórios do Departamento Pessoal', 10122),
    ('5d000000-0000-0000-0000-000000000026', 'rhreport:read', 'rhreport', 'Acessar os relatórios de Recursos Humanos', 10123)
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permission (role_id, permission_id)
SELECT DISTINCT rp.role_id, np.id
FROM public.role_permission rp
JOIN public.permission op ON op.id = rp.permission_id
JOIN (VALUES ('developmentplanconfig:read', 'competency:read'),
          ('developmentplanconfig:write', 'competency:write'),
          ('developmentplanconfig:delete', 'competency:delete'),
          ('developmentplanconfig:read', 'proficiencylevel:read'),
          ('developmentplanconfig:write', 'proficiencylevel:write'),
          ('developmentplanconfig:delete', 'proficiencylevel:delete'),
          ('developmentplanconfig:read', 'developmenttrack:read'),
          ('developmentplanconfig:write', 'developmenttrack:write'),
          ('developmentplanconfig:delete', 'developmenttrack:delete'),
          ('developmentplanconfig:read', 'developmentactiontemplate:read'),
          ('developmentplanconfig:write', 'developmentactiontemplate:write'),
          ('developmentplanconfig:delete', 'developmentactiontemplate:delete'),
          ('developmentplanconfig:read', 'evidencetype:read'),
          ('developmentplanconfig:write', 'evidencetype:write'),
          ('developmentplanconfig:delete', 'evidencetype:delete'),
          ('developmentplanconfig:read', 'developmentplanorigin:read'),
          ('developmentplanconfig:write', 'developmentplanorigin:write'),
          ('developmentplanconfig:delete', 'developmentplanorigin:delete'),
          ('occupationalexam:read', 'medicalclinic:read'),
          ('occupationalexam:write', 'medicalclinic:write'),
          ('occupationalexam:delete', 'medicalclinic:delete'),
          ('occupationalexam:read', 'occupationalphysician:read'),
          ('occupationalexam:write', 'occupationalphysician:write'),
          ('occupationalexam:delete', 'occupationalphysician:delete')) AS m(old_authority, new_authority)
  ON m.old_authority = op.authority
JOIN public.permission np ON np.authority = m.new_authority
WHERE NOT EXISTS (SELECT 1 FROM public.role_permission x WHERE x.role_id = rp.role_id AND x.permission_id = np.id);

INSERT INTO public.role_permission (role_id, permission_id)
SELECT DISTINCT r.id, np.id
FROM public.role r
JOIN public.role_permission rp ON rp.role_id = r.id
JOIN public.permission op ON op.id = rp.permission_id
JOIN (VALUES ('DP', 'collaborator:export', 'dpreport:read'), ('DP', 'attendance:read', 'dpreport:read'),
             ('DP', 'leave:export', 'dpreport:read'), ('DP', 'occupationalexam:read', 'dpreport:read'),
             ('RH', 'admission:export', 'rhreport:read'), ('RH', 'developmentplan:read', 'rhreport:read'), ('RH', 'leave:export', 'rhreport:read'))
     AS g(system, old_authority, new_authority)
  ON g.old_authority = op.authority AND g.system = r.system::text
JOIN public.permission np ON np.authority = g.new_authority
WHERE NOT EXISTS (SELECT 1 FROM public.role_permission x WHERE x.role_id = r.id AND x.permission_id = np.id);

INSERT INTO public.role_permission (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000001'::uuid, p.id
FROM public.permission p
WHERE p.module IN ('competency', 'proficiencylevel', 'developmenttrack', 'developmentactiontemplate', 'evidencetype', 'developmentplanorigin', 'medicalclinic', 'occupationalphysician', 'dpreport', 'rhreport')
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
             WHERE p.module IN (''competency'', ''proficiencylevel'', ''developmenttrack'', ''developmentactiontemplate'', ''evidencetype'', ''developmentplanorigin'', ''medicalclinic'', ''occupationalphysician'', ''dpreport'', ''rhreport'')
             ON CONFLICT DO NOTHING',
            tenant_schema);

        IF to_regclass(format('%I.role', tenant_schema)) IS NOT NULL
           AND to_regclass(format('%I.role_permission', tenant_schema)) IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO %I.role_permission (role_id, permission_id)
             SELECT DISTINCT rp.role_id, np.id
             FROM %I.role_permission rp
             JOIN %I.permission op ON op.id = rp.permission_id
             JOIN (VALUES (''developmentplanconfig:read'', ''competency:read''),
                       (''developmentplanconfig:write'', ''competency:write''),
                       (''developmentplanconfig:delete'', ''competency:delete''),
                       (''developmentplanconfig:read'', ''proficiencylevel:read''),
                       (''developmentplanconfig:write'', ''proficiencylevel:write''),
                       (''developmentplanconfig:delete'', ''proficiencylevel:delete''),
                       (''developmentplanconfig:read'', ''developmenttrack:read''),
                       (''developmentplanconfig:write'', ''developmenttrack:write''),
                       (''developmentplanconfig:delete'', ''developmenttrack:delete''),
                       (''developmentplanconfig:read'', ''developmentactiontemplate:read''),
                       (''developmentplanconfig:write'', ''developmentactiontemplate:write''),
                       (''developmentplanconfig:delete'', ''developmentactiontemplate:delete''),
                       (''developmentplanconfig:read'', ''evidencetype:read''),
                       (''developmentplanconfig:write'', ''evidencetype:write''),
                       (''developmentplanconfig:delete'', ''evidencetype:delete''),
                       (''developmentplanconfig:read'', ''developmentplanorigin:read''),
                       (''developmentplanconfig:write'', ''developmentplanorigin:write''),
                       (''developmentplanconfig:delete'', ''developmentplanorigin:delete''),
                       (''occupationalexam:read'', ''medicalclinic:read''),
                       (''occupationalexam:write'', ''medicalclinic:write''),
                       (''occupationalexam:delete'', ''medicalclinic:delete''),
                       (''occupationalexam:read'', ''occupationalphysician:read''),
                       (''occupationalexam:write'', ''occupationalphysician:write''),
                       (''occupationalexam:delete'', ''occupationalphysician:delete'')) AS m(old_authority, new_authority)
               ON m.old_authority = op.authority
             JOIN %I.permission np ON np.authority = m.new_authority
             WHERE NOT EXISTS (SELECT 1 FROM %I.role_permission x WHERE x.role_id = rp.role_id AND x.permission_id = np.id)',
            tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema);

        EXECUTE format(
            'INSERT INTO %I.role_permission (role_id, permission_id)
             SELECT DISTINCT r.id, np.id
             FROM %I.role r
             JOIN %I.role_permission rp ON rp.role_id = r.id
             JOIN %I.permission op ON op.id = rp.permission_id
             JOIN (VALUES (''DP'', ''collaborator:export'', ''dpreport:read''), (''DP'', ''attendance:read'', ''dpreport:read''),
                          (''DP'', ''leave:export'', ''dpreport:read''), (''DP'', ''occupationalexam:read'', ''dpreport:read''),
                          (''RH'', ''admission:export'', ''rhreport:read''), (''RH'', ''developmentplan:read'', ''rhreport:read''), (''RH'', ''leave:export'', ''rhreport:read''))
                  AS g(system, old_authority, new_authority)
               ON g.old_authority = op.authority AND g.system = r.system::text
             JOIN %I.permission np ON np.authority = g.new_authority
             WHERE NOT EXISTS (SELECT 1 FROM %I.role_permission x WHERE x.role_id = r.id AND x.permission_id = np.id)',
            tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema, tenant_schema);

        EXECUTE format(
            'INSERT INTO %I.role_permission (role_id, permission_id)
             SELECT ''00000000-0000-0000-0000-000000000001''::uuid, p.id
             FROM %I.permission p
             WHERE p.module IN (''competency'', ''proficiencylevel'', ''developmenttrack'', ''developmentactiontemplate'', ''evidencetype'', ''developmentplanorigin'', ''medicalclinic'', ''occupationalphysician'', ''dpreport'', ''rhreport'')
               AND EXISTS (SELECT 1 FROM %I.role r WHERE r.id = ''00000000-0000-0000-0000-000000000001'')
               AND NOT EXISTS (SELECT 1 FROM %I.role_permission x
                               WHERE x.role_id = ''00000000-0000-0000-0000-000000000001'' AND x.permission_id = p.id)',
            tenant_schema, tenant_schema, tenant_schema, tenant_schema);
        END IF;
    END LOOP;
END
$$;
