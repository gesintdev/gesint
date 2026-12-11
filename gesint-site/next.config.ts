import path from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "standalone",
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
