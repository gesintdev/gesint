import {SmartLink} from "@/components/SmartLink";
import {StatusBadge} from "@/components/ui";
import {CONFIDENTIAL_COMPANY} from "@/job-board/format";
import type {TalentApplication} from "@/job-board/types";

const DATE = new Intl.DateTimeFormat("pt-BR", {day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo"});

/** Uma candidatura em "Minhas candidaturas": empresa, etapa atual e as quatro etapas do processo. */
export function TalentApplicationCard({application}: {application: TalentApplication}) {
    const company = application.companyName ?? CONFIDENTIAL_COMPANY;
    const closed = Boolean(application.resultLabel);
    return (
        <article className="jb-card flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="jb-card__title">
                        {application.publicSlug ? (
                            <SmartLink href={`/vagas/${application.publicSlug}`}>{application.jobTitle}</SmartLink>
                        ) : (
                            application.jobTitle
                        )}
                    </h2>
                    <p className="jb-card__company">
                        {company}
                        {application.location ? ` · ${application.location}` : ""}
                    </p>
                    {application.appliedAt ? (
                        <p className="mt-1 text-small text-muted">{`Candidatura em ${DATE.format(new Date(application.appliedAt))}`}</p>
                    ) : null}
                </div>
                <StatusBadge tone={closed ? "neutral" : application.offerPending ? "success" : "info"} className="h-7 px-2.5 text-small">
                    {application.resultLabel ?? application.stageLabel}
                </StatusBadge>
            </div>
            <ol className="jb-steps" aria-label="Etapas do processo">
                {application.timeline.map((step) => (
                    <li key={step.key} className="jb-step" data-state={closed && step.state === "current" ? "closed" : step.state}>
                        <span aria-hidden className="jb-step__dot"/>
                        <span className="jb-step__label">{step.label}</span>
                        <span className="sr-only">
                            {step.state === "done" ? " (concluída)" : step.state === "current" ? " (etapa atual)" : " (próxima)"}
                        </span>
                    </li>
                ))}
            </ol>
            {application.offerPending ? (
                <p className="jb-note">
                    Você recebeu uma proposta.{" "}
                    {application.companyPortalUrl ? (
                        <a href={application.companyPortalUrl} target="_blank" rel="noopener" className="relative z-10 font-medium underline">
                            Responda no portal da empresa ↗
                        </a>
                    ) : (
                        "A empresa vai falar com você pelo e-mail e telefone informados."
                    )}
                </p>
            ) : null}
        </article>
    );
}
