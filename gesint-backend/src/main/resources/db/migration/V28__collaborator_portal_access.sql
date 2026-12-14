-- Portal do Colaborador: acesso do colaborador (primeiro acesso com código, login com CPF + PIN).
-- Conta isolada de app_user e de candidate_account; uma conta por colaborador.
-- Plano: docs/analise/plano-portal-do-colaborador-2026-12-11.md (fase 1).
CREATE TABLE IF NOT EXISTS public.collaborator_portal_account (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code integer NOT NULL,
    status gesint_types.status_enum DEFAULT 'ACTIVE'::gesint_types.status_enum NOT NULL,
    collaborator_id uuid NOT NULL,
    pin_hash character varying(100),
    pin_set_at timestamp with time zone,
    failed_attempts integer DEFAULT 0 NOT NULL,
    lock_level integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    last_login_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone,
    CONSTRAINT collaborator_portal_account_pkey PRIMARY KEY (id),
    CONSTRAINT collaborator_portal_account_collaborator_id_fkey
        FOREIGN KEY (collaborator_id) REFERENCES public.collaborator(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_collaborator_portal_account_code
    ON public.collaborator_portal_account USING btree (code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_collaborator_portal_account_collaborator
    ON public.collaborator_portal_account USING btree (collaborator_id)
    WHERE (status <> 'DELETED'::gesint_types.status_enum);

CREATE TABLE IF NOT EXISTS public.collaborator_portal_session (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code integer NOT NULL,
    status gesint_types.status_enum DEFAULT 'ACTIVE'::gesint_types.status_enum NOT NULL,
    account_id uuid NOT NULL,
    device_label character varying(120),
    refresh_jti character varying(64) NOT NULL,
    last_used_at timestamp with time zone NOT NULL,
    last_ip character varying(64),
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    revoked_reason character varying(30),
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone,
    CONSTRAINT collaborator_portal_session_pkey PRIMARY KEY (id),
    CONSTRAINT collaborator_portal_session_account_id_fkey
        FOREIGN KEY (account_id) REFERENCES public.collaborator_portal_account(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_collaborator_portal_session_code
    ON public.collaborator_portal_session USING btree (code);
CREATE INDEX IF NOT EXISTS idx_collaborator_portal_session_account
    ON public.collaborator_portal_session USING btree (account_id);

-- Login por CPF: o CPF pode estar gravado com máscara, a busca compara só os dígitos.
CREATE INDEX IF NOT EXISTS idx_collaborator_cpf_digits
    ON public.collaborator USING btree ((regexp_replace(cpf, '\D', '', 'g')))
    WHERE (status <> 'DELETED'::gesint_types.status_enum);

DO $$
DECLARE
    tenant_schema TEXT;
BEGIN
    FOR tenant_schema IN
        SELECT n.nspname
        FROM pg_namespace n
        WHERE n.nspname NOT IN ('public', 'admin', 'site', 'gesint_types', 'information_schema')
          AND n.nspname NOT LIKE 'pg\_%' ESCAPE '\'
          AND to_regclass(format('%I.collaborator', n.nspname)) IS NOT NULL
        ORDER BY 1
    LOOP
        IF to_regclass(format('%I.collaborator_portal_account', tenant_schema)) IS NULL THEN
            EXECUTE format(
                'CREATE TABLE %I.collaborator_portal_account
                     (LIKE public.collaborator_portal_account INCLUDING ALL)',
                tenant_schema);
            EXECUTE format(
                'ALTER TABLE %I.collaborator_portal_account
                     ADD CONSTRAINT collaborator_portal_account_collaborator_id_fkey
                     FOREIGN KEY (collaborator_id) REFERENCES %I.collaborator(id)',
                tenant_schema, tenant_schema);
        END IF;
        IF to_regclass(format('%I.collaborator_portal_session', tenant_schema)) IS NULL THEN
            EXECUTE format(
                'CREATE TABLE %I.collaborator_portal_session
                     (LIKE public.collaborator_portal_session INCLUDING ALL)',
                tenant_schema);
            EXECUTE format(
                'ALTER TABLE %I.collaborator_portal_session
                     ADD CONSTRAINT collaborator_portal_session_account_id_fkey
                     FOREIGN KEY (account_id) REFERENCES %I.collaborator_portal_account(id)',
                tenant_schema, tenant_schema);
        END IF;
        EXECUTE format(
            'CREATE INDEX IF NOT EXISTS idx_collaborator_cpf_digits
                 ON %I.collaborator USING btree ((regexp_replace(cpf, %L, %L, %L)))
                 WHERE (status <> %L::gesint_types.status_enum)',
            tenant_schema, '\D', '', 'g', 'DELETED');
    END LOOP;
END
$$;

SELECT public.gesint_audit_sync_table('collaborator_portal_account');
