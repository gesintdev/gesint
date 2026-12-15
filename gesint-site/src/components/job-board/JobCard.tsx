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

/** Vaga na lista: o cartão inteiro é o link (o título estica a área clicável). */
export function JobCard({job}: {job: JobSummary}) {
    const salary = salaryLabel(job);
    const posted = postedLabel(job.publishedAt);
    const company = companyLabel(job);
    return (
        <article className="jb-card">
            <CompanyLogo companySlug={job.companySlug} companyName={company} hasLogo={job.companyHasLogo}/>
            <div className="min-w-0 flex-1">
                <h3 className="jb-card__title">
                    <SmartLink href={`/vagas/${job.publicSlug}`}>{job.jobTitle}</SmartLink>
                </h3>
                <p className="jb-card__company">{company}</p>
                <p className="jb-card__meta">
                    <span>{locationLabel(job)}</span>
                    {salary ? <span className="jb-card__salary">{salary}</span> : null}
                    {posted ? <span>{posted}</span> : null}
                </p>
                <JobTags job={job}/>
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
