import {ArrowUpRightIcon, ClockIcon, PinIcon, WalletIcon} from "@/components/collaborator-portal/icons";
import {SmartLink} from "@/components/SmartLink";
import {CompanyLogo} from "@/components/job-board/CompanyLogo";
import {
    companyLabel,
    CONTRACT_LABELS,
    locationLabel,
    MODALITY_LABELS,
    postedLabel,
    salaryLabel,
    SENIORITY_LABELS,
} from "@/job-board/format";
import type {JobSummary} from "@/job-board/types";

/**
 * Vaga na lista, em grade: empresa no topo, título em destaque, local e salário com ícones e as etiquetas no pé.
 * O cartão inteiro é o link (o título estica a área clicável); ao passar o mouse, sobe e mostra a seta.
 */
export function JobCard({job}: {job: JobSummary}) {
    const salary = salaryLabel(job);
    const posted = postedLabel(job.publishedAt);
    const company = companyLabel(job);
    return (
        <article className="jb-card group">
            <div className="flex items-center gap-3">
                <CompanyLogo companySlug={job.companySlug} companyName={company} hasLogo={job.companyHasLogo}/>
                <p className="jb-card__company">{company}</p>
                <ArrowUpRightIcon className="jb-card__arrow"/>
            </div>
            <h3 className="jb-card__title">
                <SmartLink href={`/vagas/${job.publicSlug}`}>{job.jobTitle}</SmartLink>
            </h3>
            <ul className="jb-card__meta">
                <li>
                    <PinIcon className="size-4"/>
                    {locationLabel(job)}
                </li>
                {salary ? (
                    <li className="jb-card__salary">
                        <WalletIcon className="size-4"/>
                        {salary}
                    </li>
                ) : null}
            </ul>
            <div className="jb-card__foot">
                <JobTags job={job}/>
                {posted ? (
                    <span className="jb-card__posted">
                        <ClockIcon className="size-3.5"/>
                        {posted}
                    </span>
                ) : null}
            </div>
        </article>
    );
}

export function JobTags({job}: {job: JobSummary}) {
    return (
        <div className="jb-tags">
            {job.workModality ? <span className="jb-tag jb-tag--accent">{MODALITY_LABELS[job.workModality]}</span> : null}
            {job.contractType ? <span className="jb-tag">{CONTRACT_LABELS[job.contractType]}</span> : null}
            {job.seniorityLevel ? <span className="jb-tag">{SENIORITY_LABELS[job.seniorityLevel]}</span> : null}
            {job.affirmativePcd ? <span className="jb-tag jb-tag--success">Vaga afirmativa PcD</span> : null}
        </div>
    );
}
