import {LoginGradient} from "@/shared/components/auth/LoginGradient";
import {LoginMark} from "@/shared/components/auth/LoginMark";

/**
 * Camada decorativa do painel da marca no login: gradiente animado (LoginGradient, WebGL), grade
 * pontilhada e o "G" metálico (LoginMark), que entra devagar, flutua e acompanha o cursor.
 * Sem WebGL, os brilhos em CSS ficam no lugar do gradiente.
 *
 * O resto é CSS (`.login-stage*` no globals.css) e respeita `prefers-reduced-motion`. O "G" é
 * background-image, não <img>: abaixo de 1024px o painel inteiro é `display: none`, e um <img>
 * escondido ainda seria baixado.
 */
export function LoginStage() {
    return (
        <div className="login-stage" aria-hidden="true">
            <LoginGradient />
            <div className="login-stage__grid" />
            <div className="login-stage__glow login-stage__glow--a" />
            <div className="login-stage__glow login-stage__glow--b" />
            <LoginMark />
        </div>
    );
}
