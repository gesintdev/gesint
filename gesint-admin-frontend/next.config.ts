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
    turbopack: {
        // Monorepo tem package-lock na raiz (tooling); o app Next vive aqui.
        root: projectRoot,
    },
};

export default nextConfig;
