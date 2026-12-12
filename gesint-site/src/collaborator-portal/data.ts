/**
 * Fonte de dados das telas do Portal do Colaborador.
 * Hoje lê os dados fictícios de `./mocks`; na integração, cada função passa a chamar o gesint-backend
 * (ver docs/modulos/portal-do-colaborador.md) e a pasta `mocks/` é apagada.
 */
import * as mock from "@/collaborator-portal/mocks/portal.mock";

export const portalData = {
    collaborator: () => mock.mockCollaborator,
    todaySchedule: () => mock.mockTodaySchedule,
    todayPunches: () => mock.mockTodayPunches,
    monthSummary: () => mock.mockMonthSummary,
    notices: () => mock.mockNotices,
    timesheet: () => mock.mockTimesheet,
    schedule: () => mock.mockSchedule,
    hourBank: () => mock.mockHourBank,
    monthHistory: () => mock.mockMonthHistory,
    holidays: () => mock.mockHolidays,
    requests: () => mock.mockRequests,
    documentGroups: () => mock.mockDocumentGroups,
    devices: () => mock.mockDevices,
    /** Nome da empresa pelo código de 9 dígitos, ou `null` se não existir. */
    companyByCode: (code: string): string | null => (/^\d{9}$/.test(code) ? mock.mockCompanyName : null),
};
