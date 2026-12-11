import {AccessShell} from "@/components/AccessShell";

/** Entrada do Portal do Colaborador: mesma casca das páginas de acesso do site, sem a conta do site. */
export default function CollaboratorEntryLayout({children}: LayoutProps<"/colaborador">) {
    return <AccessShell>{children}</AccessShell>;
}
