import path from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

import { securityHeaders } from "./security-headers";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
  serverExternalPackages: ["pg"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    // A área do cliente saiu de /entrar quando o Portal do Colaborador ganhou a própria entrada.
    return [
      { source: "/entrar", destination: "/cliente", permanent: true },
      { source: "/entrar/:path*", destination: "/cliente/:path*", permanent: true },
      // Entrar, criar conta e recuperar a conta do candidato viraram a conta Gesint (`/account/*`), que também
      // atende as páginas de carreiras das empresas. A query (`voltar`) segue junto.
      { source: "/vagas/entrar", destination: "/account/login", permanent: true },
      { source: "/vagas/cadastrar", destination: "/account/signup", permanent: true },
      { source: "/vagas/senha", destination: "/account/recovery", permanent: true },
    ];
  },
  turbopack: {
    // Monorepo tem package-lock na raiz (tooling); o app Next vive aqui.
    root: projectRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
