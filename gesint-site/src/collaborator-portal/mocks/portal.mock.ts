/**
 * DADOS FICTÍCIOS do Portal do Colaborador, só para validar as telas sem backend.
 * Para integrar: apague a pasta `mocks/` e troque as funções de `../data.ts` por chamadas à API.
 */
import type {
    CompanyNotice,
    ConnectedDevice,
    DocumentGroup,
    Holiday,
    HourBankEntry,
    MonthHistory,
    MonthSummary,
    PortalCollaborator,
    PortalRequest,
    ScheduleDay,
    TimesheetDay,
    TodayPunch,
    TodaySchedule,
} from "@/collaborator-portal/types";

export const mockCollaborator: PortalCollaborator = {
    name: "Mariana Costa",
    jobTitle: "Assistente administrativa",
    department: "Administrativo",
    branchName: "Matriz — Goiânia",
    companyName: "Empresa Exemplo Ltda",
    companyCode: "482913057",
    collaboratorCode: "731904268",
    admissionDate: "2025-03-03",
    scheduleName: "Comercial 44h — segunda a sexta",
    cpf: "***.482.913-**",
    birthDate: "1994-07-21",
    email: "mariana.costa@exemplo.com.br",
    phone: "(62) 99999-0000",
    address: "Rua das Flores, 120 — Setor Bueno, Goiânia/GO",
};

export const mockTodaySchedule: TodaySchedule = {start: "08:00", breakStart: "12:00", breakEnd: "13:00", end: "17:48"};

/** Nenhuma marcação ainda hoje: a tela começa em "Registrar entrada". */
export const mockTodayPunches: TodayPunch[] = [];

export const mockMonthSummary: MonthSummary = {
    monthLabel: "Dezembro até ontem",
    workedMinutes: 3950,
    expectedMinutes: 4224,
    hourBankMinutes: 147,
    vacationDays: 30,
    vacationDeadline: "2027-10-02",
};

export const mockNotices: CompanyNotice[] = [
    {
        id: "n1",
        title: "Recesso de fim de ano",
        summary: "O escritório fecha de 24/12 a 01/01. Os dias entram como recesso, sem desconto no banco de horas.",
        publishedAt: "2026-12-08",
    },
    {
        id: "n2",
        title: "Confraternização no dia 19/12",
        summary: "A partir das 12h, no salão do térreo. Confirme presença com o RH até 15/12.",
        publishedAt: "2026-12-03",
    },
];

/** Marcações previstas num dia útil da escala (8h48 de trabalho). */
const WORKDAY = ["08:00", "12:00", "13:00", "17:48"];

/** Espelho de dezembro até ontem. */
export const mockTimesheet: TimesheetDay[] = [
    {date: "2026-12-10", expected: WORKDAY, punches: ["08:02", "12:00", "13:00", "17:48"], workedMinutes: 526, balanceMinutes: -2, status: "OK"},
    {date: "2026-12-09", expected: WORKDAY, punches: ["07:57", "12:00", "13:00", "17:52"], workedMinutes: 535, balanceMinutes: 7, status: "OK"},
    {
        date: "2026-12-08",
        expected: WORKDAY,
        punches: ["08:40", "12:00", "13:00", "17:48"],
        workedMinutes: 488,
        balanceMinutes: -40,
        status: "ADJUSTMENT_PENDING",
        note: "Você pediu ajuste da entrada para 08:00 (consulta médica). Aguardando o RH.",
    },
    {date: "2026-12-07", expected: WORKDAY, punches: ["08:01", "12:00", "13:00", "17:48"], workedMinutes: 527, balanceMinutes: -1, status: "OK"},
    {date: "2026-12-06", expected: [], punches: [], workedMinutes: 0, balanceMinutes: 0, status: "DAY_OFF"},
    {date: "2026-12-05", expected: [], punches: [], workedMinutes: 0, balanceMinutes: 0, status: "DAY_OFF"},
    {
        date: "2026-12-04",
        expected: WORKDAY,
        punches: ["08:00", "12:02", "13:01"],
        workedMinutes: 242,
        balanceMinutes: 0,
        status: "MISSING_PUNCH",
        note: "A saída não foi registrada. Peça o ajuste para o dia contar no banco de horas.",
    },
    {date: "2026-12-03", expected: WORKDAY, punches: ["07:55", "12:00", "13:00", "18:30"], workedMinutes: 575, balanceMinutes: 47, status: "OK"},
    {date: "2026-12-02", expected: WORKDAY, punches: ["08:03", "12:00", "13:02", "17:49"], workedMinutes: 524, balanceMinutes: -4, status: "OK"},
    {date: "2026-12-01", expected: WORKDAY, punches: ["07:58", "12:01", "13:00", "17:50"], workedMinutes: 533, balanceMinutes: 5, status: "OK"},
];

export const mockSchedule: ScheduleDay[] = [
    {weekday: "Segunda", start: "08:00", breakStart: "12:00", breakEnd: "13:00", end: "17:48"},
    {weekday: "Terça", start: "08:00", breakStart: "12:00", breakEnd: "13:00", end: "17:48"},
    {weekday: "Quarta", start: "08:00", breakStart: "12:00", breakEnd: "13:00", end: "17:48"},
    {weekday: "Quinta", start: "08:00", breakStart: "12:00", breakEnd: "13:00", end: "17:48"},
    {weekday: "Sexta", start: "08:00", breakStart: "12:00", breakEnd: "13:00", end: "17:48"},
    {weekday: "Sábado"},
    {weekday: "Domingo"},
];

export const mockHourBank: HourBankEntry[] = [
    {date: "2026-12-10", description: "Entrada 2 min depois", minutes: -2},
    {date: "2026-12-09", description: "Entrada 3 min antes e saída 4 min depois", minutes: 7},
    {date: "2026-12-08", description: "Entrada às 08:40 (ajuste em análise)", minutes: -40},
    {date: "2026-12-07", description: "Entrada 1 min depois", minutes: -1},
    {date: "2026-12-03", description: "Hora extra autorizada", minutes: 47},
    {date: "2026-12-02", description: "Entrada 3 min depois", minutes: -4},
    {date: "2026-12-01", description: "Entrada 2 min antes e saída 2 min depois", minutes: 5},
    {date: "2026-11-30", description: "Saldo trazido de novembro", minutes: 135},
];

export const mockMonthHistory: MonthHistory[] = [
    {month: "Novembro de 2026", workedMinutes: 10983, expectedMinutes: 10848, balanceMinutes: 135, absences: 0},
    {month: "Outubro de 2026", workedMinutes: 12100, expectedMinutes: 12144, balanceMinutes: -44, absences: 0},
    {month: "Setembro de 2026", workedMinutes: 11104, expectedMinutes: 11088, balanceMinutes: 16, absences: 1},
];

export const mockHolidays: Holiday[] = [
    {date: "2026-12-25", name: "Natal"},
    {date: "2027-01-01", name: "Confraternização Universal"},
];

export const mockRequests: PortalRequest[] = [
    {
        id: "r1",
        type: "TIME_ADJUSTMENT",
        title: "Ajuste de ponto — 08/12",
        detail: "Entrada às 08:00. Motivo: consulta médica, atestado anexado.",
        requestedAt: "2026-12-09T09:14:00-03:00",
        status: "PENDING",
    },
    {
        id: "r2",
        type: "VACATION",
        title: "Férias — 05/01 a 19/01/2027",
        detail: "15 dias, sem abono pecuniário.",
        requestedAt: "2026-11-20T15:02:00-03:00",
        status: "APPROVED",
        response: "Aprovado pelo RH. Bom descanso!",
    },
    {
        id: "r3",
        type: "DECLARATION",
        title: "Declaração de vínculo",
        detail: "Para financiamento imobiliário.",
        requestedAt: "2026-11-12T10:30:00-03:00",
        status: "APPROVED",
        response: "A declaração está em Documentos.",
    },
    {
        id: "r4",
        type: "TIME_ADJUSTMENT",
        title: "Ajuste de ponto — 14/11",
        detail: "Saída às 19:00.",
        requestedAt: "2026-11-16T08:47:00-03:00",
        status: "REJECTED",
        response: "Não houve hora extra autorizada nesse dia. Fale com seu gestor.",
    },
];

export const mockDocumentGroups: DocumentGroup[] = [
    {
        id: "payslips",
        title: "Holerites",
        description: "Disponíveis depois que a folha do mês é fechada.",
        documents: [
            {id: "d1", title: "Holerite de novembro de 2026", subtitle: "Folha mensal", date: "2026-12-05", isNew: true},
            {id: "d2", title: "13º salário — 1ª parcela", subtitle: "Adiantamento", date: "2026-11-30", isNew: true},
            {id: "d3", title: "Holerite de outubro de 2026", subtitle: "Folha mensal", date: "2026-11-05"},
            {id: "d4", title: "Holerite de setembro de 2026", subtitle: "Folha mensal", date: "2026-10-03"},
        ],
    },
    {
        id: "income",
        title: "Informes de rendimentos",
        description: "Para a declaração do Imposto de Renda.",
        documents: [{id: "d5", title: "Informe de rendimentos 2025", subtitle: "Ano-calendário 2025", date: "2026-02-27"}],
    },
    {
        id: "contract",
        title: "Contrato e admissão",
        description: "Documentos assinados na sua contratação.",
        documents: [
            {id: "d6", title: "Contrato de trabalho", subtitle: "Assinado na admissão", date: "2025-03-03"},
            {id: "d7", title: "Acordo de compensação de horas", subtitle: "Banco de horas", date: "2025-03-03"},
        ],
    },
    {
        id: "hr",
        title: "Enviados pelo RH",
        description: "Declarações e comunicados que o RH deixou para você.",
        documents: [{id: "d8", title: "Declaração de vínculo", subtitle: "Pedido de 12/11", date: "2026-11-13"}],
    },
];

export const mockDevices: ConnectedDevice[] = [
    {id: "s1", label: "Chrome no Android", lastUsedAt: "2026-12-11T07:55:00-03:00", current: true},
    {id: "s2", label: "Safari no iPhone", lastUsedAt: "2026-12-02T18:10:00-03:00", current: false},
];

/** Na demonstração, qualquer código de 9 dígitos encontra esta empresa. */
export const mockCompanyName = "Empresa Exemplo Ltda";
