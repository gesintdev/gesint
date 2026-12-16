/** Cartão da conta enquanto a tela carrega: o mesmo cartão, só com o spinner (no popup, aparece já na abertura). */
export function AccountLoading() {
    return (
        <section className="account-card account-card--loading" aria-busy="true">
            <span className="account-spinner" role="status" aria-label="Carregando"/>
        </section>
    );
}
