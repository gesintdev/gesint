/** Enquanto os dados do colaborador chegam do backend. */
export function PortalLoading({label = "Carregando seus dados…"}: {label?: string}) {
    return (
        <p role="status" className="cp-muted mt-7 md:mt-9">
            {label}
        </p>
    );
}
