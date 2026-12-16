/**
 * Destinos usados em mais de um lugar do site.
 * Âncoras da home começam com "/" para também funcionarem a partir das outras páginas.
 */
export const links = {
    home: "/",
    /** Área do cliente: login do hub para quem usa o Gesint na empresa (antes `/entrar`). */
    login: "/cliente",
    register: "/cliente/cadastrar",
    hub: "/acessos",
    contracts: "/contratos",
    forgotPassword: "/cliente/recuperar-senha",
    /** Portal do Colaborador: ponto, jornada, solicitações e documentos do próprio colaborador. */
    collaboratorPortal: "/colaborador",
    collaboratorLogin: "/colaborador/entrar",
    collaboratorFirstAccess: "/colaborador/primeiro-acesso",
    /** Portal de Vagas: vagas abertas de todas as empresas que usam o Gesint. */
    jobs: "/vagas",
    /** Conta Gesint: entrar, criar conta e recuperar (Portal de Vagas e páginas de carreiras das empresas). */
    accountLogin: "/account/login",
    accountSignup: "/account/signup",
    accountRecovery: "/account/recovery",
    myApplications: "/vagas/minhas-candidaturas",
    contact: "/contato",
    privacy: "/privacidade",
    terms: "/termos",
    solutions: "/#solucoes",
    features: "/#recursos",
    admission: "/#admissao",
    assistant: "/#assistente",
    security: "/#seguranca",
    howItWorks: "/#como-funciona",
    about: "/#duvidas",
} as const;

/** Menu principal (cabeçalho no desktop e no celular). `wide`: no cabeçalho só a partir de 1280px (cabe junto das entradas). */
export const navItems = [
    {label: "Soluções", href: links.solutions},
    {label: "Recursos", href: links.features},
    {label: "Assistente I.A.", href: links.assistant, wide: true},
    {label: "Como funciona", href: links.howItWorks, wide: true},
] as const;

/** Portas de entrada do site: quem usa o Gesint na empresa, o colaborador e o candidato. Cabeçalho, menu do celular e rodapé. */
export const accessItems = [
    {label: "Área do cliente", href: links.login, description: "Para quem usa o Gesint na empresa"},
    {label: "Portal do Colaborador", href: links.collaboratorPortal, description: "Ponto, holerites e solicitações"},
    {label: "Portal de Vagas", href: links.jobs, description: "Vagas abertas e suas candidaturas"},
] as const;
