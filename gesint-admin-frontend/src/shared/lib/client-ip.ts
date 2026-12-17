/**
 * IP do visitante, para os limites de tentativa do backend (S10 do levantamento de segurança). Mesmo arquivo nos três
 * apps Next (ERP, Admin e site): cada um é construído sozinho no Docker, sem pacote compartilhado. A regra é a do
 * `ClientAddressResolver` dos backends.
 *
 * - `X-Forwarded-For` chega como "valores do cliente, ..., quem conectou no Traefik". Os da esquerda podem ser forjados;
 *   vale o último endereço que não é da rede interna.
 * - Atrás da Cloudflare (o site), esse último endereço é um servidor da Cloudflare. Só então vale o `CF-Connecting-IP`,
 *   que a Cloudflare preenche com o visitante. Conferir a faixa impede forjar o cabeçalho batendo direto no servidor.
 */

/** Faixas publicadas em https://www.cloudflare.com/ips-v4 e /ips-v6 (conferidas em 2026-12-16). */
const CLOUDFLARE_RANGES = [
    "173.245.48.0/20",
    "103.21.244.0/22",
    "103.22.200.0/22",
    "103.31.4.0/22",
    "141.101.64.0/18",
    "108.162.192.0/18",
    "190.93.240.0/20",
    "188.114.96.0/20",
    "197.234.240.0/22",
    "198.41.128.0/17",
    "162.158.0.0/15",
    "104.16.0.0/13",
    "104.24.0.0/14",
    "172.64.0.0/13",
    "131.0.72.0/22",
    "2400:cb00::/32",
    "2606:4700::/32",
    "2803:f800::/32",
    "2405:b500::/32",
    "2405:8100::/32",
    "2a06:98c0::/29",
    "2c0f:f248::/32",
];

/** Rede interna: loopback, privada (Docker, LAN), link-local, IPv6 ULA e CGNAT. */
const INTERNAL_RANGES = [
    "127.0.0.0/8",
    "10.0.0.0/8",
    "172.16.0.0/12",
    "192.168.0.0/16",
    "169.254.0.0/16",
    "100.64.0.0/10",
    "0.0.0.0/32",
    "::1/128",
    "::/128",
    "fc00::/7",
    "fe80::/10",
];

type Parsed = { bits: 32 | 128; value: bigint };

function parseIp(raw: string | null | undefined): Parsed | null {
    const value = raw?.trim();
    if (!value || value.length > 45 || !/^[0-9A-Fa-f:.]+$/.test(value)) return null;
    if (value.includes(":")) return parseIpv6(value);
    return parseIpv4(value);
}

function parseIpv4(value: string): Parsed | null {
    const parts = value.split(".");
    if (parts.length !== 4) return null;
    let result = BigInt(0);
    for (const part of parts) {
        if (!/^\d{1,3}$/.test(part) || Number(part) > 255) return null;
        result = (result << BigInt(8)) + BigInt(Number(part));
    }
    return { bits: 32, value: result };
}

function parseIpv6(value: string): Parsed | null {
    // IPv4 mapeado (::ffff:1.2.3.4) vale como o IPv4.
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(value);
    if (mapped) return parseIpv4(mapped[1]);
    const halves = value.split("::");
    if (halves.length > 2) return null;
    const head = halves[0] ? halves[0].split(":") : [];
    const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    const missing = 8 - head.length - tail.length;
    if (halves.length === 1 ? head.length !== 8 : missing < 1) return null;
    const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
    let result = BigInt(0);
    for (const group of groups) {
        if (!/^[0-9A-Fa-f]{1,4}$/.test(group)) return null;
        result = (result << BigInt(16)) + BigInt(parseInt(group, 16));
    }
    return { bits: 128, value: result };
}

function inRange(ip: Parsed, cidr: string): boolean {
    const [base, size] = cidr.split("/");
    const network = parseIp(base);
    if (!network || network.bits !== ip.bits) return false;
    const shift = BigInt(ip.bits - Number(size));
    return ip.value >> shift === network.value >> shift;
}

function isInternal(ip: Parsed): boolean {
    return INTERNAL_RANGES.some((cidr) => inRange(ip, cidr));
}

function isCloudflare(ip: Parsed): boolean {
    return CLOUDFLARE_RANGES.some((cidr) => inRange(ip, cidr));
}

/** Último endereço de `X-Forwarded-For` fora da rede interna; para no primeiro valor inválido. */
function lastExternalHop(forwardedFor: string | null): { raw: string; ip: Parsed } | null {
    if (!forwardedFor) return null;
    const hops = forwardedFor.split(",");
    for (let i = hops.length - 1; i >= 0; i--) {
        const raw = hops[i].trim();
        const ip = parseIp(raw);
        if (!ip) return null;
        if (!isInternal(ip)) return { raw, ip };
    }
    return null;
}

/** IP do visitante a partir dos cabeçalhos do pedido que chegou a este servidor Next. */
export function clientIp(headers: Pick<Headers, "get">): string | null {
    const forwardedFor = headers.get("x-forwarded-for");
    const hop = lastExternalHop(forwardedFor);
    if (hop) {
        const cloudflareClient = headers.get("cf-connecting-ip")?.trim();
        if (isCloudflare(hop.ip) && cloudflareClient && parseIp(cloudflareClient)) return cloudflareClient;
        return hop.raw;
    }
    // Sem endereço externo (desenvolvimento local): o último valor, ou o X-Real-IP do proxy.
    const last = forwardedFor?.split(",").pop()?.trim();
    if (last && parseIp(last)) return last;
    const realIp = headers.get("x-real-ip")?.trim();
    return realIp && parseIp(realIp) ? realIp : null;
}
