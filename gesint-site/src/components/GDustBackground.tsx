"use client";

import {useEffect, useRef} from "react";

import {DESKTOP_QUERY, useMediaQuery} from "@/lib/use-media-query";

/**
 * Granulado da página inicial: triângulos de vitral, entre cinza e azul, que formam o "G" metálico
 * (`/brand/logo-metalic.avif`) no topo e, na rolagem das soluções, viram os símbolos de cada produto:
 * Departamento pessoal (documento), Recursos humanos (pessoas) e Gestão de ponto (relógio).
 *
 * A tela é fixa e lê onde estão as âncoras da página a cada quadro:
 * - `[data-gdust="hero"]`: caixa do G no topo (rola junto com a página);
 * - `[data-gdust="story"]`: a seção das soluções (o andamento dela escolhe o símbolo);
 * - `[data-gdust="art"]`: caixa fixa (sticky) onde os símbolos se desenham.
 * Ao sair da seção, o granulado some e o resto da página fica liso.
 *
 * O cursor move o conjunto em paralaxe (triângulos maiores, mais perto, andam mais) e, quando se move
 * rápido, empurra a fatia de triângulos que atravessa; eles voltam devagar. Desenho em WebGL2, só no
 * desktop. Com "reduzir movimento", sem animação: cada forma é desenhada parada, conforme a rolagem.
 */

const SOURCE = "/brand/logo-metalic.avif";
/** Lado (px) em que cada forma é amostrada. */
const SAMPLE = 360;
const MAX_PARTICLES = 4200;
/** Fração de triângulos soltos, perto da forma. */
const STRAY_RATIO = 0.04;
/** Parte dos pontos fica fora do traço, para a forma ser uma nuvem e não um carimbo. */
const WANDERER_RATIO = 0.42;
const WANDER_REACH = 0.07;
/** Formas, na ordem da página: G, DP, RH e ponto. */
const SHAPES = 4;

/** Floats por triângulo no buffer principal: G, DP, semente, arco, cor e ângulo. */
const STRIDE = 16;
/** Floats por triângulo no segundo buffer: RH e ponto. */
const STRIDE_B = 4;

/** Paralaxe do cursor (px) para o triângulo de tamanho médio. */
const PARALLAX = 26;

/** Mão atravessando o granulado: sai rápido, contorna o ponto mais longe e volta devagar. */
const SHIP_RADIUS = 70;
const OUT_RATE = 4;
const BACK_RATE = 0.45;
const MAX_REACH = 110;
const FULL_SPEED = 18;
const PEAK_TIME = Math.log(OUT_RATE / BACK_RATE) / (OUT_RATE - BACK_RATE);
const PEAK_SHAPE = Math.exp(-BACK_RATE * PEAK_TIME) - Math.exp(-OUT_RATE * PEAK_TIME);
const KICK = 6;

const VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aBary;
layout(location = 2) in vec2 aShape0;
layout(location = 3) in vec2 aShape1;
layout(location = 4) in vec4 aSeed;
layout(location = 5) in vec3 aMove;
layout(location = 6) in float aAngle;
layout(location = 7) in vec4 aColor;
layout(location = 8) in vec2 aOffset;
layout(location = 9) in vec2 aShape2;
layout(location = 10) in vec2 aShape3;

uniform vec2 uRes;
uniform float uTime;
uniform int uFrom;
uniform int uTo;
uniform float uMix;
uniform vec2 uCenterA;
uniform vec2 uArtA;
uniform vec2 uCenterB;
uniform vec2 uArtB;
uniform vec2 uParallax;

out vec3 vBary;
out vec3 vColor;
out float vWeight;

vec2 shapeAt(int index) {
    if (index == 0) return aShape0;
    if (index == 1) return aShape1;
    if (index == 2) return aShape2;
    return aShape3;
}

float drift(float time, float speed, float phase) {
    return 0.6 * sin(time * speed + phase)
        + 0.3 * sin(time * speed * 1.73 + phase * 2.1)
        + 0.1 * sin(time * speed * 3.11 + phase * 3.7);
}

void main() {
    // Cada triângulo parte numa hora um pouco diferente: a forma se desfaz e se refaz em onda.
    float start = fract(aSeed.x * 0.159) * 0.35;
    float f = smoothstep(start, start + 0.65, uMix);
    float arc = sin(f * 3.14159265);
    vec2 a = uCenterA + (shapeAt(uFrom) - 0.5) * uArtA;
    vec2 b = uCenterB + (shapeAt(uTo) - 0.5) * uArtB;
    float amp = aMove.z * (1.0 + arc * 2.5);
    vec2 pos = mix(a, b, f);
    pos += arc * aMove.xy;
    pos.x += drift(uTime, aSeed.y, aSeed.x) * amp;
    pos.y += drift(uTime, aSeed.y * 0.87, aSeed.x + 1.3) * amp;
    pos += aOffset + uParallax * (aSeed.z / 4.4);

    float ang = aAngle + uTime * 0.045 * aSeed.y + arc * 1.2;
    float s = sin(ang);
    float c = cos(ang);
    vec2 px = pos + (mat2(c, s, -s, c) * aCorner) * aSeed.z;
    vec2 clip = px / uRes * 2.0 - 1.0;
    clip.y = -clip.y;
    gl_Position = vec4(clip, 0.0, 1.0);
    vBary = aBary;
    vColor = aColor.rgb;
    vWeight = aColor.a;
}
`;

const FRAG = `#version 300 es
precision mediump float;

uniform float uAlpha;

in vec3 vBary;
in vec3 vColor;
in float vWeight;
out vec4 frag;

void main() {
    float edge = min(vBary.x, min(vBary.y, vBary.z));
    // Chumbo do vitral, bem leve: a peça continua sendo fundo, não desenho.
    float lead = 1.0 - smoothstep(0.02, 0.1, edge);
    float glow = smoothstep(0.1, 0.65, edge);
    vec3 paper = vec3(0.953, 0.969, 0.973);
    vec3 tint = mix(paper, vColor, mix(0.62, 0.94, vWeight));
    vec3 glass = mix(tint, mix(tint, paper, 0.45), glow * 0.4);
    vec3 came = vec3(0.5, 0.55, 0.59);
    vec3 color = mix(glass, came, lead * 0.45);
    float body = mix(0.26, 0.58, vWeight);
    float alpha = mix(body, min(body + 0.1, 0.68), lead) * uAlpha;
    frag = vec4(color, alpha);
}
`;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (edge0: number, edge1: number, value: number) => {
    const t = clamp((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
};

/** Mesma oscilação do shader, para a mão acertar o triângulo que está na tela. */
const dustDrift = (time: number, speed: number, phase: number) =>
    0.6 * Math.sin(time * speed + phase) +
    0.3 * Math.sin(time * speed * 1.73 + phase * 2.1) +
    0.1 * Math.sin(time * speed * 3.11 + phase * 3.7);

type Box = {x: number; y: number; w: number; h: number};

/**
 * Em que ponto da página estamos: forma de partida, de chegada, quanto da troca já aconteceu, onde cada
 * forma fica na tela e a opacidade (some depois das soluções).
 */
function readStage(gAspect: number) {
    const vh = window.innerHeight;
    const hero = document.querySelector<HTMLElement>('[data-gdust="hero"]')?.getBoundingClientRect();
    const story = document.querySelector<HTMLElement>('[data-gdust="story"]')?.getBoundingClientRect();
    const art = document.querySelector<HTMLElement>('[data-gdust="art"]')?.getBoundingClientRect();
    if (!hero || !story || !art) return null;

    const gH = Math.min(hero.height, vh * 0.9);
    const gBox: Box = {x: hero.left + hero.width / 2, y: hero.top + hero.height / 2, w: gH * gAspect, h: gH};
    const side = Math.min(art.width, art.height) * 0.86;
    const symbolBox: Box = {x: art.left + art.width / 2, y: art.top + art.height / 2, w: side, h: side};

    // Do G para o documento enquanto a seção sobe até o topo; depois, um terço da seção para cada produto.
    let stage: number;
    if (story.top > 0) {
        stage = smooth(0.15, 0.85, 1 - story.top / vh);
    } else {
        const span = Math.max(1, story.height - vh);
        const step = (clamp(-story.top / span) * 3);
        stage = 1 + smooth(0.82, 1.18, step) + smooth(1.82, 2.18, step);
    }
    const alpha = clamp((story.bottom - vh * 0.2) / (vh * 0.45));
    return {stage, alpha, gBox, symbolBox};
}

export function GDustBackground() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const isDesktop = useMediaQuery(DESKTOP_QUERY);

    useEffect(() => {
        if (!isDesktop) return;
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
        let gAspect = 848 / 1264;
        let count = 0;
        let stage = -1;
        let samples = new Float32Array(0);
        let samplesB = new Float32Array(0);
        let offsets = new Float32Array(0);
        let kick = new Float32Array(0);
        let moving = new Uint8Array(0);
        const active: number[] = [];
        const pointer = {x: 0, y: 0, px: 0, py: 0, on: 0};
        const parallax = {x: 0, y: 0};

        const program = createProgram(gl, VERT, FRAG);
        if (!program) return;
        const u = (name: string) => gl.getUniformLocation(program, name);
        const uRes = u("uRes");
        const uTime = u("uTime");
        const uFrom = u("uFrom");
        const uTo = u("uTo");
        const uMix = u("uMix");
        const uCenterA = u("uCenterA");
        const uArtA = u("uArtA");
        const uCenterB = u("uCenterB");
        const uArtB = u("uArtB");
        const uParallax = u("uParallax");
        const uAlpha = u("uAlpha");

        const vao = gl.createVertexArray();
        const cornerBuffer = gl.createBuffer();
        const instanceBuffer = gl.createBuffer();
        const shapeBuffer = gl.createBuffer();
        const offsetBuffer = gl.createBuffer();
        gl.bindVertexArray(vao);

        // Triângulo equilátero apontando para cima, com coordenada baricêntrica para o contorno.
        const corners = new Float32Array(15);
        for (let i = 0; i < 3; i++) {
            const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
            corners[i * 5] = Math.cos(angle) * 0.78;
            corners[i * 5 + 1] = Math.sin(angle) * 0.78;
            corners[i * 5 + 2 + i] = 1;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);

        const instance = (location: number, size: number, stride: number, offset: number) => {
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
            gl.vertexAttribDivisor(location, 1);
        };
        gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
        instance(2, 2, STRIDE, 0);
        instance(3, 2, STRIDE, 2);
        instance(4, 4, STRIDE, 4);
        instance(5, 3, STRIDE, 8);
        instance(7, 4, STRIDE, 11);
        instance(6, 1, STRIDE, 15);
        gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
        instance(9, 2, STRIDE_B, 0);
        instance(10, 2, STRIDE_B, 2);
        gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer);
        instance(8, 2, 2, 0);
        gl.bindVertexArray(null);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);

        const shapeOf = (i: number, index: number) => {
            if (index < 2) return {u: samples[i * STRIDE + index * 2], v: samples[i * STRIDE + index * 2 + 1]};
            return {u: samplesB[i * STRIDE_B + (index - 2) * 2], v: samplesB[i * STRIDE_B + (index - 2) * 2 + 1]};
        };

        /** Empurra a fatia que o cursor atravessa rápido e traz de volta quem já foi empurrado. */
        const stir = (time: number, from: number, to: number, mix: number, boxA: Box, boxB: Box) => {
            const vx = pointer.on ? pointer.x - pointer.px : 0;
            const vy = pointer.on ? pointer.y - pointer.py : 0;
            pointer.px = pointer.x;
            pointer.py = pointer.y;
            const cursorSpeed = Math.hypot(vx, vy);
            const seconds = time / 1000;

            if (cursorSpeed > 0.5) {
                const radiusSq = SHIP_RADIUS * SHIP_RADIUS;
                for (let i = 0; i < count; i++) {
                    // Só uma fatia do granulado (pela semente) fica na altura da mão.
                    if (samples[i * STRIDE + 7] > 1.05) continue;
                    if (moving[i] && (time - kick[i * KICK]) / 1000 <= PEAK_TIME) continue;
                    const o = i * STRIDE;
                    const start = ((samples[o + 4] * 0.159) % 1) * 0.35;
                    const f = smooth(start, start + 0.65, mix);
                    const arc = Math.sin(f * Math.PI);
                    const a = shapeOf(i, from);
                    const b = shapeOf(i, to);
                    const amp = samples[o + 10] * (1 + arc * 2.5);
                    const ax = boxA.x + (a.u - 0.5) * boxA.w;
                    const ay = boxA.y + (a.v - 0.5) * boxA.h;
                    const bx = boxB.x + (b.u - 0.5) * boxB.w;
                    const by = boxB.y + (b.v - 0.5) * boxB.h;
                    const depth = samples[o + 6] / 4.4;
                    const x = ax + (bx - ax) * f + arc * samples[o + 8] + dustDrift(seconds, samples[o + 5], samples[o + 4]) * amp + offsets[i * 2] + parallax.x * depth;
                    const y = ay + (by - ay) * f + arc * samples[o + 9] + dustDrift(seconds, samples[o + 5] * 0.87, samples[o + 4] + 1.3) * amp + offsets[i * 2 + 1] + parallax.y * depth;
                    const dx = x - pointer.x;
                    const dy = y - pointer.y;
                    if (dx * dx + dy * dy >= radiusSq) continue;
                    const influence = 1 - Math.hypot(dx, dy) / SHIP_RADIUS;
                    const reach = MAX_REACH * Math.min(1, cursorSpeed / FULL_SPEED) * (0.5 + 0.5 * influence) * (0.5 + 0.5 * Math.random());
                    if (reach <= 3) continue;
                    const angle = Math.atan2(vy, vx) + (Math.random() * 2 - 1) * 0.9;
                    const ki = i * KICK;
                    if (!moving[i]) active.push(i);
                    moving[i] = 1;
                    kick[ki] = time;
                    kick[ki + 1] = offsets[i * 2];
                    kick[ki + 2] = offsets[i * 2 + 1];
                    kick[ki + 3] = Math.cos(angle);
                    kick[ki + 4] = Math.sin(angle);
                    kick[ki + 5] = reach;
                }
            }

            if (!active.length) return;
            for (let n = active.length - 1; n >= 0; n--) {
                const i = active[n];
                const ki = i * KICK;
                const s = (time - kick[ki]) / 1000;
                const back = Math.exp(-BACK_RATE * s);
                const along = (kick[ki + 5] * (back - Math.exp(-OUT_RATE * s))) / PEAK_SHAPE;
                const ox = kick[ki + 1] * back + kick[ki + 3] * along;
                const oy = kick[ki + 2] * back + kick[ki + 4] * along;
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
            }
            width = nextW;
            height = nextH;
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
            if (!count) return;

            const scene = readStage(gAspect);
            if (!scene || scene.alpha <= 0.001) return;
            stage = still || stage < 0 ? scene.stage : stage + (scene.stage - stage) * 0.09;
            if (Math.abs(scene.stage - stage) < 0.0005) stage = scene.stage;
            const from = Math.min(SHAPES - 2, Math.floor(stage));
            const to = from + 1;
            const mix = clamp(stage - from);
            const boxA = from === 0 ? scene.gBox : scene.symbolBox;
            const boxB = scene.symbolBox;

            if (!still) {
                const tx = pointer.on ? (0.5 - pointer.x / width) * PARALLAX * 2 : 0;
                const ty = pointer.on ? (0.5 - pointer.y / height) * PARALLAX * 1.4 : 0;
                parallax.x += (tx - parallax.x) * 0.05;
                parallax.y += (ty - parallax.y) * 0.05;
                stir(time, from, to, mix, boxA, boxB);
            }

            gl.useProgram(program);
            gl.bindVertexArray(vao);
            gl.uniform2f(uRes, width, height);
            gl.uniform1f(uTime, still ? 0 : time / 1000);
            gl.uniform1i(uFrom, from);
            gl.uniform1i(uTo, to);
            gl.uniform1f(uMix, mix);
            gl.uniform2f(uCenterA, boxA.x, boxA.y);
            gl.uniform2f(uArtA, boxA.w, boxA.h);
            gl.uniform2f(uCenterB, boxB.x, boxB.y);
            gl.uniform2f(uArtB, boxB.w, boxB.h);
            gl.uniform2f(uParallax, parallax.x, parallax.y);
            gl.uniform1f(uAlpha, scene.alpha);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, count);
        };

        const loop = (time: number) => {
            frame = requestAnimationFrame(loop);
            if (!document.hidden) draw(time);
        };

        const onMove = (event: PointerEvent) => {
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
        // Parado ("reduzir movimento"): redesenha só quando a página rola ou muda de tamanho.
        const onStill = () => draw(0);

        const image = new Image();
        image.decoding = "async";
        image.src = SOURCE;
        image
            .decode()
            .then(() => {
                if (disposed) return;
                gAspect = image.naturalWidth / image.naturalHeight;
                const cloud = buildCloud(image, MAX_PARTICLES);
                samples = cloud.samples;
                samplesB = cloud.samplesB;
                count = samples.length / STRIDE;
                offsets = new Float32Array(count * 2);
                kick = new Float32Array(count * KICK);
                moving = new Uint8Array(count);
                gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, samples, gl.STATIC_DRAW);
                gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, samplesB, gl.STATIC_DRAW);
                gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, offsets, gl.DYNAMIC_DRAW);
                if (still) draw(0);
                else frame = requestAnimationFrame(loop);
            })
            .catch(() => {
                /* Sem a imagem, a página segue sem o granulado. */
            });

        if (still) {
            window.addEventListener("scroll", onStill, {passive: true});
            window.addEventListener("resize", onStill);
        } else {
            window.addEventListener("pointermove", onMove, {passive: true});
            document.documentElement.addEventListener("pointerleave", onLeave);
        }

        return () => {
            disposed = true;
            cancelAnimationFrame(frame);
            window.removeEventListener("scroll", onStill);
            window.removeEventListener("resize", onStill);
            window.removeEventListener("pointermove", onMove);
            document.documentElement.removeEventListener("pointerleave", onLeave);
            gl.deleteProgram(program);
            gl.deleteBuffer(cornerBuffer);
            gl.deleteBuffer(instanceBuffer);
            gl.deleteBuffer(shapeBuffer);
            gl.deleteBuffer(offsetBuffer);
            gl.deleteVertexArray(vao);
        };
    }, [isDesktop]);

    if (!isDesktop) return null;
    return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full contain-strict"/>;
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
        if (process.env.NODE_ENV !== "production") console.error("[GDust] shader", gl.getProgramInfoLog(program));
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
        if (process.env.NODE_ENV !== "production") console.error("[GDust] shader", gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

type Point = {u: number; v: number; r: number; g: number; b: number};

/** Pontos de uma forma: os pixels opacos do desenho, embaralhados. */
function shapePoints(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): Point[] {
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const ctx = off.getContext("2d", {willReadFrequently: true});
    if (!ctx) return [];
    draw(ctx, w, h);
    const {data} = ctx.getImageData(0, 0, w, h);
    const points: Point[] = [];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (data[i + 3] < 110) continue;
            points.push({u: (x + Math.random()) / w, v: (y + Math.random()) / h, r: data[i] / 255, g: data[i + 1] / 255, b: data[i + 2] / 255});
        }
    }
    for (let i = points.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [points[i], points[j]] = [points[j], points[i]];
    }
    return points;
}

/** Símbolos dos produtos, em traço grosso (como o G), num quadrado. */
const SYMBOLS: ((ctx: CanvasRenderingContext2D, s: number) => void)[] = [
    // Departamento pessoal: documento com a dobra e as linhas do holerite.
    (ctx, s) => {
        ctx.lineWidth = s * 0.07;
        ctx.beginPath();
        ctx.moveTo(s * 0.24, s * 0.12);
        ctx.lineTo(s * 0.6, s * 0.12);
        ctx.lineTo(s * 0.78, s * 0.3);
        ctx.lineTo(s * 0.78, s * 0.88);
        ctx.lineTo(s * 0.24, s * 0.88);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s * 0.6, s * 0.12);
        ctx.lineTo(s * 0.6, s * 0.3);
        ctx.lineTo(s * 0.78, s * 0.3);
        ctx.stroke();
        ctx.lineWidth = s * 0.05;
        for (const [y, end] of [[0.46, 0.66], [0.6, 0.66], [0.74, 0.52]]) {
            ctx.beginPath();
            ctx.moveTo(s * 0.36, s * y);
            ctx.lineTo(s * end, s * y);
            ctx.stroke();
        }
    },
    // Recursos humanos: duas pessoas, uma à frente.
    (ctx, s) => {
        ctx.lineWidth = s * 0.065;
        ctx.beginPath();
        ctx.arc(s * 0.64, s * 0.33, s * 0.1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * 0.64, s * 0.78, s * 0.2, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.lineWidth = s * 0.075;
        ctx.beginPath();
        ctx.arc(s * 0.4, s * 0.4, s * 0.13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * 0.4, s * 0.98, s * 0.28, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
    },
    // Gestão de ponto: relógio.
    (ctx, s) => {
        ctx.lineWidth = s * 0.075;
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = s * 0.065;
        ctx.beginPath();
        ctx.moveTo(s * 0.5, s * 0.28);
        ctx.lineTo(s * 0.5, s * 0.5);
        ctx.lineTo(s * 0.66, s * 0.6);
        ctx.stroke();
    },
];

/**
 * Cada triângulo ganha um lugar em cada forma (o G e os três símbolos), uma cor de vitral tirada do G e
 * o seu jeito de flutuar. Os soltos ficam em volta de todas as formas.
 */
function buildCloud(image: HTMLImageElement, max: number) {
    const gW = Math.max(1, Math.round((image.naturalWidth / image.naturalHeight) * SAMPLE));
    const g = shapePoints((ctx, w, h) => ctx.drawImage(image, 0, 0, w, h), gW, SAMPLE);
    const symbols = SYMBOLS.map((paint) =>
        shapePoints(
            (ctx, w) => {
                ctx.strokeStyle = "#fff";
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                paint(ctx, w);
            },
            SAMPLE,
            SAMPLE,
        ),
    );
    if (!g.length || symbols.some((points) => !points.length)) {
        return {samples: new Float32Array(0), samplesB: new Float32Array(0)};
    }

    const shapeCount = Math.round(max * (1 - STRAY_RATIO));
    const total = shapeCount + Math.round(max * STRAY_RATIO);
    const samples = new Float32Array(total * STRIDE);
    const samplesB = new Float32Array(total * STRIDE_B);
    for (let n = 0; n < total; n++) {
        const stray = n >= shapeCount;
        const wanderer = !stray && Math.random() < WANDERER_RATIO;
        const distance = stray ? 1 : wanderer ? Math.random() ** 2 : 0;
        const angle = Math.random() * Math.PI * 2;
        const offset = wanderer ? 0.012 + distance * WANDER_REACH : Math.random() * 0.006;
        const dx = Math.cos(angle) * offset;
        const dy = Math.sin(angle) * offset * 0.75;
        const strayAngle = Math.random() * Math.PI * 2;
        const strayRadius = 0.5 + Math.random() * 0.22;
        const place = (points: Point[]) => {
            if (stray) return {u: 0.5 + Math.cos(strayAngle) * strayRadius, v: 0.5 + Math.sin(strayAngle) * strayRadius * 0.8};
            const p = points[n % points.length];
            return {u: p.u + dx, v: p.v + dy};
        };
        const home = place(g);
        const dp = place(symbols[0]);
        const rh = place(symbols[1]);
        const clock = place(symbols[2]);
        const source = g[n % g.length];
        const looseness = 0.7 + Math.random() * 0.6;
        const o = n * STRIDE;
        samples[o] = home.u;
        samples[o + 1] = home.v;
        samples[o + 2] = dp.u;
        samples[o + 3] = dp.v;
        samples[o + 4] = Math.random() * Math.PI * 2;
        samples[o + 5] = wanderer || stray ? (0.17 - 0.09 * distance) * looseness : 0.25 + Math.random() * 0.4;
        samples[o + 6] = triangleSize(stray);
        // Fatia que a mão atravessa (o G tem espessura e o cursor só atinge parte dela).
        samples[o + 7] = 0.9 + Math.random() * 0.3;
        samples[o + 8] = (Math.random() - 0.5) * 260;
        samples[o + 9] = (Math.random() - 0.5) * 200;
        samples[o + 10] = wanderer || stray ? (7 + 18 * distance) * looseness : 6 + Math.random() * 8;
        const glass = stray ? glassTint(0.4, 0.5, 0.7) : glassTint(source.r, source.g, source.b);
        samples[o + 11] = glass.r;
        samples[o + 12] = glass.g;
        samples[o + 13] = glass.b;
        samples[o + 14] = glass.weight;
        samples[o + 15] = Math.random() * Math.PI * 2;
        const b = n * STRIDE_B;
        samplesB[b] = rh.u;
        samplesB[b + 1] = rh.v;
        samplesB[b + 2] = clock.u;
        samplesB[b + 3] = clock.v;
    }
    return {samples, samplesB};
}

/**
 * Vidro entre cinza e azul (mais azul). O brilho do metal puxa para o azul e para um peso maior;
 * o resto varia, para as peças vizinhas não repetirem a mesma cor.
 */
function glassTint(r: number, g: number, b: number) {
    const light = r * 0.299 + g * 0.587 + b * 0.114;
    const roll = Math.random();
    // Um quarto fica no cinza do metal; o resto puxa para o azul da marca.
    const hue = roll < 0.25 ? Math.random() * 0.2 : roll < 0.6 ? 0.45 + Math.random() * 0.3 : 0.75 + Math.random() * 0.25;
    const tint = clamp(hue * 0.8 + light * 0.2);
    const weight = Math.random() < 0.46 ? 0.08 + Math.random() * 0.28 : 0.58 + Math.random() * 0.4;
    return {
        r: 0.46 + (0.02 - 0.46) * tint,
        g: 0.51 + (0.44 - 0.51) * tint,
        b: 0.55 + (0.92 - 0.55) * tint,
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
