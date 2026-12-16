import type { ReactNode } from "react";

/**
 * Remonta a cada navegação (o layout não): só o conteúdo do formulário anima a entrada, em cascata
 * (título, depois cada linha do formulário — `.login-main__content` no globals.css). Os formulários não
 * animam por conta própria. Só opacidade e transform (compositor): `filter: blur` trava no Firefox.
 */
export default function AuthTemplate({ children }: { children: ReactNode }) {
    return <div className="login-main__content">{children}</div>;
}
