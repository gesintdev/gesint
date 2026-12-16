import {initials} from "@/job-board/format";

/**
 * Logo da empresa pelo próprio site (`/api/vagas/empresas/{slug}/logo`); sem logo ou vaga confidencial, iniciais.
 * `<img>` simples: o arquivo já vem otimizado da página de carreiras e não passa pelo otimizador do Next.
 */
export function CompanyLogo({
    companySlug,
    companyName,
    hasLogo,
    size = "md",
}: {
    companySlug: string | null;
    companyName: string;
    hasLogo: boolean;
    size?: "md" | "lg";
}) {
    const className = `jb-logo ${size === "lg" ? "jb-logo--lg" : ""}`;
    if (!companySlug || !hasLogo) {
        return (
            <span aria-hidden className={className}>
                {companySlug ? initials(companyName) : "?"}
            </span>
        );
    }
    return (
        <span className={className}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/vagas/empresas/${companySlug}/logo`} alt="" loading="lazy" decoding="async"/>
        </span>
    );
}
