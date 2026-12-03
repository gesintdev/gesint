import "server-only";

const SLUG = /^[a-z0-9][a-z0-9_-]{0,62}$/i;

/** Slugs que nunca identificam uma licenca. `public` e o schema de dev, nao um tenant. */
const NON_TENANT_SLUGS = new Set(["www", "api", "admin", "app", "ponto", "public", "dev-public"]);

export type TenantLoginTarget = {
    href: string;
    host: string;
};

function originTemplate(): string {
    const configured = process.env.GESINT_TENANT_APP_URL?.trim();
    if (configured) return configured;
    if (process.env.NODE_ENV === "production") return "https://{slug}.gesint.com.br";
    return "http://{slug}.localhost:3000";
}

/**
 * Local quando o ERP dos clientes e `{slug}.localhost`.
 * Em producao o schema `public` nao e cliente e nao ganha endereco.
 */
export function isLocalTenantApp(): boolean {
    const probe = originTemplate().replaceAll("{slug}", "tenant");
    try {
        const url = new URL(probe.includes("://") ? probe : `http://${probe}`);
        const host = url.hostname.toLowerCase();
        return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
    } catch {
        return process.env.NODE_ENV !== "production";
    }
}

function loginTarget(origin: string, email: string): TenantLoginTarget {
    const url = new URL("/login", origin.endsWith("/") ? origin : `${origin}/`);
    url.searchParams.set("email", email);
    const port = url.port ? `:${url.port}` : "";
    return {href: url.toString(), host: `${url.hostname}${port}`};
}

/** Pagina de login do ERP da licenca, com o e-mail do hub ja na query. */
export function tenantLoginTarget(slug: string, email: string): TenantLoginTarget {
    if (!SLUG.test(slug) || NON_TENANT_SLUGS.has(slug.toLowerCase()) || !originTemplate().includes("{slug}")) {
        throw new Error("Endereco do tenant indisponivel");
    }
    return loginTarget(originTemplate().replaceAll("{slug}", slug), email);
}

/**
 * Login do schema `public` no localhost: host sem subdominio (dev-public).
 * `public.localhost` nao e tenant.
 */
export function localPublicLoginTarget(email: string): TenantLoginTarget {
    const bare = originTemplate().replace("{slug}.", "");
    return loginTarget(bare, email);
}
