"use client";

import {usePathname} from "next/navigation";
import {useEffect, useRef} from "react";

import {isJobBoardPath, isPortalAppPath} from "@/collaborator-portal/routes";
import {DESKTOP_QUERY, useMediaQuery} from "@/lib/use-media-query";

/**
 * Marca d'água do site: o "G" metálico (`/brand/logo-metalic.avif`) em triângulos soltos.
 *
 * O formato sai da transparência da imagem. Cada triângulo é uma peça de vitral,
 * entre cinza e azul, com peso próprio, e flutua em volta do seu ponto
 * no G, então o conjunto lê a letra sem virar um bloco. O desenho é WebGL. O cursor,
 * quando se move, atravessa uma fatia dessa poeira e joga os triângulos para a frente;
 * eles voltam devagar para a órbita. Esse deslocamento é o único cálculo por triângulo
 * no JavaScript, e só para os que foram atingidos.
 * A primeira tela de rolagem abre o G. O resto da página aproxima, como um zoom
 * dentro dos triângulos. Ao voltar ao topo, eles formam o G de novo.
 * Só no desktop. Com "reduzir movimento", fica parado, desenhado uma vez.
 * Não aparece na área logada do Portal do Colaborador (ferramenta de trabalho, fundo liso).
 */

const SOURCE = "/brand/logo-metalic.avif";
/** Altura (px) em que a imagem é amostrada. */
const SAMPLE_HEIGHT = 360;
/** Poucos o bastante para sobrar ar entre os triângulos, muitos o bastante para o G aparecer. */
const MAX_PARTICLES = 4600;
/** Fração de triângulos soltos, ainda perto do G. */
const STRAY_RATIO = 0.04;
/** Parte dos pontos fica fora do traço, para a letra ser uma nuvem e não um carimbo. */
const WANDERER_RATIO = 0.42;
const WANDER_REACH = 0.07;

/** Floats por triângulo no buffer de instância. O último bloco é cor (rgb), peso do vidro e ângulo. */
const STRIDE = 16;

/** Fração da primeira tela em que o G já está espalhado. */
const BURST_VIEWPORTS = 0.85;
/** Quanto a dispersão alcança a rolagem por quadro ao descer. */
const SCATTER_RATE = 0.07;
/** O mesmo ao subir: o G se remonta mais devagar que a rolagem. */
const REGROUP_RATE = 0.022;
const SCATTER_PACE_VARIATION = 0.15;

/**
 * Mão atravessando a poeira. O G tem espessura e o cursor só atinge uma fatia.
 * O deslocamento é um gesto só: sai rápido, contorna o ponto mais longe e volta devagar.
 * distância(t) = e^(−volta·t) − e^(−saída·t).
 */
const SHIP_PLANE = 0.5;
const SHIP_BAND = 0.15;
const SHIP_RADIUS = 70;
const OUT_RATE = 4;
const BACK_RATE = 0.45;
const MAX_REACH = 120;
const FULL_SPEED = 18;
const REACH_VARIATION = 0.5;
const CHASE_SPREAD = 0.9;
const PATH_CURL = 0.7;
const WOBBLE = 16;
const PEAK_TIME = Math.log(OUT_RATE / BACK_RATE) / (OUT_RATE - BACK_RATE);
const PEAK_SHAPE = Math.exp(-BACK_RATE * PEAK_TIME) - Math.exp(-OUT_RATE * PEAK_TIME);
/** Floats do gesto de cada triângulo atingido. */
const KICK = 10;

const VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aBary;
layout(location = 2) in vec2 aHome;
layout(location = 3) in vec2 aDest;
layout(location = 4) in vec4 aSeed;
layout(location = 5) in vec3 aMove;
layout(location = 6) in float aAngle;
layout(location = 7) in vec4 aColor;
layout(location = 8) in vec2 aOffset;

uniform vec2 uRes;
uniform float uTime;
uniform float uScatter;
uniform vec2 uCenter;
uniform vec2 uArt;
uniform float uZoom;

out vec3 vBary;
out vec3 vColor;
out float vWeight;
out float vFade;

float drift(float time, float speed, float phase) {
    return 0.6 * sin(time * speed + phase)
        + 0.3 * sin(time * speed * 1.73 + phase * 2.1)
        + 0.1 * sin(time * speed * 3.11 + phase * 3.7);
}

void main() {
    float k = clamp(uScatter * aSeed.w, 0.0, 1.0);
    vec2 home = uCenter + (aHome - 0.5) * uArt;
    vec2 dest = aDest * uRes;
    float arc = sin(k * 3.14159265);
    float dive = uZoom * uZoom;
    float amp = (aMove.z * (1.0 + k * 4.0) + k * 22.0) * (1.0 + dive * 0.65);
    float speed = aSeed.y;
    float phase = aSeed.x;
    vec2 pos = mix(home, dest, k);
    pos.x += arc * aMove.x + drift(uTime, speed, phase) * amp;
    pos.y += arc * aMove.y + drift(uTime, speed * 0.87, phase + 1.3) * amp;
    pos += aOffset;

    // Depois de espalhado, a rolagem entra no campo: gira pouco e aproxima.
    vec2 focal = vec2(uRes.x * 0.5, uRes.y * 0.48);
    float spin = dive * 0.42;
    float cs = cos(spin);
    float sn = sin(spin);
    vec2 rel = pos - focal;
    pos = focal + vec2(rel.x * cs - rel.y * sn, rel.x * sn + rel.y * cs) * (1.0 + dive * 1.35);

    float ang = aAngle + uTime * 0.045 * speed + k * 0.6 + dive * 0.8;
    float s = sin(ang);
    float c = cos(ang);
    vec2 local = (mat2(c, s, -s, c) * aCorner) * aSeed.z * (1.0 + dive * 2.1);
    vec2 px = pos + local;
    vec2 clip = px / uRes * 2.0 - 1.0;
    clip.y = -clip.y;
    gl_Position = vec4(clip, 0.0, 1.0);
    vBary = aBary;
    vColor = aColor.rgb;
    vWeight = aColor.a;
    vFade = 1.0 - 0.18 * k;
}
`;

const FRAG = `#version 300 es
precision mediump float;

in vec3 vBary;
in vec3 vColor;
in float vWeight;
in float vFade;
out vec4 frag;

void main() {
    float edge = min(vBary.x, min(vBary.y, vBary.z));
    // Chumbo do vitral, bem leve: a peça continua sendo fundo, não desenho.
    float lead = 1.0 - smoothstep(0.02, 0.1, edge);
    float glow = smoothstep(0.1, 0.65, edge);
    vec3 paper = vec3(0.953, 0.969, 0.973);
    vec3 tint = mix(paper, vColor, mix(0.2, 0.46, vWeight));
    vec3 glass = mix(tint, mix(tint, paper, 0.45), glow * 0.4);
    vec3 came = vec3(0.5, 0.55, 0.59);
    vec3 color = mix(glass, came, lead * 0.45);
    float body = mix(0.07, 0.2, vWeight);
    float alpha = mix(body, min(body + 0.08, 0.28), lead) * vFade;
    frag = vec4(color, alpha);
}
`;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** O mesmo zoom do shader, para a mão acertar o triângulo que está na tela. */
function divePoint(x: number, y: number, dive: number, viewW: number, viewH: number) {
    const focalX = viewW * 0.5;
    const focalY = viewH * 0.48;
    const spin = dive * 0.42;
    const cs = Math.cos(spin);
    const sn = Math.sin(spin);
    const relX = x - focalX;
    const relY = y - focalY;
    const scale = 1 + dive * 1.35;
    return {
        x: focalX + (relX * cs - relY * sn) * scale,
        y: focalY + (relX * sn + relY * cs) * scale,
    };
}

/** Mesma oscilação do shader, usada só no caminho de volta da poeira empurrada. */
const dustDrift = (time: number, speed: number, phase: number) =>
    0.6 * Math.sin(time * speed + phase) +
    0.3 * Math.sin(time * speed * 1.73 + phase * 2.1) +
    0.1 * Math.sin(time * speed * 3.11 + phase * 3.7);

export function GDustBackground() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const isDesktop = useMediaQuery(DESKTOP_QUERY);
    const pathname = usePathname();
    const enabled = isDesktop && !isPortalAppPath(pathname) && !isJobBoardPath(pathname);

    useEffect(() => {
        if (!enabled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const gl = canvas.getContext("webgl2", {
            alpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            premultipliedAlpha: false,
            powerPreference: "default",
        });
        if (!gl) return;

        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let disposed = false;
        let frame = 0;
        let width = 0;
        let height = 0;
        let aspect = 848 / 1264;
        let count = 0;
        let scatter = 0;
        let zoom = 0;
        let pageSpan = 1;
        let samples = new Float32Array(0);
        let depth = new Float32Array(0);
        let offsets = new Float32Array(0);
        let kick = new Float32Array(0);
        let moving = new Uint8Array(0);
        const active: number[] = [];
        const pointer = {x: 0, y: 0, px: 0, py: 0, on: 0};

        const program = createProgram(gl, VERT, FRAG);
        if (!program) return;
        const uRes = gl.getUniformLocation(program, "uRes");
        const uTime = gl.getUniformLocation(program, "uTime");
        const uScatter = gl.getUniformLocation(program, "uScatter");
        const uCenter = gl.getUniformLocation(program, "uCenter");
        const uArt = gl.getUniformLocation(program, "uArt");
        const uZoom = gl.getUniformLocation(program, "uZoom");

        const vao = gl.createVertexArray();
        const cornerBuffer = gl.createBuffer();
        const instanceBuffer = gl.createBuffer();
        const offsetBuffer = gl.createBuffer();
        gl.bindVertexArray(vao);

        // Triângulo equilátero apontando para cima, com coordenada baricêntrica para o contorno.
        const radius = 0.78;
        const corners = new Float32Array(15);
        for (let i = 0; i < 3; i++) {
            const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
            corners[i * 5] = Math.cos(angle) * radius;
            corners[i * 5 + 1] = Math.sin(angle) * radius;
            corners[i * 5 + 2 + i] = 1;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);

        gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(0), gl.STATIC_DRAW);
        const instance = (location: number, size: number, offset: number) => {
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
            gl.vertexAttribDivisor(location, 1);
        };
        instance(2, 2, 0);
        instance(3, 2, 2);
        instance(4, 4, 4);
        instance(5, 3, 8);
        instance(7, 4, 11);
        instance(6, 1, 15);
        gl.bindVertexArray(null);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);

        const measurePage = () => {
            pageSpan = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        };

        /**
         * Empurra a fatia de poeira que o cursor atravessa e traz de volta quem já foi jogado.
         * Quem está parado não entra na conta.
         */
        const stir = (time: number) => {
            const vx = pointer.on ? pointer.x - pointer.px : 0;
            const vy = pointer.on ? pointer.y - pointer.py : 0;
            pointer.px = pointer.x;
            pointer.py = pointer.y;
            const pointerMoving = vx * vx + vy * vy > 0.25;

            if (pointerMoving) {
                const isWide = width >= 1024;
                const artH = Math.min(height * (isWide ? 1.05 : 0.7), isWide ? 1100 : 620);
                const artW = artH * aspect;
                const cx = isWide ? width * 0.42 : width * 0.5;
                const cy = height * 0.55;
                const cursorSpeed = Math.hypot(vx, vy);
                const radiusSq = SHIP_RADIUS * SHIP_RADIUS;
                const seconds = time / 1000;
                for (let i = 0; i < count; i++) {
                    const shipHit = 1 - Math.abs(depth[i] - SHIP_PLANE) / SHIP_BAND;
                    if (shipHit <= 0) continue;
                    const elapsed = moving[i] ? (time - kick[i * KICK]) / 1000 : Infinity;
                    if (elapsed <= PEAK_TIME) continue;
                    const o = i * STRIDE;
                    const spread = clamp(scatter * samples[o + 7]);
                    const arc = Math.sin(spread * Math.PI);
                    const dive = zoom * zoom;
                    const amp = (samples[o + 10] * (1 + spread * 4) + spread * 22) * (1 + dive * 0.65);
                    const phase = samples[o + 4];
                    const speed = samples[o + 5];
                    const gx = cx + (samples[o] - 0.5) * artW;
                    const gy = cy + (samples[o + 1] - 0.5) * artH;
                    const sx = samples[o + 2] * width;
                    const sy = samples[o + 3] * height;
                    const rawX = gx + (sx - gx) * spread + arc * samples[o + 8] + dustDrift(seconds, speed, phase) * amp + offsets[i * 2];
                    const rawY = gy + (sy - gy) * spread + arc * samples[o + 9] + dustDrift(seconds, speed * 0.87, phase + 1.3) * amp + offsets[i * 2 + 1];
                    const seen = divePoint(rawX, rawY, dive, width, height);
                    const dx = seen.x - pointer.x;
                    const dy = seen.y - pointer.y;
                    if (dx * dx + dy * dy >= radiusSq) continue;
                    const influence = (1 - Math.hypot(dx, dy) / SHIP_RADIUS) * shipHit;
                    const reach =
                        MAX_REACH *
                        Math.min(1, cursorSpeed / FULL_SPEED) *
                        (0.5 + 0.5 * influence) *
                        (1 - REACH_VARIATION * Math.random());
                    if (reach <= 3) continue;
                    const angle = Math.atan2(vy, vx) + (Math.random() * 2 - 1) * CHASE_SPREAD;
                    const ki = i * KICK;
                    if (!moving[i]) active.push(i);
                    moving[i] = 1;
                    kick[ki] = time;
                    kick[ki + 1] = offsets[i * 2];
                    kick[ki + 2] = offsets[i * 2 + 1];
                    kick[ki + 3] = Math.cos(angle);
                    kick[ki + 4] = Math.sin(angle);
                    kick[ki + 5] = reach;
                    kick[ki + 6] = (Math.random() * 2 - 1) * PATH_CURL;
                    kick[ki + 7] = WOBBLE * (0.4 + 0.6 * Math.random()) * (Math.random() < 0.5 ? -1 : 1);
                    kick[ki + 8] = 0.12 + Math.random() * 0.18;
                    kick[ki + 9] = Math.random() * Math.PI * 2;
                }
            }

            if (!active.length) return;
            for (let n = active.length - 1; n >= 0; n--) {
                const i = active[n];
                const ki = i * KICK;
                const s = (time - kick[ki]) / 1000;
                const back = Math.exp(-BACK_RATE * s);
                const shape = (back - Math.exp(-OUT_RATE * s)) / PEAK_SHAPE;
                const along = kick[ki + 5] * shape;
                const wave = 2 * Math.PI * kick[ki + 8];
                const lateral = kick[ki + 7] * dustDrift(s, wave, kick[ki + 9]) * shape;
                const surge = kick[ki + 7] * 0.5 * dustDrift(s, wave * 0.7, kick[ki + 9] + 2) * shape;
                const turn = kick[ki + 6] * (1 - Math.exp(-1.5 * s));
                const cos = Math.cos(turn);
                const sin = Math.sin(turn);
                const dirX = kick[ki + 3] * cos - kick[ki + 4] * sin;
                const dirY = kick[ki + 3] * sin + kick[ki + 4] * cos;
                const ox = kick[ki + 1] * back + dirX * (along + surge) - dirY * lateral;
                const oy = kick[ki + 2] * back + dirY * (along + surge) + dirX * lateral;
                if (s > PEAK_TIME && Math.abs(ox) + Math.abs(oy) < 0.15) {
                    moving[i] = 0;
                    offsets[i * 2] = 0;
                    offsets[i * 2 + 1] = 0;
                    active[n] = active[active.length - 1];
                    active.pop();
                } else {
                    offsets[i * 2] = ox;
                    offsets[i * 2 + 1] = oy;
                }
            }
            gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, offsets);
        };

        const draw = (time: number) => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
            const nextW = canvas.clientWidth || window.innerWidth;
            const nextH = canvas.clientHeight || window.innerHeight;
            const bufferW = Math.round(nextW * dpr);
            const bufferH = Math.round(nextH * dpr);
            if (canvas.width !== bufferW || canvas.height !== bufferH) {
                canvas.width = bufferW;
                canvas.height = bufferH;
                width = nextW;
                height = nextH;
                measurePage();
            }
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
            if (!count) return;

            // Página curta: a rolagem inteira abre o G. Página longa: a primeira tela já abre,
            // e o que sobra aproxima o campo.
            const burstSpan = Math.min(Math.max(height * BURST_VIEWPORTS, 1), pageSpan);
            const burst = clamp(window.scrollY / burstSpan);
            const target = still ? 0 : 1 - (1 - burst) * (1 - burst);
            const rate = target > scatter ? SCATTER_RATE : REGROUP_RATE;
            scatter += (target - scatter) * rate;
            if (Math.abs(target - scatter) < 0.0005) scatter = target;
            const restSpan = Math.max(1, pageSpan - burstSpan);
            const zoomTarget = still ? 0 : clamp((window.scrollY - burstSpan) / restSpan);
            const zoomRate = zoomTarget > zoom ? 0.08 : 0.05;
            zoom += (zoomTarget - zoom) * zoomRate;
            if (Math.abs(zoomTarget - zoom) < 0.0005) zoom = zoomTarget;
            if (!still) stir(time);

            const isWide = width >= 1024;
            const artH = Math.min(height * (isWide ? 1.05 : 0.7), isWide ? 1100 : 620);
            const artW = artH * aspect;
            gl.useProgram(program);
            gl.bindVertexArray(vao);
            gl.uniform2f(uRes, width, height);
            gl.uniform1f(uTime, still ? 0 : time / 1000);
            gl.uniform1f(uScatter, scatter);
            gl.uniform1f(uZoom, zoom);
            gl.uniform2f(uCenter, isWide ? width * 0.42 : width * 0.5, height * 0.55);
            gl.uniform2f(uArt, artW, artH);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, count);
        };

        const loop = (time: number) => {
            frame = requestAnimationFrame(loop);
            if (!document.hidden) draw(time);
        };

        const onMouse = (event: PointerEvent) => {
            if (!pointer.on) {
                pointer.px = event.clientX;
                pointer.py = event.clientY;
            }
            pointer.x = event.clientX;
            pointer.y = event.clientY;
            pointer.on = 1;
        };
        const onLeave = () => {
            pointer.on = 0;
        };
        const onResize = () => {
            if (still) draw(0);
        };

        const image = new Image();
        image.decoding = "async";
        image.src = SOURCE;
        image
            .decode()
            .then(() => {
                if (disposed) return;
                aspect = image.naturalWidth / image.naturalHeight;
                const cloud = sampleParticles(image, MAX_PARTICLES);
                samples = cloud.samples;
                depth = cloud.depth;
                count = samples.length / STRIDE;
                offsets = new Float32Array(count * 2);
                kick = new Float32Array(count * KICK);
                moving = new Uint8Array(count);
                gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, samples, gl.STATIC_DRAW);
                gl.bindVertexArray(vao);
                gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, offsets, gl.DYNAMIC_DRAW);
                gl.enableVertexAttribArray(8);
                gl.vertexAttribPointer(8, 2, gl.FLOAT, false, 0, 0);
                gl.vertexAttribDivisor(8, 1);
                gl.bindVertexArray(null);
                if (process.env.NODE_ENV !== "production") {
                    console.info(`[GDust] WebGL2, ${count} triângulos`);
                }
                if (still) draw(0);
                else frame = requestAnimationFrame(loop);
            })
            .catch(() => {
                /* Sem a imagem, o site segue sem a marca d'água. */
            });

        const pageObserver = new ResizeObserver(measurePage);
        pageObserver.observe(document.body);
        window.addEventListener("resize", onResize);
        if (!still) {
            window.addEventListener("pointermove", onMouse, {passive: true});
            document.documentElement.addEventListener("pointerleave", onLeave);
        }
        draw(0);

        return () => {
            disposed = true;
            cancelAnimationFrame(frame);
            pageObserver.disconnect();
            window.removeEventListener("resize", onResize);
            window.removeEventListener("pointermove", onMouse);
            document.documentElement.removeEventListener("pointerleave", onLeave);
            gl.deleteProgram(program);
            gl.deleteBuffer(cornerBuffer);
            gl.deleteBuffer(instanceBuffer);
            gl.deleteBuffer(offsetBuffer);
            gl.deleteVertexArray(vao);
        };
    }, [enabled]);

    if (!enabled) return null;
    return (
        <canvas
            ref={canvasRef}
            aria-hidden
            className="pointer-events-none fixed inset-0 -z-10 size-full bg-surface contain-strict"
        />
    );
}

function createProgram(gl: WebGL2RenderingContext, vert: string, frag: string) {
    const program = gl.createProgram();
    const vs = compile(gl, gl.VERTEX_SHADER, vert);
    const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
    if (!program || !vs || !fs) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production") {
            console.error("[GDust] shader", gl.getProgramInfoLog(program));
        }
        gl.deleteProgram(program);
        return null;
    }
    return program;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        if (process.env.NODE_ENV !== "production") {
            console.error("[GDust] shader", gl.getShaderInfoLog(shader));
        }
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

function sampleParticles(image: HTMLImageElement, max: number) {
    const h = SAMPLE_HEIGHT;
    const w = Math.max(1, Math.round((image.naturalWidth / image.naturalHeight) * h));
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const ctx = off.getContext("2d", {willReadFrequently: true});
    if (!ctx) return {samples: new Float32Array(0), depth: new Float32Array(0)};
    ctx.drawImage(image, 0, 0, w, h);
    const {data} = ctx.getImageData(0, 0, w, h);

    const candidates: {u: number; v: number; r: number; g: number; b: number}[] = [];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (data[i + 3] < 110) continue;
            candidates.push({
                u: (x + Math.random()) / w,
                v: (y + Math.random()) / h,
                r: data[i] / 255,
                g: data[i + 1] / 255,
                b: data[i + 2] / 255,
            });
        }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const shapeCount = Math.min(candidates.length, Math.round(max * (1 - STRAY_RATIO)));
    const strayCount = Math.round(max * STRAY_RATIO);
    const total = shapeCount + strayCount;
    const out = new Float32Array(total * STRIDE);
    const particleDepth = new Float32Array(total);
    let n = 0;
    for (let i = 0; i < shapeCount; i++) {
        const c = candidates[i];
        particleDepth[n] = Math.random();
        writeParticle(out, n++, c.u, c.v, c.r, c.g, c.b, false);
    }
    for (let i = 0; i < strayCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.16 + Math.random() * 0.2;
        particleDepth[n] = Math.random();
        const tint = Math.random();
        writeParticle(
            out,
            n++,
            0.5 + Math.cos(angle) * radius,
            0.5 + Math.sin(angle) * radius * 0.8,
            0.35 + tint * 0.2,
            0.42 + tint * 0.15,
            0.5 + tint * 0.35,
            true,
        );
    }
    return {samples: out, depth: particleDepth};
}

function writeParticle(
    out: Float32Array,
    index: number,
    u: number,
    v: number,
    r: number,
    g: number,
    b: number,
    stray: boolean,
) {
    const wanderer = !stray && Math.random() < WANDERER_RATIO;
    const distance = stray ? 1 : wanderer ? Math.random() ** 2 : 0;
    const angle = Math.random() * Math.PI * 2;
    const offset = wanderer ? 0.012 + distance * WANDER_REACH : Math.random() * 0.006;
    const looseness = 0.7 + Math.random() * 0.6;
    const o = index * STRIDE;
    out[o] = u + Math.cos(angle) * offset;
    out[o + 1] = v + Math.sin(angle) * offset * 0.75;
    out[o + 2] = -0.03 + Math.random() * 1.06;
    out[o + 3] = -0.03 + Math.random() * 1.06;
    out[o + 4] = Math.random() * Math.PI * 2;
    out[o + 5] = wanderer || stray ? (0.17 - 0.09 * distance) * looseness : 0.25 + Math.random() * 0.4;
    out[o + 6] = triangleSize(stray);
    out[o + 7] = 1 + SCATTER_PACE_VARIATION * clamp(0.75 * Math.random() + 0.25 * (1 - clamp(v)));
    out[o + 8] = (Math.random() - 0.5) * 380;
    out[o + 9] = (Math.random() - 0.5) * 280;
    const glass = glassTint(r, g, b);
    out[o + 10] = wanderer || stray ? (7 + 18 * distance) * looseness : 6 + Math.random() * 8;
    out[o + 11] = glass.r;
    out[o + 12] = glass.g;
    out[o + 13] = glass.b;
    out[o + 14] = glass.weight;
    out[o + 15] = Math.random() * Math.PI * 2;
}

/**
 * Vidro entre cinza e azul. O brilho do metal puxa para o azul e para um peso maior;
 * o resto varia, para as peças vizinhas não repetirem a mesma cor.
 */
function glassTint(r: number, g: number, b: number) {
    const light = r * 0.299 + g * 0.587 + b * 0.114;
    const roll = Math.random();
    const hue = roll < 0.4 ? Math.random() * 0.18 : roll < 0.72 ? 0.32 + Math.random() * 0.28 : 0.74 + Math.random() * 0.26;
    const tint = clamp(hue * 0.8 + light * 0.2);
    const weight = Math.random() < 0.46 ? 0.08 + Math.random() * 0.28 : 0.58 + Math.random() * 0.4;
    return {
        r: 0.46 + (0.07 - 0.46) * tint,
        g: 0.51 + (0.4 - 0.51) * tint,
        b: 0.55 + (0.82 - 0.55) * tint,
        weight: clamp(weight + light * 0.08),
    };
}

/** Lado do triângulo em px: a maioria pequena, alguns médios, poucos maiores. */
function triangleSize(stray: boolean) {
    const roll = Math.random();
    if (stray) return 4.6 + Math.random() * 2.4;
    if (roll < 0.07) return 7 + Math.random() * 2.4;
    if (roll < 0.38) return 4.6 + Math.random() * 1.6;
    return 3.2 + Math.random() * 1.2;
}
