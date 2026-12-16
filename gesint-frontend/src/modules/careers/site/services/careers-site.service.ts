import type { CareersSite, CareersVacancy } from "@/modules/careers/shared/dto/careers.dto";
import { apiFetch } from "@/shared/lib/api.client";

const BASE = "/api/v1/public/careers";

class CareersSiteService {
    getSite(): Promise<CareersSite> {
        return apiFetch<CareersSite>(BASE, { skipAuth: true });
    }

    getVacancy(slug: string): Promise<CareersVacancy> {
        return apiFetch<CareersVacancy>(`${BASE}/${encodeURIComponent(slug)}`, { skipAuth: true });
    }
}

export const careersSiteService = new CareersSiteService();

export const careersSiteKeys = {
    site: ["careers-site"] as const,
    vacancy: (slug: string) => ["careers-site", "vacancy", slug] as const,
};
