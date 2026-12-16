/** Um evento de um fluxo SSE (`text/event-stream`). */
export type StreamEvent = {name: string; data: string};

/**
 * Lê um fluxo SSE de uma resposta `fetch`, evento a evento, até o servidor fechar ou o `signal` abortar.
 * Comentários (`: ping`) e eventos sem `data` são ignorados.
 */
export async function* readEventStream(response: Response): AsyncGenerator<StreamEvent> {
    const reader = response.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, {stream: true}).replace(/\r\n/g, "\n");
        const parts = buffer.split(/\n\n/);
        buffer = parts.pop() ?? "";
        for (const part of parts) {
            const event = parseStreamEvent(part);
            if (event.data) yield event;
        }
    }
}

function parseStreamEvent(block: string): StreamEvent {
    let name = "message";
    const data: string[] = [];
    for (const line of block.split(/\n/)) {
        if (line.startsWith("event:")) name = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trim());
    }
    return {name, data: data.join("\n")};
}
