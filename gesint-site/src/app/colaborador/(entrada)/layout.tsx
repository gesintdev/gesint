import {AccessShell} from "@/components/AccessShell";

const STAGE = {
    eyebrow: "Portal do Colaborador",
    lines: ["Seu dia de trabalho,", "na palma da mão."],
    points: ["Ponto com foto, de qualquer aparelho", "Banco de horas e espelho do mês", "Holerites e solicitações ao RH"],
};

/** Entrada do Portal do Colaborador: mesma casca das páginas de acesso do site, sem a conta do site. */
export default function CollaboratorEntryLayout({children}: LayoutProps<"/colaborador">) {
    return <AccessShell stage={STAGE}>{children}</AccessShell>;
}
