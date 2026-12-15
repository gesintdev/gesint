-- Bloqueio e inativacao do cliente com motivo e vigencia.
-- Cada acao (BLOCK, UNBLOCK, INACTIVATE, ACTIVATE) e um evento. Em cada eixo vale o ultimo evento
-- registrado cuja vigencia cobre o dia (start_date <= hoje <= end_date, fim opcional e inclusivo).
-- Sem evento vigente, o cliente esta liberado e ativo. A view admin.client_access_state e a fonte
-- unica desse estado para o Client (gesint-backend), o site e o proprio Admin.

CREATE TABLE IF NOT EXISTS admin.client_status_event (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    status gesint_types.status_enum DEFAULT 'ACTIVE'::gesint_types.status_enum NOT NULL,
    code integer NOT NULL,
    client_id uuid NOT NULL,
    action character varying(16) NOT NULL,
    reason text NOT NULL,
    start_date date NOT NULL,
    end_date date,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone,
    CONSTRAINT client_status_event_pkey PRIMARY KEY (id),
    CONSTRAINT client_status_event_client_id_fkey FOREIGN KEY (client_id) REFERENCES admin.client(id),
    CONSTRAINT ck_client_status_event_action
        CHECK (action IN ('BLOCK', 'UNBLOCK', 'INACTIVATE', 'ACTIVATE')),
    CONSTRAINT ck_client_status_event_period CHECK (end_date IS NULL OR end_date >= start_date)
);

COMMENT ON TABLE admin.client_status_event IS
    'Historico de bloqueio/inativacao do cliente (motivo, inicio e fim opcional). Estado vigente em admin.client_access_state.';

CREATE INDEX IF NOT EXISTS idx_client_status_event_client
    ON admin.client_status_event USING btree (client_id, created_at DESC);

-- Clientes que ja estavam inativos pelo status viram um evento de inativacao.
-- Daqui em diante admin.client.status guarda so ACTIVE/DELETED; inativo vem do evento.
INSERT INTO admin.client_status_event (status, code, client_id, action, reason, start_date, created_at)
SELECT 'ACTIVE',
       COALESCE((SELECT MAX(code) FROM admin.client_status_event), 0)
           + row_number() OVER (ORDER BY c.created_at),
       c.id,
       'INACTIVATE',
       'Cliente ja estava inativo antes do controle de bloqueio e inativacao.',
       (COALESCE(c.updated_at, c.created_at) AT TIME ZONE 'America/Sao_Paulo')::date,
       now()
FROM admin.client c
WHERE c.status = 'INACTIVE'::gesint_types.status_enum
  AND NOT EXISTS (SELECT 1 FROM admin.client_status_event e WHERE e.client_id = c.id);

UPDATE admin.client
SET status = 'ACTIVE'::gesint_types.status_enum
WHERE status = 'INACTIVE'::gesint_types.status_enum;

CREATE OR REPLACE VIEW admin.client_access_state AS
WITH today AS (
    SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS day
)
SELECT c.id AS client_id,
       COALESCE(blk.action = 'BLOCK', false) AS blocked,
       CASE WHEN blk.action = 'BLOCK' THEN blk.reason END AS block_reason,
       CASE WHEN blk.action = 'BLOCK' THEN blk.end_date END AS block_end_date,
       COALESCE(ina.action = 'INACTIVATE', false) AS inactive,
       CASE WHEN ina.action = 'INACTIVATE' THEN ina.reason END AS inactive_reason,
       CASE WHEN ina.action = 'INACTIVATE' THEN ina.end_date END AS inactive_end_date
FROM admin.client c
CROSS JOIN today t
LEFT JOIN LATERAL (
    SELECT e.action, e.reason, e.end_date
    FROM admin.client_status_event e
    WHERE e.client_id = c.id
      AND e.status <> 'DELETED'::gesint_types.status_enum
      AND e.action IN ('BLOCK', 'UNBLOCK')
      AND e.start_date <= t.day
      AND (e.end_date IS NULL OR e.end_date >= t.day)
    ORDER BY e.created_at DESC, e.code DESC
    LIMIT 1
) blk ON TRUE
LEFT JOIN LATERAL (
    SELECT e.action, e.reason, e.end_date
    FROM admin.client_status_event e
    WHERE e.client_id = c.id
      AND e.status <> 'DELETED'::gesint_types.status_enum
      AND e.action IN ('INACTIVATE', 'ACTIVATE')
      AND e.start_date <= t.day
      AND (e.end_date IS NULL OR e.end_date >= t.day)
    ORDER BY e.created_at DESC, e.code DESC
    LIMIT 1
) ina ON TRUE
WHERE c.status <> 'DELETED'::gesint_types.status_enum;

COMMENT ON VIEW admin.client_access_state IS
    'Estado vigente hoje (America/Sao_Paulo) de bloqueio e inativacao por cliente. Lido pelo Client, site e Admin.';
