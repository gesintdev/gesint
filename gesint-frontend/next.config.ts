import path from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const nextConfig: NextConfig = {
    output: "standalone",
    typescript: {
        // No Docker o tsc roda antes do build. Aqui ele não dispara de novo,
        // com o compilador ainda na memória.
        ignoreBuildErrors: process.env.NEXT_DISABLE_TYPECHECK === "1",
    },
    async redirects() {
        return [{source: "/", destination: "/dashboard", permanent: false}];
    },
    turbopack: {
        // Monorepo tem package-lock na raiz (tooling); o app Next vive aqui.
        root: projectRoot,
    },
};

export default nextConfig;
