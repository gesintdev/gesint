import Link from "next/link";

import {ClockCard} from "@/components/collaborator-portal/ClockCard";
import {Greeting, TodayLabel} from "@/components/collaborator-portal/Greeting";
import {AlertIcon, ChevronRightIcon, FileIcon, HistoryIcon, InboxIcon, MegaphoneIcon} from "@/components/collaborator-portal/icons";
import {MonthSummaryCard} from "@/components/collaborator-portal/MonthSummaryCard";
import {PortalCard, PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {portalData} from "@/collaborator-portal/data";
import {firstName, formatDayMonth, formatLongDay} from "@/collaborator-portal/format";
import {portalNav, portalNewRequestHref} from "@/collaborator-portal/routes";

const [, pointNav, journeyNav, , documentsNav] = portalNav;

const shortcuts = [
    {label: "Espelho de ponto", href: pointNav.href, icon: HistoryIcon},
    {label: "Pedir ajuste ou ausência", href: portalNewRequestHref, icon: InboxIcon},
    {label: "Holerites e documentos", href: documentsNav.href, icon: FileIcon},
];

/** Início: o ponto do dia em primeiro plano, o resumo do mês, o que precisa de atenção e os avisos. */
export default function CollaboratorHomePage() {
    const collaborator = portalData.collaborator();
    const missing = portalData.timesheet().filter((day) => day.status === "MISSING_PUNCH");
    const notices = portalData.notices();

    return (
        <>
            <PortalPageHead
                kicker="Portal do Colaborador"
                title={<Greeting firstName={firstName(collaborator.socialName ?? collaborator.name)}/>}
                subtitle={
                    <>
                        <TodayLabel/> · {collaborator.companyName}
                    </>
                }
            />

            <div className="mt-7 grid gap-5 md:mt-9 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
                <ClockCard schedule={portalData.todaySchedule()} initialPunches={portalData.todayPunches()}/>
                <MonthSummaryCard summary={portalData.monthSummary()} journeyHref={journeyNav.href}/>
            </div>

            {missing.length > 0 ? (
                <div className="mt-5 flex flex-col gap-3">
                    {missing.map((day) => (
                        <div key={day.date} className="cp-callout cp-callout--warning items-start sm:items-center">
                            <AlertIcon className="mt-0.5 sm:mt-0"/>
                            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                <p>
                                    <span className="font-medium">{formatLongDay(day.date)}:</span> {day.note}
                                </p>
                                <Link href={`${portalNewRequestHref}?tipo=ajuste&dia=${day.date}`} className="cp-link shrink-0 text-warning-fg hover:text-ink">
                                    Pedir ajuste
                                    <ChevronRightIcon className="size-4"/>
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            ) : null}

            <h2 className="cp-section-title mt-10">Acesso rápido</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
                {shortcuts.map((item) => (
                    <Link key={item.href} href={item.href} className="cp-shortcut">
                        <span className="cp-icon-chip">
                            <item.icon/>
                        </span>
                        <span className="flex-1">{item.label}</span>
                        <ChevronRightIcon className="size-[18px] text-muted"/>
                    </Link>
                ))}
            </div>

            <PortalCard id="avisos" title="Avisos da empresa" icon={<MegaphoneIcon/>} className="mt-5 scroll-mt-24">
                <ul>
                    {notices.map((notice) => (
                        <li key={notice.id} className="cp-row items-start">
                            <span className="min-w-0 flex-1">
                                <span className="block text-body font-medium text-ink">{notice.title}</span>
                                <span className="mt-0.5 block text-ui text-muted">{notice.summary}</span>
                            </span>
                            <span className="text-label text-muted tabular-nums">{formatDayMonth(notice.publishedAt)}</span>
                        </li>
                    ))}
                </ul>
            </PortalCard>
        </>
    );
}
