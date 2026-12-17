/**
 * Cabeçalhos de segurança de todas as páginas (S8 do levantamento de segurança). Mesmo arquivo nos três apps Next
 * (ERP, Admin e site): cada um é construído sozinho no Docker, sem pacote compartilhado.
 *
 * - Ninguém pode abrir o app dentro de um iframe (clickjacking no login). O popup da Conta Gesint é janela, não
 *   iframe, e não é afetado. Os iframes que o próprio app usa (PDF, vídeo da página de carreiras) também não.
 * - A CSP ainda não restringe scripts: isso exige nonce em toda página e tira o cache estático do site.
 *   Por enquanto ela trava frames, `<base>` e plugins.
 * - Câmera e localização só para o próprio app (selfie e local do ponto).
 * - HSTS só em produção: em `localhost` o navegador ignoraria, e no lab sem HTTPS atrapalharia.
 */
type Header = { key: string; value: string };

export function securityHeaders(): Header[] {
    const headers: Header[] = [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(), usb=()" },
    ];
    if (process.env.NODE_ENV === "production") {
        headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
    }
    return headers;
}
