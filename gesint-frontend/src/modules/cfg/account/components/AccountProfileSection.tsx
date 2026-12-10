"use client";

import { useSession } from "next-auth/react";

import { Briefcase, Building2, Mail } from "@/shared/components/icons";
import { useOptionalAppBootstrap } from "@/shared/components/providers/AppBootstrapProvider";
import { FormSection } from "@/shared/components/ui/FormSection";
import { ProfileAvatar } from "@/shared/components/ui/ProfileAvatar";

function AccountFact({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value?: string | null }) {
    const text = value?.trim();
    return (
        <div className="gesint-account-fact">
            <dt className="gesint-account-fact__label">
                <Icon className="size-3.5 shrink-0" strokeWidth={2} />
                {label}
            </dt>
            <dd
                className={text ? "gesint-account-fact__value" : "gesint-account-fact__value gesint-account-fact__value--empty"}
                title={text || undefined}
            >
                {text || "Não informado"}
            </dd>
        </div>
    );
}

export function AccountProfileSection() {
    const { data: session } = useSession();
    const bootstrap = useOptionalAppBootstrap()?.bootstrap;
    const user = session?.user;
    const name = bootstrap?.name?.trim() || user?.name?.trim() || user?.username || "Usuário";
    const username = bootstrap?.username?.trim() || user?.username?.trim() || null;
    const email = bootstrap?.email?.trim() || user?.email?.trim() || null;
    const photoObjectId = bootstrap?.photoObjectId || user?.photoObjectId;
    const role = [bootstrap?.jobPositionName?.trim(), bootstrap?.departmentName?.trim()].filter(Boolean).join(" · ");

    return (
        <FormSection title="Sua conta">
            <div className="@container min-w-0 sm:col-span-12">
                <div className="gesint-account-identity">
                    <ProfileAvatar name={name} photoObjectId={photoObjectId} size="lg" shape="circle" />
                    <div className="min-w-0 flex-1">
                        <h2 className="gesint-account-identity__name" title={name}>
                            {name}
                        </h2>
                        {username ? <p className="gesint-account-identity__meta">@{username}</p> : null}
                        {role ? <p className="gesint-account-identity__meta">{role}</p> : null}
                    </div>
                </div>
                <dl className="gesint-account-facts">
                    <AccountFact icon={Mail} label="E-mail" value={email} />
                    <AccountFact icon={Building2} label="Departamento" value={bootstrap?.departmentName} />
                    <AccountFact icon={Briefcase} label="Cargo" value={bootstrap?.jobPositionName} />
                </dl>
            </div>
        </FormSection>
    );
}
