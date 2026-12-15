import {fetchCompanyLogo} from "@/server/job-board/backend";

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/gif"]);

/** Logo da empresa no Portal de Vagas (vem da página de carreiras dela). */
export async function GET(_request: Request, context: RouteContext<"/api/vagas/empresas/[slug]/logo">) {
    const {slug} = await context.params;
    const upstream = await fetchCompanyLogo(slug);
    const type = upstream?.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!upstream || !upstream.body || !IMAGE_TYPES.has(type)) return new Response(null, {status: 404});
    return new Response(upstream.body, {
        headers: {
            "Content-Type": type,
            "Cache-Control": "public, max-age=21600",
            "X-Content-Type-Options": "nosniff",
            // SVG de terceiro nunca roda script nesta origem.
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        },
    });
}
