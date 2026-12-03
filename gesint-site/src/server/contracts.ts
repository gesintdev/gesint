import "server-only";

import {getPool} from "@/server/db";

type Tone = "success" | "warning" | "info" | "neutral";

export type HubContract = {
    id: string;
    systemName: string;
    moduleName: string | null;
    typeLabel: string | null;
    statusLabel: string;
    statusTone: Tone;
    period: string | null;
    agreedAmount: string | null;
    dueDay: string | null;
    withAi: boolean;
};

export type HubPlan = {
    code: string;
    billingLabel: string;
    billingTone: Tone;
    monthlyAmount: string | null;
    period: string | null;
};

export type HubContractGroup = {
    clientId: string;
    clientName: string;
    legalName: string | null;
    plan: HubPlan | null;
    contracts: HubContract[];
};

const BUYER = `
(
    EXISTS (
        SELECT 1
        FROM admin.client_contact ct
        WHERE ct.client_id = c.id
          AND ct.status = 'ACTIVE'
          AND ct.type = 'EMAIL'
          AND lower(btrim(ct.value)) = $1
    )
    OR EXISTS (
        SELECT 1
        FROM admin.client_user u
        WHERE u.client_id = c.id
          AND u.status = 'ACTIVE'
          AND lower(btrim(u.email)) = $1
    )
)`;

const PURCHASE = `
(
    EXISTS (
        SELECT 1
        FROM admin.client_subscription s
        WHERE s.client_id = c.id
          AND s.status <> 'DELETED'
    )
    OR EXISTS (
        SELECT 1
        FROM admin.client_contracted_system cs
        WHERE cs.client_id = c.id
          AND cs.status <> 'DELETED'
    )
)`;

const CONTRACT_TYPE: Record<string, string> = {
    MONTHLY: "Mensal",
    ANNUAL: "Anual",
};

const OPERATIONAL: Record<string, {label: string; tone: Tone}> = {
    ACTIVE: {label: "Ativo", tone: "success"},
    INACTIVE: {label: "Inativo", tone: "neutral"},
    PAUSED: {label: "Pausado", tone: "warning"},
    CANCELLED: {label: "Cancelado", tone: "neutral"},
};

const BILLING: Record<string, {label: string; tone: Tone}> = {
    ACTIVE: {label: "Em dia", tone: "success"},
    SUSPENDED: {label: "Suspenso", tone: "warning"},
    CANCELLED: {label: "Cancelado", tone: "neutral"},
};

type ClientRow = {id: string; name: string; legal_name: string | null};

type PlanRow = {
    client_id: string;
    plan_code: string;
    billing_status: string;
    monthly_amount: string | null;
    started_at: string | null;
    ends_at: string | null;
};

type ContractRow = {
    id: string;
    client_id: string;
    system_name: string;
    module_name: string | null;
    contract_type: string | null;
    operational_status: string;
    contract_date: string | null;
    end_date: string | null;
    agreed_amount: string | null;
    due_day: string | null;
    with_ai: boolean;
};

function money(value: string | null): string | null {
    if (value == null || value.trim() === "") return null;
    const amount = Number(value);
    if (!Number.isFinite(amount)) return null;
    return new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL"}).format(amount);
}

function period(start: string | null, end: string | null): string | null {
    if (start && end) return `${start} a ${end}`;
    if (start) return `A partir de ${start}`;
    if (end) return `Até ${end}`;
    return null;
}

function dueDay(value: string | null): string | null {
    if (!value) return null;
    return /^\d{1,2}$/.test(value) ? `Dia ${Number(value)}` : value;
}

/**
 * Comprador: o e-mail do hub e contato (EMAIL) ou usuario do cliente no Admin,
 * e esse cliente tem plano ou contrato que nao foi apagado.
 */
export async function buyerHasContracts(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    const result = await getPool().query<{buyer: boolean}>(
        `SELECT EXISTS (
             SELECT 1
             FROM admin.client c
             WHERE c.status = 'ACTIVE'
               AND ${BUYER}
               AND ${PURCHASE}
         ) AS buyer`,
        [normalized],
    );
    return result.rows[0]?.buyer === true;
}

export async function listBuyerContracts(email: string): Promise<HubContractGroup[]> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return [];
    const pool = getPool();
    const clients = await pool.query<ClientRow>(
        `SELECT c.id, c.name, c.legal_name
         FROM admin.client c
         WHERE c.status = 'ACTIVE'
           AND ${BUYER}
           AND ${PURCHASE}
         ORDER BY c.name`,
        [normalized],
    );
    if (clients.rows.length === 0) return [];

    const ids = clients.rows.map((row) => row.id);
    const [plans, contracts] = await Promise.all([
        pool.query<PlanRow>(
            `SELECT DISTINCT ON (s.client_id)
                    s.client_id,
                    s.plan_code,
                    s.billing_status,
                    s.monthly_amount::text AS monthly_amount,
                    to_char(s.started_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS started_at,
                    to_char(s.ends_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS ends_at
             FROM admin.client_subscription s
             WHERE s.client_id = ANY($1::uuid[])
               AND s.status <> 'DELETED'
             ORDER BY s.client_id,
                      CASE s.billing_status
                          WHEN 'ACTIVE' THEN 0
                          WHEN 'SUSPENDED' THEN 1
                          ELSE 2
                      END,
                      s.started_at DESC NULLS LAST`,
            [ids],
        ),
        pool.query<ContractRow>(
            `SELECT cs.id,
                    cs.client_id,
                    COALESCE(NULLIF(btrim(ps.name), ''), cs.name) AS system_name,
                    NULLIF(btrim(cs.module_name), '') AS module_name,
                    cs.contract_type,
                    cs.operational_status,
                    to_char(cs.contract_date, 'DD/MM/YYYY') AS contract_date,
                    to_char(cs.end_date, 'DD/MM/YYYY') AS end_date,
                    cs.agreed_amount::text AS agreed_amount,
                    NULLIF(btrim(cs.due_day), '') AS due_day,
                    cs.with_ai
             FROM admin.client_contracted_system cs
             LEFT JOIN admin.product_system ps ON ps.id = cs.product_system_id
             WHERE cs.client_id = ANY($1::uuid[])
               AND cs.status <> 'DELETED'
             ORDER BY cs.name`,
            [ids],
        ),
    ]);

    const planByClient = new Map(plans.rows.map((row) => [row.client_id, row]));
    const contractsByClient = new Map<string, ContractRow[]>();
    for (const row of contracts.rows) {
        const list = contractsByClient.get(row.client_id) ?? [];
        list.push(row);
        contractsByClient.set(row.client_id, list);
    }

    return clients.rows.map((client) => {
        const plan = planByClient.get(client.id);
        const billing = plan ? (BILLING[plan.billing_status] ?? {label: plan.billing_status, tone: "info" as const}) : null;
        return {
            clientId: client.id,
            clientName: client.name,
            legalName: client.legal_name && client.legal_name !== client.name ? client.legal_name : null,
            plan: plan
                ? {
                      code: plan.plan_code,
                      billingLabel: billing?.label ?? plan.billing_status,
                      billingTone: billing?.tone ?? "info",
                      monthlyAmount: money(plan.monthly_amount),
                      period: period(plan.started_at, plan.ends_at),
                  }
                : null,
            contracts: (contractsByClient.get(client.id) ?? []).map((row) => {
                const status = OPERATIONAL[row.operational_status] ?? {label: row.operational_status, tone: "info" as const};
                return {
                    id: row.id,
                    systemName: row.system_name,
                    moduleName: row.module_name && row.module_name !== row.system_name ? row.module_name : null,
                    typeLabel: row.contract_type ? (CONTRACT_TYPE[row.contract_type] ?? row.contract_type) : null,
                    statusLabel: status.label,
                    statusTone: status.tone,
                    period: period(row.contract_date, row.end_date),
                    agreedAmount: money(row.agreed_amount),
                    dueDay: dueDay(row.due_day),
                    withAi: row.with_ai,
                };
            }),
        };
    });
}
