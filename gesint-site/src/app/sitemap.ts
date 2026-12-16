import type {MetadataRoute} from "next";

import {parseFilters} from "@/job-board/filters";
import {siteUrl} from "@/lib/site-url";
import {searchJobs} from "@/server/job-board/backend";

const MAX_PAGES = 25;

/** Páginas institucionais e as vagas abertas do Portal de Vagas (Google for Jobs também lê pelo sitemap). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const entries: MetadataRoute.Sitemap = [
        {url: siteUrl("/"), changeFrequency: "weekly", priority: 1},
        {url: siteUrl("/vagas"), changeFrequency: "hourly", priority: 0.9},
        {url: siteUrl("/contato"), changeFrequency: "yearly", priority: 0.4},
        {url: siteUrl("/privacidade"), changeFrequency: "yearly", priority: 0.2},
        {url: siteUrl("/termos"), changeFrequency: "yearly", priority: 0.2},
    ];
    const companies = new Set<string>();
    try {
        const base = parseFilters({ordem: "recentes"});
        for (let page = 1; page <= MAX_PAGES; page++) {
            const result = await searchJobs({...base, page});
            for (const job of result.items) {
                entries.push({
                    url: siteUrl(`/vagas/${job.publicSlug}`),
                    lastModified: job.publishedAt ?? undefined,
                    changeFrequency: "daily",
                    priority: 0.8,
                });
                if (job.companySlug) companies.add(job.companySlug);
            }
            if (page * result.size >= result.total) break;
        }
    } catch (error) {
        console.error("[sitemap] vagas", error instanceof Error ? error.message : "falha");
    }
    for (const slug of companies) {
        entries.push({url: siteUrl(`/vagas/empresa/${slug}`), changeFrequency: "daily", priority: 0.6});
    }
    return entries;
}
