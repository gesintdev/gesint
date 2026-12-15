import {Fragment, type ReactNode} from "react";

/**
 * Texto com marcação simples (`## título`, `**negrito**`, `- item`), como o aviso de privacidade da empresa.
 * Vira elementos React: nenhum HTML do texto é interpretado.
 */
export function PlainMarkdown({text}: {text: string}) {
    const blocks: ReactNode[] = [];
    let items: string[] = [];
    const flush = () => {
        if (!items.length) return;
        blocks.push(
            <ul key={`ul-${blocks.length}`} className="mt-2 list-disc space-y-1.5 pl-5">
                {items.map((item, index) => (
                    <li key={index}>{inline(item)}</li>
                ))}
            </ul>,
        );
        items = [];
    };
    for (const raw of text.split("\n")) {
        const line = raw.trim();
        if (line.startsWith("- ") || line.startsWith("* ")) {
            items.push(line.slice(2));
            continue;
        }
        flush();
        if (!line) continue;
        if (line.startsWith("#")) {
            blocks.push(
                <p key={blocks.length} className="mt-3 font-medium text-ink first:mt-0">
                    {line.replace(/^#+\s*/, "")}
                </p>,
            );
        } else {
            blocks.push(
                <p key={blocks.length} className="mt-2 first:mt-0">
                    {inline(line)}
                </p>,
            );
        }
    }
    flush();
    return <>{blocks}</>;
}

function inline(text: string): ReactNode {
    return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") ? (
            <strong key={index} className="font-medium text-ink">
                {part.slice(2, -2)}
            </strong>
        ) : (
            <Fragment key={index}>{part}</Fragment>
        ),
    );
}
