import "server-only";

import {Pool, type PoolClient} from "pg";

/**
 * Schema `site` pertence a este app. Nao entra no Flyway do Client nem do Admin.
 * A tabela `site.schema_migration` guarda o que ja foi aplicado.
 */
const MIGRATION_ID = "001_hub_account";

const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS site.hub_account (
    id uuid PRIMARY KEY,
    name varchar(200) NOT NULL,
    email varchar(200) NOT NULL,
    password_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS hub_account_email_lower
    ON site.hub_account (lower(email));
`;

const globalForPg = globalThis as unknown as {gesintSitePool?: Pool};

let schemaReady: Promise<void> | null = null;

function createPool(): Pool {
    const url = process.env.DATABASE_URL?.trim();
    if (url) {
        return new Pool({
            connectionString: url,
            max: 10,
            connectionTimeoutMillis: 5000,
            application_name: "gesint-site",
        });
    }
    return new Pool({
        host: process.env.DB_HOST?.trim() || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME?.trim() || "gesint",
        user: process.env.DB_USER?.trim() || "gesint",
        password: process.env.DB_PASSWORD ?? "",
        max: 10,
        connectionTimeoutMillis: 5000,
        application_name: "gesint-site",
    });
}

export function getPool(): Pool {
    if (!globalForPg.gesintSitePool) {
        globalForPg.gesintSitePool = createPool();
    }
    return globalForPg.gesintSitePool;
}

async function applyMigrations(client: PoolClient): Promise<void> {
    await client.query("SELECT pg_advisory_lock($1)", [804213]);
    try {
        await client.query("CREATE SCHEMA IF NOT EXISTS site");
        await client.query(`
            CREATE TABLE IF NOT EXISTS site.schema_migration (
                id text PRIMARY KEY,
                applied_at timestamptz NOT NULL DEFAULT now()
            )
        `);
        const applied = await client.query("SELECT 1 FROM site.schema_migration WHERE id = $1", [MIGRATION_ID]);
        if ((applied.rowCount ?? 0) > 0) return;

        await client.query("BEGIN");
        try {
            await client.query(MIGRATION_SQL);
            await client.query("INSERT INTO site.schema_migration (id) VALUES ($1)", [MIGRATION_ID]);
            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        }
    } finally {
        await client.query("SELECT pg_advisory_unlock($1)", [804213]).catch(() => undefined);
    }
}

export function ensureSchema(): Promise<void> {
    if (!schemaReady) {
        schemaReady = (async () => {
            const client = await getPool().connect();
            try {
                await applyMigrations(client);
            } finally {
                client.release();
            }
        })().catch((error: unknown) => {
            schemaReady = null;
            throw error;
        });
    }
    return schemaReady;
}
