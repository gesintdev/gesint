type PageScroller = {
    scrollTo: (target: number, options?: {duration?: number; immediate?: boolean}) => void;
};

let active: PageScroller | null = null;

/** A rolagem macia do site registra o controlador aqui. Sem ele, o clique usa a rolagem nativa. */
export function bindPageScroll(scroller: PageScroller | null) {
    active = scroller;
}

export function scrollPageToTop() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (active && !reduce) {
        active.scrollTo(0, {duration: 1.1});
        return;
    }
    window.scrollTo({top: 0, behavior: reduce ? "auto" : "smooth"});
}
