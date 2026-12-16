"use client";

import {useEffect, useRef, type RefObject} from "react";

import {DESKTOP_QUERY, useMediaQuery} from "@/lib/use-media-query";

/**
 * Palco do topo da home, em WebGL2 e num shader só:
 * - luz líquida nos azuis da marca (ruído com distorção de domínio, a mesma família do painel do login),
 *   com um brilho que segue o cursor;
 * - o G metálico (`/brand/logo-metalic.avif`) desenhado como textura: ele se materializa no carregamento
 *   (dissolve pelo ruído), reflete a luz do fundo, tem um brilho de metal que corre pela superfície e,
 *   quando o cursor passa rápido, ondula e separa levemente as cores, como vidro refratando.
 *
 * O lugar do G vem de `gRef` (uma caixa vazia no layout). Só desenha com o palco na tela e a aba visível.
 * Com "reduzir movimento", um quadro parado. Sem WebGL, fica o fundo navy em CSS de quem usa.
 * No celular nem monta: o palco fica só no navy chapado (sem a luz e sem o G).
 */

const SOURCE = "/brand/logo-metalic.avif";

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uStir;
uniform sampler2D uG;
uniform vec4 uGRect;
uniform float uReady;
uniform float uIntro;
out vec4 frag;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
}

const vec3 BASE = vec3(0.039, 0.106, 0.180);  // #0a1b2e
const vec3 DEEP = vec3(0.039, 0.227, 0.420);  // #0a3a6b
const vec3 MAIN = vec3(0.000, 0.482, 1.000);  // #007bff
const vec3 LIGHT = vec3(0.176, 0.659, 0.969); // #2da8f7

void main() {
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 uv = px / uRes;
    float aspect = uRes.x / uRes.y;
    vec2 p = vec2(uv.x * aspect, uv.y) * 1.35;
    float t = uTime * 0.035;

    // Luz líquida: duas camadas de distorção de domínio.
    vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
    vec2 r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2) + t * 0.7), fbm(p + 2.2 * q + vec2(8.3, 2.8) - t * 0.5));
    float n = fbm(p + 2.6 * r);

    vec3 col = mix(BASE, DEEP, smoothstep(0.25, 0.85, n));
    col = mix(col, MAIN, smoothstep(0.55, 0.95, n) * 0.5 * clamp(length(q) * 1.1, 0.0, 1.0));
    col += LIGHT * pow(smoothstep(0.62, 1.0, n), 3.0) * 0.45;

    // Brilho que segue o cursor.
    vec2 m = (px - uMouse) / uRes.y;
    col += MAIN * exp(-dot(m, m) * 8.0) * 0.2;

    // Bordas mais escuras: o texto à esquerda continua legível, a luz se concentra à direita.
    float vignette = smoothstep(1.25, 0.15, length((uv - vec2(0.68, 0.45)) * vec2(aspect, 1.0)));
    col = mix(BASE * 0.85, col, 0.45 + 0.55 * vignette);

    // O G, como metal que reflete a luz do palco.
    vec2 gp = (px - uGRect.xy) / uGRect.zw;
    if (uReady > 0.5 && gp.x > -0.08 && gp.x < 1.08 && gp.y > -0.08 && gp.y < 1.08) {
        vec2 d = px - uMouse;
        float dist = length(d);
        float ripple = sin(dist * 0.05 - uTime * 4.0) * exp(-dist * 0.007) * uStir;
        vec2 warp = (r - 0.5) * 0.018 + (d / max(dist, 1.0)) * ripple * 0.025;
        vec2 guv = gp + warp;
        float ca = 0.002 + uStir * 0.008;
        vec4 g = texture(uG, guv);
        float red = texture(uG, guv + vec2(ca, 0.0)).r;
        float blue = texture(uG, guv - vec2(ca, 0.0)).b;
        vec3 gc = vec3(red, g.g, blue);
        float lum = dot(gc, vec3(0.299, 0.587, 0.114));
        vec3 metal = mix(DEEP * 0.9, LIGHT, smoothstep(0.1, 0.85, lum));
        metal = mix(metal, vec3(0.92, 0.97, 1.0), pow(lum, 2.6) * 0.85);
        // Faixa de brilho que atravessa o metal, devagar.
        float band = gp.x * 0.8 + gp.y * 0.55 - fract(uTime * 0.06) * 2.8 + 0.5;
        metal += vec3(0.75, 0.88, 1.0) * smoothstep(0.09, 0.0, abs(band)) * (0.25 + 0.6 * lum);
        // Um pouco da luz do fundo refletida.
        metal = mix(metal, col * 1.7 + LIGHT * 0.1, 0.2);
        // Materializa: cada ponto aparece numa hora, pelo ruído.
        float reveal = smoothstep(n - 0.08, n + 0.08, uIntro * 1.25 - 0.1);
        col = mix(col, metal, g.a * reveal);
        // Contorno de luz enquanto ainda está se formando.
        col += LIGHT * g.a * (1.0 - reveal) * smoothstep(0.0, 0.25, uIntro) * 0.35;
    }

    // Grão fino, para o gradiente não fazer faixas.
    col += (hash(px + fract(uTime) * 91.7) - 0.5) * 0.022;
    frag = vec4(col, 1.0);
}
`;

/** `gRef` é opcional: sem ele, o palco é só a luz (o fechamento da home usa assim). Só no desktop. */
export function StageCanvas({gRef, className = ""}: {gRef?: RefObject<HTMLElement | null>; className?: string}) {
    const isDesktop = useMediaQuery(DESKTOP_QUERY);
    return isDesktop ? <StageLight gRef={gRef} className={className}/> : null;
}

function StageLight({gRef, className}: {gRef?: RefObject<HTMLElement | null>; className: string}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const gl = canvas.getContext("webgl2", {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance"});
        if (!gl) return;
        const program = linkProgram(gl);
        if (!program) return;

        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(program, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.useProgram(program);

        const u = (name: string) => gl.getUniformLocation(program, name);
        const uRes = u("uRes");
        const uTime = u("uTime");
        const uMouse = u("uMouse");
        const uStir = u("uStir");
        const uGRect = u("uGRect");
        const uReady = u("uReady");
        const uIntro = u("uIntro");
        gl.uniform1i(u("uG"), 0);

        const texture = gl.createTexture();
        let ready = false;
        let introStart = -1;
        let frame = 0;
        let visible = true;
        const mouse = {x: 0, y: 0, tx: 0, ty: 0, stir: 0, seen: false};

        const draw = (time: number) => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            const bw = Math.max(1, Math.round(w * dpr));
            const bh = Math.max(1, Math.round(h * dpr));
            if (canvas.width !== bw || canvas.height !== bh) {
                canvas.width = bw;
                canvas.height = bh;
            }
            if (!mouse.seen) {
                mouse.tx = w * 0.72;
                mouse.ty = h * 0.4;
            }
            mouse.x += (mouse.tx - mouse.x) * 0.08;
            mouse.y += (mouse.ty - mouse.y) * 0.08;
            mouse.stir *= 0.94;

            const box = canvas.getBoundingClientRect();
            const g = gRef?.current?.getBoundingClientRect();
            gl.viewport(0, 0, bw, bh);
            gl.uniform2f(uRes, bw, bh);
            gl.uniform1f(uTime, still ? 20 : time / 1000);
            gl.uniform2f(uMouse, mouse.x * dpr, mouse.y * dpr);
            gl.uniform1f(uStir, still ? 0 : Math.min(1, mouse.stir));
            if (g && g.width && g.height) {
                // Flutuação: sobe e desce devagar (~7s) com um leve balanço de lado, fora de fase.
                const t = still ? 0 : time / 1000;
                const floatY = Math.sin(t * 0.9) * g.height * 0.022;
                const floatX = Math.sin(t * 0.55 + 1.3) * g.width * 0.012;
                gl.uniform4f(
                    uGRect,
                    (g.left - box.left + floatX) * dpr,
                    (g.top - box.top + floatY) * dpr,
                    g.width * dpr,
                    g.height * dpr,
                );
            }
            gl.uniform1f(uReady, ready ? 1 : 0);
            if (ready && introStart < 0) introStart = time;
            const intro = still ? 1 : ready ? Math.min(1, (time - introStart) / 2600) : 0;
            // Desacelera no fim, como as entradas do site.
            gl.uniform1f(uIntro, 1 - Math.pow(1 - intro, 3));
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };

        const loop = (time: number) => {
            frame = requestAnimationFrame(loop);
            if (!visible || document.hidden) return;
            draw(time);
        };

        const onMove = (event: PointerEvent) => {
            const box = canvas.getBoundingClientRect();
            const x = event.clientX - box.left;
            const y = event.clientY - box.top;
            if (mouse.seen) mouse.stir += Math.hypot(x - mouse.tx, y - mouse.ty) / 260;
            mouse.tx = x;
            mouse.ty = y;
            mouse.seen = true;
        };

        const image = new Image();
        image.decoding = "async";
        if (gRef) image.src = SOURCE;
        (gRef ? image.decode() : Promise.reject(new Error("sem G")))
            .then(() => {
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                ready = true;
                if (still) draw(0);
            })
            .catch(() => {
                /* Sem a imagem, o palco segue só com a luz. */
            });

        // Só anima com o palco na tela.
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
        });
        observer.observe(canvas);

        const onResize = () => draw(0);
        if (still) {
            draw(0);
            window.addEventListener("resize", onResize);
        } else {
            frame = requestAnimationFrame(loop);
            window.addEventListener("pointermove", onMove, {passive: true});
        }

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            window.removeEventListener("resize", onResize);
            window.removeEventListener("pointermove", onMove);
            gl.deleteTexture(texture);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
        };
    }, [gRef]);

    return <canvas ref={canvasRef} aria-hidden className={`size-full ${className}`}/>;
}

function linkProgram(gl: WebGL2RenderingContext) {
    const program = gl.createProgram();
    for (const [type, source] of [
        [gl.VERTEX_SHADER, VERT],
        [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            if (process.env.NODE_ENV !== "production") console.error("[Stage] shader", gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
    }
    return program;
}
