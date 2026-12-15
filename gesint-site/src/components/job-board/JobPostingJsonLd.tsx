import {CONFIDENTIAL_COMPANY} from "@/job-board/format";
import type {JobDetail} from "@/job-board/types";

const EMPLOYMENT_TYPE: Record<string, string> = {
    CLT: "FULL_TIME",
    PJ: "CONTRACTOR",
    ESTAGIO: "INTERN",
    TEMPORARIO: "TEMPORARY",
    FREELANCER: "CONTRACTOR",
};

/**
 * JSON-LD `JobPosting` (Google for Jobs), só quando a empresa deixou ligado na vaga. O `<` é escapado para o
 * texto da vaga nunca fechar a tag `<script>`.
 */
export function JobPostingJsonLd({job, url}: {job: JobDetail; url: string}) {
    if (!job.publishGoogleJobs) return null;
    const summary = job.summary;
    const description = [job.description, job.activities, job.assignments, job.requirements, job.benefits]
        .filter(Boolean)
        .join("\n\n");
    const data: Record<string, unknown> = {
        "@context": "https://schema.org/",
        "@type": "JobPosting",
        title: summary.jobTitle,
        description: description || summary.jobTitle,
        datePosted: summary.publishedAt ?? undefined,
        validThrough: job.expectedCompletionDate ? `${job.expectedCompletionDate}T23:59:59-03:00` : undefined,
        employmentType: summary.contractType ? EMPLOYMENT_TYPE[summary.contractType] : undefined,
        directApply: true,
        url,
        hiringOrganization: {
            "@type": "Organization",
            name: summary.confidential || !summary.companyName ? CONFIDENTIAL_COMPANY : summary.companyName,
        },
    };
    if (summary.cityName || summary.stateCode) {
        data.jobLocation = {
            "@type": "Place",
            address: {
                "@type": "PostalAddress",
                addressLocality: summary.cityName ?? undefined,
                addressRegion: summary.stateCode ?? undefined,
                addressCountry: "BR",
            },
        };
    }
    if (summary.workModality === "REMOTO") {
        data.jobLocationType = "TELECOMMUTE";
        data.applicantLocationRequirements = {"@type": "Country", name: "Brasil"};
    }
    const salary = summary.salaryMax ?? summary.salaryMin;
    if (salary != null) {
        data.baseSalary = {
            "@type": "MonetaryAmount",
            currency: "BRL",
            value: {
                "@type": "QuantitativeValue",
                minValue: summary.salaryMin ?? undefined,
                maxValue: summary.salaryMax ?? undefined,
                value: summary.salaryMin != null && summary.salaryMax != null ? undefined : salary,
                unitText: "MONTH",
            },
        };
    }
    const json = JSON.stringify(data).replace(/</g, "\\u003c");
    return <script type="application/ld+json" dangerouslySetInnerHTML={{__html: json}}/>;
}
