/**
 * Sinônimos da busca de menus. A rota continua filtrada pela permissão antes da busca,
 * então uma palavra daqui não revela tela que o perfil não acessa.
 */
export const ROUTE_SEARCH_KEYWORDS: Record<string, readonly string[]> = {
    departments: ["departamento", "departamentos", "setor", "setores", "área", "area", "centro de custo"],
    "job-positions": ["cargo", "cargos", "função", "funcao", "cbo"],
    "medical-clinic": ["clínica", "clinica", "clínicas", "clinicas", "medicina do trabalho"],
    "occupational-physician": ["médico", "medico", "médicos", "medicos", "crm", "pcmso"],
    "collaborator-admission": ["admissão", "admissao", "admitir", "contratar"],
    "collaborator-people": ["colaborador", "colaboradores", "funcionário", "funcionario"],
    "leave-vacation": ["férias", "ferias", "abono", "recesso"],
    "leave-absence": ["afastamento", "licença", "licenca", "atestado", "inss"],
    offboarding: ["desligamento", "demissão", "demissao", "rescisão", "rescisao"],
    "payment-period": ["holerite", "contracheque", "pagamento", "competência"],
    "dp-reports": ["relatório dp", "relatorio dp", "relatórios"],
    attendance: ["ponto", "batida", "marcação", "marcacao", "histórico de ponto"],
    "attendance-requests": ["ajuste de ponto", "solicitação de ajuste", "abono"],
    "hour-bank": ["banco de horas", "saldo de horas", "extrato de horas"],
    timesheets: ["espelho de ponto", "fechar ponto", "folha de ponto"],
    "absence-calendar": ["agenda de ausências", "calendário de férias", "ausentes"],
    "attendance-status": ["status dos colaboradores", "atrasados", "absenteísmo", "absenteismo"],
    "gp-reports": ["relatório ponto", "relatorio ponto", "horas extras", "conformidade clt", "espelho em lote"],
    "attendance-settings": ["preferências de ponto", "tolerância", "selfie", "exigir foto"],
    experience: ["experiência", "experiencia", "período de experiência"],
    "exit-interview": ["entrevista de desligamento", "entrevista de saída"],
    "development-plan": ["pdi", "plano de desenvolvimento"],
    performance: ["feedback", "desempenho", "avaliação de desempenho"],
    "rh-reports": ["relatório rh", "relatorio rh"],
    "job-vacancy": ["vaga", "vagas", "recrutamento"],
    "job-requisition": ["requisição", "requisicao", "pedido de vaga"],
    candidate: ["candidato", "candidatos", "currículo", "curriculo"],
    "settings-users": ["usuário", "usuario", "login"],
    "settings-profiles": ["perfil", "permissão", "permissao"],
    "settings-work-schedules": ["escala", "escalas", "horário de trabalho"],
    "settings-document-types": ["tipo de documento", "anexo"],
    "settings-digital-certificates": ["certificado digital", "certificado a1"],
    "settings-data-import": ["importação", "importacao", "planilha excel"],
    "settings-audit-trail": ["auditoria", "trilha de auditoria"],
};

export function routeMatchesSearch(
    route: {id: string; label: string; searchLabel?: string},
    query: string,
): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return false;
    const keywords = ROUTE_SEARCH_KEYWORDS[route.id] ?? [];
    const haystack = [route.searchLabel, route.label, ...keywords].join(" ").toLowerCase();
    return haystack.includes(q);
}
