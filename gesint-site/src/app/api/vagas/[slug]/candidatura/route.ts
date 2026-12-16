import {NextResponse} from "next/server";

import {JobBoardApiError, JOBS_UNAVAILABLE, submitApplication} from "@/server/job-board/backend";
import {ApplicationInputError, checkResume, MAX_RESUME_BYTES, parseApplicationData} from "@/server/job-board/application";
import {readTalentSession} from "@/server/job-board/account";
import {isSameOrigin} from "@/server/request";

/**
 * Candidatura pelo Portal de Vagas, só com a conta Gesint (e-mail confirmado). O navegador envia `data` (JSON), `resume` (opcional) e o campo isca
 * `website`, que pessoa não vê nem preenche: veio preenchido, é robô, e a resposta finge sucesso.
 */
export async function POST(request: Request, context: RouteContext<"/api/vagas/[slug]/candidatura">) {
    if (!isSameOrigin(request)) return NextResponse.json({message: "Origem não permitida."}, {status: 403});
    const length = Number(request.headers.get("content-length") ?? "0");
    if (length > MAX_RESUME_BYTES + 512 * 1024) {
        return NextResponse.json({message: "O currículo pode ter até 10 MB."}, {status: 413});
    }
    const {slug} = await context.params;
    let form: FormData;
    try {
        form = await request.formData();
    } catch {
        return NextResponse.json({message: "Não foi possível ler a candidatura."}, {status: 400});
    }
    if (String(form.get("website") ?? "").trim()) {
        return NextResponse.json({message: "Candidatura recebida!"}, {status: 201});
    }
    try {
        const data = parseApplicationData(JSON.parse(String(form.get("data") ?? "{}")));
        const resume = checkResume(form.get("resume"));
        if (!resume && data.experiences.length === 0) {
            throw new ApplicationInputError("Envie o currículo ou informe pelo menos uma experiência.");
        }
        const body = new FormData();
        body.set("data", new Blob([JSON.stringify(data)], {type: "application/json"}));
        if (resume) body.set("resume", resume, resume.name);
        const session = await readTalentSession();
        if (!session) return NextResponse.json({message: "Para se candidatar, entre na sua conta Gesint."}, {status: 401});
        const result = await submitApplication(slug, body, session);
        return NextResponse.json(result, {status: 201});
    } catch (error) {
        if (error instanceof ApplicationInputError) return NextResponse.json({message: error.message}, {status: 400});
        if (error instanceof SyntaxError) return NextResponse.json({message: "Não foi possível ler a candidatura."}, {status: 400});
        if (error instanceof JobBoardApiError) {
            return NextResponse.json({message: error.message}, {status: error.status});
        }
        console.error("[vagas] candidatura", error instanceof Error ? error.message : "falha");
        return NextResponse.json({message: JOBS_UNAVAILABLE}, {status: 503});
    }
}
