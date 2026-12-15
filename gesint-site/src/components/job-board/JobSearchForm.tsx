import {type JobFilters, JOBS_PATH} from "@/job-board/filters";
import type {JobLocation} from "@/job-board/types";

const UFS = [
    "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ",
    "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

/**
 * Busca principal: cargo ou palavra-chave, cidade (com sugestões das cidades que têm vaga) e UF. Formulário
 * `GET` comum: funciona sem JavaScript e o resultado fica na URL. Os outros filtros seguem em campos ocultos.
 */
export function JobSearchForm({
    filters,
    locations,
    action = JOBS_PATH,
}: {
    filters: JobFilters;
    locations: JobLocation[];
    action?: string;
}) {
    return (
        <form action={action} method="get" role="search" className="jb-search">
            <label className="jb-search__field">
                <span className="sr-only">Cargo, área ou palavra-chave</span>
                <SearchIcon/>
                <input
                    name="q"
                    defaultValue={filters.q}
                    placeholder="Cargo, área ou palavra-chave"
                    maxLength={80}
                    className="jb-search__input"
                    autoComplete="off"
                />
            </label>
            <label className="jb-search__field">
                <span className="sr-only">Cidade</span>
                <PinIcon/>
                <input
                    name="cidade"
                    defaultValue={filters.city}
                    placeholder="Cidade"
                    maxLength={80}
                    list="jb-cities"
                    className="jb-search__input"
                    autoComplete="off"
                />
                <datalist id="jb-cities">
                    {locations.map((item) => (
                        <option key={`${item.cityName}-${item.stateCode}`} value={item.cityName}>
                            {`${item.cityName}, ${item.stateCode}`}
                        </option>
                    ))}
                </datalist>
            </label>
            <label className="jb-search__field">
                <span className="sr-only">UF</span>
                <select name="uf" defaultValue={filters.uf} className="jb-search__select">
                    <option value="">UF</option>
                    {UFS.map((uf) => (
                        <option key={uf} value={uf}>
                            {uf}
                        </option>
                    ))}
                </select>
            </label>
            <HiddenFilters filters={filters} skip={["q", "cidade", "uf"]}/>
            <button type="submit" className="site-btn site-btn--primary justify-center">
                Buscar vagas
            </button>
        </form>
    );
}

/** Mantém os demais filtros ao enviar um formulário que só mexe em parte deles. */
export function HiddenFilters({filters, skip}: {filters: JobFilters; skip: string[]}) {
    const fields: [string, string][] = [];
    const add = (name: string, value: string) => {
        if (value && !skip.includes(name)) fields.push([name, value]);
    };
    add("q", filters.q);
    add("cidade", filters.city);
    add("uf", filters.uf);
    add("modelo", filters.modalities.join(","));
    add("contrato", filters.contracts.join(","));
    add("nivel", filters.seniorities.join(","));
    add("salario", filters.salaryMin ? String(filters.salaryMin) : "");
    add("com_salario", filters.withSalary ? "1" : "");
    add("publicada", filters.postedWithin);
    add("pcd", filters.pcd ? "1" : "");
    add("empresa", filters.company);
    add("ordem", filters.sort !== "relevancia" ? filters.sort : "");
    return (
        <>
            {fields.map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value}/>
            ))}
        </>
    );
}

function SearchIcon() {
    return (
        <svg aria-hidden viewBox="0 0 20 20" className="size-[18px] shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="9" cy="9" r="5.5"/>
            <path d="m13.2 13.2 3.3 3.3" strokeLinecap="round"/>
        </svg>
    );
}

function PinIcon() {
    return (
        <svg aria-hidden viewBox="0 0 20 20" className="size-[18px] shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M10 17s5-4.6 5-8.5A5 5 0 0 0 5 8.5C5 12.4 10 17 10 17Z" strokeLinejoin="round"/>
            <circle cx="10" cy="8.5" r="1.8"/>
        </svg>
    );
}
