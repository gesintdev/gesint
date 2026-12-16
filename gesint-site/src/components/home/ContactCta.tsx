import {StageCanvas} from "@/components/home/StageCanvas";
import {LineReveal, Reveal} from "@/components/motion";
import {ButtonLink, Container} from "@/components/ui";
import {links} from "@/lib/links";

/**
 * Fechamento da home: o palco volta, como um espelho do topo. A mesma luz líquida (sem o G), a frase final
 * grande em branco e o convite para conversar.
 */
export function ContactCta() {
    return (
        <section id="contato" data-header-tone="dark" className="scroll-mt-24 px-3 pt-6 pb-6 md:px-5 md:pb-5">
            <div className="relative overflow-hidden rounded-[36px] bg-stage text-white">
                <StageCanvas className="absolute inset-0"/>
                <Container className="relative">
                    <div className="flex min-h-[78svh] flex-col justify-end pt-28 pb-14 md:pb-20">
                        <p className="stage-eyebrow">Seu próximo passo</p>
                        <LineReveal
                            as="p"
                            inView
                            lines={["Mais fluidez na gestão.", "Mais tempo para pessoas."]}
                            className="stage-title mt-6 md:mt-8"
                        />
                        <Reveal delay={0.2} className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between md:mt-14">
                            <p className="max-w-[460px] text-lead text-white/70">Conheça o que faz sentido para o seu time.</p>
                            <ButtonLink href={links.contact} className="site-btn--stage w-fit">
                                Vamos conversar  ↗
                            </ButtonLink>
                        </Reveal>
                    </div>
                </Container>
            </div>
        </section>
    );
}
