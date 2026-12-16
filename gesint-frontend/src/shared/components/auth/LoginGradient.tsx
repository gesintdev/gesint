"use client";

import {useEffect, useRef, useState} from "react";

/**
 * Gradiente animado do painel da marca no login: luz azul que escorre devagar (ruído com distorção de
 * domínio) e um brilho que segue o cursor com atraso. WebGL com um shader só, em meia resolução e até
 * 30 quadros por segundo; pausa com a aba escondida. Com "reduzir movimento", um quadro parado.
 * As cores saem dos tokens do tema (--gesint-primary-950, --gesint-primary, --gesint-primary-light).
 * Sem WebGL, nada é desenhado e acendem os brilhos em CSS do LoginStage (`data-failed`).
 */

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform vec3 uBase;
uniform vec3 uMain;
uniform vec3 uLight;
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
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
    return v;
}

void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * 1.6;
    float t = uTime * 0.05;
    vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
    float n = fbm(p + 2.2 * q + vec2(t * 0.6, -t * 0.4));

    // Faixas largas de azul sobre o fundo escuro, mais fortes no alto à direita (onde fica o G).
    float band = smoothstep(0.35, 0.85, n);
    float corner = smoothstep(1.25, 0.1, distance(uv, vec2(0.85, 0.85)));
    vec3 color = mix(uBase, uMain, band * 0.55 * (0.45 + 0.55 * corner));
    color = mix(color, uLight, smoothstep(0.62, 0.95, n) * 0.22 * corner);

    // Brilho que segue o cursor, bem difuso.
    vec2 aspect = vec2(uRes.x / uRes.y, 1.0);
    float glow = exp(-6.0 * dot((uv - uPointer) * aspect, (uv - uPointer) * aspect));
    color += uMain * glow * 0.16;

    // Escurece as bordas para o texto do painel continuar legível.
    float vignette = smoothstep(1.15, 0.35, distance(uv, vec2(0.55, 0.5)));
    color = mix(uBase, color, 0.55 + 0.45 * vignette);
    frag = vec4(color, 1.0);
}
`;

/** Lê um token de cor do tema como rgb 0..1 (o navegador resolve hex, oklch, color-mix...). */
function themeColor(element: HTMLElement, token: string): [number, number, number] {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    probe.style.display = "none";
    element.appendChild(probe);
    const match = getComputedStyle(probe).color.match(/[\d.]+/g) ?? ["0", "0", "0"];
    probe.remove();
    const [r, g, b] = match.slice(0, 3).map(Number);
    // Espaços como oklab/oklch voltam fora da faixa 0..255; nesse caso cai no azul escuro padrão.
    if ([r, g, b].some((value) => Number.isNaN(value))) return [0.03, 0.09, 0.2];
    const scale = r > 1 || g > 1 || b > 1 ? 255 : 1;
    return [r / scale, g / scale, b / scale];
}

export function LoginGradient() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    // pending: nada desenhado ainda; ready: primeiro quadro pronto; failed: sem WebGL (acendem os brilhos em CSS).
    const [status, setStatus] = useState<"pending" | "ready" | "failed">("pending");

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const gl = canvas.getContext("webgl2", {alpha: false, antialias: false, depth: false, stencil: false});
        if (!gl) return setStatus("failed");
        const program = linkProgram(gl);
        if (!program) return setStatus("failed");

        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(program, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.useProgram(program);

        const uRes = gl.getUniformLocation(program, "uRes");
        const uTime = gl.getUniformLocation(program, "uTime");
        const uPointer = gl.getUniformLocation(program, "uPointer");
        const host = canvas.parentElement ?? canvas;
        gl.uniform3fv(gl.getUniformLocation(program, "uBase"), themeColor(host, "--gesint-primary-950"));
        gl.uniform3fv(gl.getUniformLocation(program, "uMain"), themeColor(host, "--gesint-primary"));
        gl.uniform3fv(gl.getUniformLocation(program, "uLight"), themeColor(host, "--gesint-primary-light"));

        const pointer = {x: 0.75, y: 0.7, tx: 0.75, ty: 0.7};
        let frame = 0;
        let last = 0;

        const draw = (time: number) => {
            const scale = 0.5;
            const w = Math.max(1, Math.round(canvas.clientWidth * scale));
            const h = Math.max(1, Math.round(canvas.clientHeight * scale));
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            pointer.x += (pointer.tx - pointer.x) * 0.04;
            pointer.y += (pointer.ty - pointer.y) * 0.04;
            gl.viewport(0, 0, w, h);
            gl.uniform2f(uRes, w, h);
            gl.uniform1f(uTime, still ? 12 : time / 1000);
            gl.uniform2f(uPointer, pointer.x, pointer.y);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };

        const loop = (time: number) => {
            frame = requestAnimationFrame(loop);
            if (document.hidden || time - last < 33) return;
            last = time;
            draw(time);
        };

        const onMove = (event: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            pointer.tx = (event.clientX - rect.left) / rect.width;
            pointer.ty = 1 - (event.clientY - rect.top) / rect.height;
        };
        const onResize = () => draw(0);

        draw(0);
        setStatus("ready");
        if (still) {
            window.addEventListener("resize", onResize);
        } else {
            frame = requestAnimationFrame(loop);
            window.addEventListener("pointermove", onMove, {passive: true});
        }

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("resize", onResize);
            window.removeEventListener("pointermove", onMove);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="login-stage__gradient"
            data-ready={status === "ready" ? "" : undefined}
            data-failed={status === "failed" ? "" : undefined}
        />
    );
}

function linkProgram(gl: WebGL2RenderingContext) {
    const program = gl.createProgram();
    const shaders = [
        [gl.VERTEX_SHADER, VERT],
        [gl.FRAGMENT_SHADER, FRAG],
    ] as const;
    for (const [type, source] of shaders) {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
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
