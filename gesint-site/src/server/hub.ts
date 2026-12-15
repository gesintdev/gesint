import "server-only";

import {randomUUID} from "node:crypto";

import {ensureSchema, getPool} from "@/server/db";
import {hashPassword, verifyPassword} from "@/server/password";
import {isLocalTenantApp, localPublicLoginTarget, tenantLoginTarget} from "@/server/tenant-url";

import {isEmail} from "@/lib/fields";

const SCHEMA_NAME = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const SLUG = /^[a-z0-9][a-z0-9_-]{0,62}$/i;
const RESERVED_SLUGS = new Set(["www", "api", "admin", "app", "ponto", "public", "dev-public"]);
const NON_TENANT_SCHEMAS = new Set(["public", "admin", "site", "talent", "gesint_types"]);

export type HubUser = {
    id: string;
    name: string;
    email: string;
};

export type HubClient = {
    name: string;
    legalName: string | null;
    slug: string;
    host: string;
    href: string;
};

export class HubError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
    }
}

type RegisterInput = {
    name: string;
    email: string;
    password: string;
};

type LoginInput = {
    email: string;
    password: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
}

function readEmail(value: unknown): string {
    if (typeof value !== "string") return "";
    return value.trim().toLowerCase();
}

function readPassword(value: unknown): string {
    return typeof value === "string" ? value : "";
}

export function parseRegisterBody(value: unknown): RegisterInput {
    const body = asRecord(value);
    const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    const email = readEmail(body?.email);
    const password = readPassword(body?.password);
    const confirm = readPassword(body?.passwordConfirm);
    if (name.length < 2 || name.length > 200) {
        throw new HubError("Informe o seu nome.", 400);
    }
    if (!isEmail(email) || email.length > 200) {
        throw new HubError("Informe um e-mail válido.", 400);
    }
    if (password.length < 8 || password.length > 200) {
        throw new HubError("A senha precisa ter pelo menos 8 caracteres.", 400);
    }
    if (password !== confirm) {
        throw new HubError("A confirmação da senha não confere.", 400);
    }
    return {name, email, password};
}

export function parseLoginBody(value: unknown): LoginInput & {remember: boolean} {
    const body = asRecord(value);
    const email = readEmail(body?.email);
    const password = readPassword(body?.password);
    if (!isEmail(email) || password.length < 1 || password.length > 200) {
        throw new HubError("E-mail ou senha inválidos.", 401);
    }
    return {email, password, remember: body?.remember === true};
}

export async function findHubUserById(id: string): Promise<HubUser | null> {
    await ensureSchema();
    const result = await getPool().query<HubUser>(
        "SELECT id, name, email FROM site.hub_account WHERE id = $1",
        [id],
    );
    return result.rows[0] ?? null;
}

export async function registerHubAccount(input: RegisterInput): Promise<HubUser> {
    await ensureSchema();
    const passwordHash = await hashPassword(input.password);
    try {
        const result = await getPool().query<HubUser>(
            `INSERT INTO site.hub_account (id, name, email, password_hash)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, email`,
            [randomUUID(), input.name, input.email, passwordHash],
        );
        const user = result.rows[0];
        if (!user) throw new HubError("Não foi possível criar a conta.", 500);
        return user;
    } catch (error) {
        if (isUniqueViolation(error)) {
            throw new HubError("Já existe uma conta com este e-mail. Entre para ver as empresas.", 409);
        }
        throw error;
    }
}

export async function authenticateHubAccount(input: LoginInput): Promise<HubUser> {
    await ensureSchema();
    const result = await getPool().query<HubUser & {password_hash: string}>(
        "SELECT id, name, email, password_hash FROM site.hub_account WHERE lower(email) = $1",
        [input.email],
    );
    const row = result.rows[0];
    if (!row || !(await verifyPassword(input.password, row.password_hash))) {
        throw new HubError("E-mail ou senha inválidos.", 401);
    }
    return {id: row.id, name: row.name, email: row.email};
}

type ClientRow = {
    name: string;
    legal_name: string | null;
    slug: string;
    database_schema: string | null;
    provisioning_status: string | null;
};

function quoteIdent(name: string): string {
    if (!SCHEMA_NAME.test(name)) throw new Error("schema invalido");
    return `"${name.replaceAll('"', "")}"`;
}

/**
 * Empresas em que o e-mail do hub ja e usuario ativo.
 * A fonte e o `app_user` do schema do tenant. Se o schema ainda nao puder ser lido,
 * vale o vinculo ativo em `admin.client_user`.
 */
export async function listHubClients(email: string): Promise<HubClient[]> {
    await ensureSchema();
    const pool = getPool();
    const listed = await pool.query<ClientRow>(`
        SELECT DISTINCT ON (c.id)
               c.name,
               c.legal_name,
               c.slug,
               cfg.database_schema,
               cfg.provisioning_status
        FROM admin.client c
        LEFT JOIN admin.client_environment_config cfg
          ON cfg.client_id = c.id
         AND cfg.status = 'ACTIVE'::gesint_types.status_enum
        LEFT JOIN admin.client_access_state acc ON acc.client_id = c.id
        WHERE c.status = 'ACTIVE'::gesint_types.status_enum
          AND NOT COALESCE(acc.blocked, false)
          AND NOT COALESCE(acc.inactive, false)
        ORDER BY c.id,
                 CASE WHEN cfg.provisioning_status = 'READY' THEN 0 ELSE 1 END,
                 cfg.updated_at DESC NULLS LAST
    `);

    const bySlug = new Map<string, ClientRow & {schema: string | null}>();
    for (const row of listed.rows) {
        const slug = row.slug?.trim() ?? "";
        const schema = row.database_schema?.trim() ?? "";
        if (!isCommercialTenant(slug, schema, row.provisioning_status)) continue;
        bySlug.set(slug, {...row, slug, schema});
    }

    const links = await pool.query<{slug: string}>(
        `SELECT c.slug
         FROM admin.client_user u
         JOIN admin.client c ON c.id = u.client_id
         LEFT JOIN admin.client_access_state acc ON acc.client_id = c.id
         WHERE u.status = 'ACTIVE'::gesint_types.status_enum
           AND c.status = 'ACTIVE'::gesint_types.status_enum
           AND NOT COALESCE(acc.blocked, false)
           AND NOT COALESCE(acc.inactive, false)
           AND lower(u.email) = $1`,
        [email],
    );
    const adminSlugs = new Set(links.rows.map((row) => row.slug));

    const hits = new Set<string>();
    const readable = new Set<string>();
    await Promise.all(
        [...bySlug.values()]
            .filter((row) => row.schema)
            .map(async (row) => {
                try {
                    const found = await pool.query(
                        `SELECT 1
                         FROM ${quoteIdent(row.schema!)}.app_user
                         WHERE status = 'ACTIVE'::gesint_types.status_enum
                           AND lower(email) = $1
                         LIMIT 1`,
                        [email],
                    );
                    readable.add(row.slug);
                    if ((found.rowCount ?? 0) > 0) hits.add(row.slug);
                } catch (error) {
                    console.error(`[hub] schema ${row.schema} indisponivel`, error);
                }
            }),
    );

    for (const slug of adminSlugs) {
        if (!readable.has(slug) && bySlug.has(slug)) hits.add(slug);
    }

    const clients = [...hits]
        .map((slug) => bySlug.get(slug))
        .filter((row): row is ClientRow & {schema: string | null} => Boolean(row))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((row) => {
            const target = tenantLoginTarget(row.slug, email);
            return {
                name: row.name,
                legalName: row.legal_name,
                slug: row.slug,
                host: target.host,
                href: target.href,
            };
        });

    const localPublic = await findLocalPublicAccess(email);
    if (localPublic) clients.unshift(localPublic);
    return clients;
}

/**
 * No localhost, usuario ativo em `public.app_user` entra em `localhost` sem subdominio.
 * Em producao o schema `public` e so o modelo de DDL e nao vira acesso.
 */
async function findLocalPublicAccess(email: string): Promise<HubClient | null> {
    if (!isLocalTenantApp()) return null;
    const found = await getPool().query(
        `SELECT 1
         FROM public.app_user
         WHERE status = 'ACTIVE'::gesint_types.status_enum
           AND lower(email) = $1
         LIMIT 1`,
        [email],
    );
    if ((found.rowCount ?? 0) === 0) return null;
    const target = localPublicLoginTarget(email);
    return {
        name: "Ambiente local",
        legalName: null,
        slug: "dev-public",
        host: target.host,
        href: target.href,
    };
}

function isCommercialTenant(slug: string, schema: string, provisioningStatus: string | null): boolean {
    if (!SLUG.test(slug) || RESERVED_SLUGS.has(slug.toLowerCase())) return false;
    if (provisioningStatus !== "READY" || !SCHEMA_NAME.test(schema)) return false;
    return !NON_TENANT_SCHEMAS.has(schema.toLowerCase());
}

function isUniqueViolation(error: unknown): boolean {
    return Boolean(error && typeof error === "object" && "code" in error && (error as {code?: string}).code === "23505");
}
