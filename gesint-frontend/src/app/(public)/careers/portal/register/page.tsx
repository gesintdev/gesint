import { redirect } from "next/navigation";

import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";

/** Conta nova e pela conta Gesint (login unico): o cadastro antigo leva a tela de entrada. */
export default async function CandidatePortalRegisterPage({ searchParams }: PageProps<"/careers/portal/register">) {
    const params = await searchParams;
    const next = safeCandidateNext(typeof params.next === "string" ? params.next : null);
    redirect(`/careers/portal/login?next=${encodeURIComponent(next)}`);
}
