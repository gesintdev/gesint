"use client";

import { Briefcase, Building2, Mail, UserRound } from "lucide-react";
import { useSession } from "next-auth/react";

import { useOptionalAppBootstrap } from "@/shared/components/providers/AppBootstrapProvider";
import { FormSection } from "@/shared/components/ui/FormSection";
import { ProfileAvatar } from "@/shared/components/ui/ProfileAvatar";

function InfoChip({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value?: string | null }) {
    return (
        <div className="min-w-0 rounded-xl border border-(--gesint-border-subtle) bg-base-content/2 px-3.5 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-base-content/45">
                <Icon className="size-3.5 shrink-0" strokeWidth={2} />
                {label}
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-base-content" title={value?.trim() || undefined}>
                {value?.trim() || "—"}
            </p>
        </div>
    );
}

export function AccountProfileSection() {
    const { data: session } = useSession();
    const bootstrap = useOptionalAppBootstrap()?.bootstrap;
    const user = session?.user;
    const name = bootstrap?.name?.trim() || user?.name?.trim() || user?.username || "Usuário";
    const username = bootstrap?.username?.trim() || user?.username?.trim() || "—";
    const email = bootstrap?.email?.trim() || user?.email?.trim() || null;
    const photoObjectId = bootstrap?.photoObjectId || user?.photoObjectId;

    return (
        <FormSection title="Sua conta">
            <div className="@container min-w-0 sm:col-span-12">
                <div className="flex flex-col gap-4 @md:flex-row @md:items-start">
                    <ProfileAvatar name={name} photoObjectId={photoObjectId} size="lg" shape="circle" />
                    <div className="min-w-0 flex-1">
                        <h2 className="truncate text-base font-semibold tracking-tight text-base-content">{name}</h2>
                        <p className="mt-0.5 truncate text-sm text-base-content/50">@{username}</p>
                        <div className="mt-3 grid gap-2 @xl:grid-cols-2">
                            <InfoChip icon={Mail} label="E-mail" value={email} />
                            <InfoChip icon={UserRound} label="Usuário" value={username} />
                            <InfoChip icon={Building2} label="Departamento" value={bootstrap?.departmentName} />
                            <InfoChip icon={Briefcase} label="Cargo" value={bootstrap?.jobPositionName} />
                        </div>
                    </div>
                </div>
            </div>
        </FormSection>
    );
}
