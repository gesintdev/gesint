"use client";

import { SystemEnum } from "@/modules/root/enum/SystemEnum";
import { ReportsWorkspacePage } from "@/modules/shared/reports/components/ReportsWorkspacePage";

export function GpReportsWorkspacePage() {
    return <ReportsWorkspacePage system={SystemEnum.PONTO} />;
}

export default GpReportsWorkspacePage;
