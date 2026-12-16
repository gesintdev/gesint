type PageScroller = {
    scrollTo: (target: number, options?: {duration?: number; immediate?: boolean; force?: boolean}) => void;
};

let active: PageScroller | null = null;

/** A rolagem macia do site registra o controlador aqui. Sem ele, o clique usa a rolagem nativa. */
export function bindPageScroll(scroller: PageScroller | null) {
    active = scroller;
}

/**
 * Trecho preso (sticky) que a ida automática pode pular: enquanto a página atravessa, quem o registrou congela
 * o que se move dentro dele (`freeze(true)`), e então a tela fica igual do começo ao fim do trecho. Pular esse
 * pedaço não aparece, e o carrossel não passa de lado no caminho. Ex.: o trilho de soluções da home.
 */
type PinnedZone = {
    /** Começo e fim do trecho preso, em px do documento; `null` quando não está preso (celular). */
    range: () => {start: number; end: number} | null;
    freeze: (frozen: boolean) => void;
};

const zones = new Set<PinnedZone>();

export function registerPinnedZone(zone: PinnedZone) {
    zones.add(zone);
    return () => {
        zones.delete(zone);
    };
}

/** Começa devagar, acelera e chega devagar: a ida até uma seção não dá tranco. */
function easeInOutCubic(t: number) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Duração pela distância vista: perto, 1,1 s; a cada tela a mais, um pouco mais, até 2,4 s. */
function durationFor(distance: number) {
    const screens = Math.abs(distance) / Math.max(window.innerHeight, 1);
    return Math.min(2.4, 1.1 + screens * 0.16);
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let cancelCurrent: (() => void) | null = null;

/** Rola a página até `top` (px do documento): macio, no tempo da distância e pulando os trechos presos. */
export function scrollPageTo(top: number) {
    const scroller = active;
    const target = Math.max(0, Math.min(top, document.documentElement.scrollHeight - window.innerHeight));
    if (!scroller || prefersReducedMotion()) {
        window.scrollTo({top: target, behavior: prefersReducedMotion() ? "auto" : "smooth"});
        return;
    }
    cancelCurrent?.();

    const start = window.scrollY;
    const low = Math.min(start, target);
    const high = Math.max(start, target);
    // Trechos presos no caminho (só a parte entre a origem e o destino), em ordem.
    const skips = [...zones]
        .map((zone) => ({zone, range: zone.range()}))
        .filter((item): item is {zone: PinnedZone; range: {start: number; end: number}} => item.range !== null)
        .map(({zone, range}) => ({zone, start: Math.max(range.start, low), end: Math.min(range.end, high)}))
        .filter((skip) => skip.end > skip.start)
        .sort((a, b) => a.start - b.start);
    const skipped = skips.reduce((total, skip) => total + (skip.end - skip.start), 0);
    const direction = target >= start ? 1 : -1;
    const visible = high - low - skipped;

    // Posição vista (sem os trechos presos) -> posição real da página.
    const actualAt = (seen: number) => {
        let position = low + seen;
        for (const skip of skips) {
            if (position >= skip.start) position += skip.end - skip.start;
        }
        return Math.min(position, high);
    };

    skips.forEach((skip) => skip.zone.freeze(true));
    const duration = durationFor(visible) * 1000;
    const startedAt = performance.now();
    let frame = 0;

    const finish = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("wheel", finish);
        window.removeEventListener("touchstart", finish);
        window.removeEventListener("keydown", finish);
        skips.forEach((skip) => skip.zone.freeze(false));
        cancelCurrent = null;
    };
    cancelCurrent = finish;
    // Roda, toque ou teclado no meio do caminho devolvem a rolagem para a pessoa.
    window.addEventListener("wheel", finish, {passive: true});
    window.addEventListener("touchstart", finish, {passive: true});
    window.addEventListener("keydown", finish);

    const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = easeInOutCubic(progress);
        const seen = direction > 0 ? eased * visible : (1 - eased) * visible;
        scroller.scrollTo(actualAt(seen), {immediate: true, force: true});
        if (progress < 1) frame = requestAnimationFrame(step);
        else finish();
    };
    frame = requestAnimationFrame(step);
}

export function scrollPageToTop() {
    scrollPageTo(0);
}
