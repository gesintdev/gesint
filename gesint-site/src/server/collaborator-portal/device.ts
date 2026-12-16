import "server-only";

import {headers} from "next/headers";

const BROWSERS: [RegExp, string][] = [
    [/Edg\//, "Edge"],
    [/OPR\//, "Opera"],
    [/SamsungBrowser\//, "Samsung Internet"],
    [/Firefox\//, "Firefox"],
    [/Chrome\//, "Chrome"],
    [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
    [/Android/, "Android"],
    [/iPhone|iPad|iPod/, "iPhone"],
    [/Windows/, "Windows"],
    [/Mac OS X|Macintosh/, "Mac"],
    [/Linux/, "Linux"],
];

/** Nome do aparelho mostrado em "Aparelhos conectados", como "Chrome no Android". */
export async function deviceLabel(): Promise<string> {
    const agent = (await headers()).get("user-agent") ?? "";
    const browser = BROWSERS.find(([pattern]) => pattern.test(agent))?.[1] ?? "Navegador";
    const system = SYSTEMS.find(([pattern]) => pattern.test(agent))?.[1];
    return system ? `${browser} no ${system}` : browser;
}
