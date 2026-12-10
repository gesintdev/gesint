import {SystemEnum} from "@/modules/root/enum/SystemEnum";
import {hasPermission} from "@/shared/auth/permissions";
import {
    type AppIcon,
    Briefcase,
    CalendarClock,
    CalendarDays,
    Clock,
    FileText,
    HelpCircle,
    Map,
    Search,
    ShieldCheck,
    Stethoscope,
    UserMinus,
    Users,
} from "@/shared/components/icons";

/**
 * Atalho da tela inicial do assistente. `send` manda a pergunta pronta; `fill` só escreve o começo
 * para o usuário completar (nome de pessoa, tela etc.).
 * Só aparece quando o sistema está no rail do usuário (contratado e com acesso) e ele tem a permissão.
 */
export type AssistantSuggestion = {
    id: string;
    label: string;
    icon: AppIcon;
    system?: SystemEnum;
    permission?: string;
} & ({send: string} | {fill: string});

const SUGGESTIONS: AssistantSuggestion[] = [
    {id: "route", label: "Onde fica uma tela", icon: Map, fill: "Onde eu acesso "},
    {id: "missing", label: "Por que algo não aparece", icon: Search, fill: "Por que não aparece "},
    {
        id: "admission-summary",
        label: "Resumir uma admissão",
        icon: FileText,
        system: SystemEnum.DP,
        permission: "admission:read",
        fill: "Resume a admissão de ",
    },
    {
        id: "aso",
        label: "Por que o ASO está em atraso",
        icon: Stethoscope,
        system: SystemEnum.DP,
        permission: "admission:read",
        send: "Por que a esteira mostra ASO em atraso?",
    },
    {
        id: "vacation-missing",
        label: "Colaborador fora da lista de férias",
        icon: CalendarDays,
        system: SystemEnum.DP,
        permission: "leave:read",
        fill: "Por que não aparece nas férias o colaborador ",
    },
    {
        id: "vacation-calc",
        label: "Como é calculado o período de férias",
        icon: CalendarDays,
        system: SystemEnum.DP,
        permission: "leave:read",
        send: "Como são calculados o período aquisitivo e o concessivo das férias?",
    },
    {
        id: "offboarding",
        label: "Como fazer um desligamento",
        icon: UserMinus,
        system: SystemEnum.DP,
        permission: "offboarding:read",
        send: "Como faço um desligamento?",
    },
    {
        id: "vacancy",
        label: "Como abrir uma vaga",
        icon: Briefcase,
        system: SystemEnum.RH,
        permission: "jobvacancy:read",
        send: "Como abro uma vaga e acompanho os candidatos?",
    },
    {
        id: "experience",
        label: "Avaliações de experiência a vencer",
        icon: Users,
        system: SystemEnum.RH,
        permission: "experience:read",
        send: "Onde vejo as avaliações de experiência que estão para vencer?",
    },
    {
        id: "team-now",
        label: "Quem está trabalhando agora",
        icon: Clock,
        system: SystemEnum.PONTO,
        permission: "attendance:read",
        send: "Quem está trabalhando agora?",
    },
    {
        id: "hour-bank",
        label: "Como funciona o banco de horas",
        icon: CalendarClock,
        system: SystemEnum.PONTO,
        permission: "hourbank:read",
        send: "Como é calculado o saldo do banco de horas?",
    },
    {
        id: "my-clock",
        label: "Como está o meu ponto hoje",
        icon: Clock,
        system: SystemEnum.PONTO,
        send: "Como está o meu ponto hoje?",
    },
    {
        id: "profiles",
        label: "Como liberar acesso a um usuário",
        icon: ShieldCheck,
        permission: "role:read",
        send: "Como libero o acesso de um usuário a um menu?",
    },
    {id: "help", label: "O que você consegue fazer", icon: HelpCircle, send: "O que você consegue fazer por mim?"},
];

/** Tela inicial: até `limit`, os do perfil primeiro e ao menos dois genéricos no fim. */
export function suggestionsFor(
    permissions: readonly string[],
    availableSystems: readonly SystemEnum[] | null,
    activeSystem: SystemEnum | null,
    limit = 5,
): AssistantSuggestion[] {
    const visible = SUGGESTIONS.filter((item) => {
        if (item.system && availableSystems && !availableSystems.includes(item.system)) return false;
        return hasPermission(permissions, item.permission);
    });
    // Os do sistema aberto no rail vêm primeiro.
    const specific = visible
        .filter((item) => item.system || item.permission)
        .sort((a, b) => Number(b.system === activeSystem) - Number(a.system === activeSystem));
    const generic = visible.filter((item) => !item.system && !item.permission);
    const picked = specific.slice(0, Math.max(0, limit - 2));
    return [...picked, ...generic.slice(0, limit - picked.length)];
}
