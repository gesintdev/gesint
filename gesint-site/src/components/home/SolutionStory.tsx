import {Reveal} from "@/components/motion";
import {Container, Divider, Eyebrow, SectionTitle} from "@/components/ui";
import {links} from "@/lib/links";

type Product = {
    name: string;
    title: [string, string];
    description: string;
    items: string[];
};

/** Na ordem dos símbolos do granulado (GDustBackground): documento, pessoas e relógio. */
const products: Product[] = [
    {
        name: "Departamento pessoal",
        title: ["Organização para as rotinas", "que não podem esperar."],
        description: "Admissão, férias, afastamentos e folha num fluxo só, com os documentos no lugar certo.",
        items: ["Admissões e documentos", "Férias e afastamentos", "Rotinas do colaborador"],
    },
    {
        name: "Recursos humanos",
        title: ["Mais proximidade com as pessoas.", "Mais espaço para o seu time."],
        description: "Recrutamento, experiência, desenvolvimento e comunicação, do primeiro contato ao dia a dia.",
        items: ["Informações dos colaboradores", "Jornada na empresa", "Comunicação com as pessoas"],
    },
    {
        name: "Gestão de ponto",
        title: ["A jornada acompanhada de perto,", "antes de virar passivo."],
        description: "Registro de qualquer aparelho, banco de horas e os limites da CLT conferidos enquanto o dia acontece.",
        items: ["Banco de horas e espelho de ponto", "Limites da CLT em tempo real", "Avisos ao colaborador e ao RH"],
    },
];

/**
 * Soluções em rolagem: cada produto ocupa uma tela à esquerda e, à direita, o granulado da página
 * (GDustBackground) sai do G e desenha o símbolo dele. A caixa da direita é só o lugar do desenho.
 * No celular (sem granulado), os produtos ficam empilhados.
 */
export function SolutionStory() {
    return (
        <section id="solucoes" className="scroll-mt-20">
            <Container>
                <Reveal className="flex flex-col gap-4 pt-14 md:pt-16 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <Eyebrow>SOLUÇÕES QUE TRABALHAM JUNTAS</Eyebrow>
                        <SectionTitle className="mt-4">
                            Do operacional ao humano.
                            <br/>
                            Tudo se conecta.
                        </SectionTitle>
                    </div>
                    <p className="max-w-[360px] text-lead text-muted">
                        Um só cadastro e uma só visão: DP, RH e ponto falam a mesma língua.
                    </p>
                </Reveal>

                <div data-gdust="story" className="relative grid lg:grid-cols-2">
                    <ol className="grid gap-4 py-10 lg:gap-0 lg:py-0">
                        {products.map((product, index) => (
                            <li key={product.name} className="flex lg:min-h-screen lg:items-center">
                                <Reveal className="w-full max-w-[480px] rounded-md bg-white p-6 shadow-hairline lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
                                    <p className="flex items-center gap-3 text-label text-muted">
                                        <span className="tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                                        <span aria-hidden className="h-px w-8 bg-line"/>
                                        <span className="font-medium tracking-wide text-brand uppercase">{product.name}</span>
                                    </p>
                                    <h3 className="mt-5 text-title font-light leading-[1.2] text-ink md:text-feature-lg">
                                        {product.title[0]}
                                        <br/>
                                        {product.title[1]}
                                    </h3>
                                    <p className="mt-4 text-body text-muted">{product.description}</p>
                                    <Divider className="mt-7"/>
                                    <ul className="mt-5 flex flex-col gap-3.5">
                                        {product.items.map((item) => (
                                            <li key={item} className="flex text-ui text-ink">
                                                <span aria-hidden className="w-6 shrink-0 text-brand">—</span>
                                                {item}
                                            </li>
                                        ))}
                                    </ul>
                                    <a href={links.features} className="group/link mt-7 inline-flex text-small font-medium text-ink hover:text-brand">
                                        Conhecer solução
                                        <span aria-hidden className="ml-1.5 transition-transform duration-300 group-hover/link:translate-x-0.5">
                                            →
                                        </span>
                                    </a>
                                </Reveal>
                            </li>
                        ))}
                    </ol>
                    <div aria-hidden className="hidden lg:block">
                        <div className="sticky top-[var(--spacing-header-lg)] flex h-[calc(100vh-var(--spacing-header-lg))] items-center justify-center">
                            <div data-gdust="art" className="aspect-square w-full max-w-[520px]"/>
                        </div>
                    </div>
                </div>

                <Reveal>
                    <p className="pt-6 pb-14 text-ui text-muted md:pb-16">
                        Uma experiência pensada para conectar quem cuida da empresa a quem faz parte dela.
                    </p>
                </Reveal>
            </Container>
        </section>
    );
}
