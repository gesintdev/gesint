/** Endereço público do site (URL canônica, JSON-LD, sitemap). `SITE_URL` troca em homologação. */
export function siteUrl(path: string = ""): string {
    const base = (process.env.SITE_URL || "https://www.gesint.com.br").replace(/\/+$/, "");
    return `${base}${path}`;
}
