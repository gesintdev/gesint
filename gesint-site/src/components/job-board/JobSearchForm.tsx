import {PinIcon, SearchIcon} from "@/components/collaborator-portal/icons";
import {Listbox} from "@/components/Listbox";
import {type JobFilters, JOBS_PATH} from "@/job-board/filters";
import {UFS} from "@/job-board/format";
import type {JobLocation} from "@/job-board/types";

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
                <SearchIcon className="size-[18px] text-muted"/>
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
                <PinIcon className="size-[18px] text-muted"/>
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
            <div className="jb-search__field jb-search__field--uf">
                <Listbox
                    name="uf"
                    aria-label="Estado (UF)"
                    variant="bare"
                    defaultValue={filters.uf}
                    placeholder="UF"
                    columns={4}
                    align="end"
                    options={[{value: "", label: "Todas as UFs"}, ...UFS.map((uf) => ({value: uf, label: uf}))]}
                />
            </div>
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
