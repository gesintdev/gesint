import type {ReactNode} from "react";

/** Ícones de traço do portal (24×24, cor do texto). 20px, a menos que o className traga um `size-*`. */
function Icon({className = "", children}: {className?: string; children: ReactNode}) {
    const size = /(^|\s)size-/.test(className) ? "" : "size-5";
    return (
        <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${size} ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {children}
        </svg>
    );
}

type P = {className?: string};

export const HomeIcon = ({className}: P) => <Icon className={className}><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/></Icon>;
export const ClockIcon = ({className}: P) => <Icon className={className}><circle cx="12" cy="12" r="8.25"/><path d="M12 7.5V12l3 2"/></Icon>;
export const CalendarIcon = ({className}: P) => <Icon className={className}><rect x="3.75" y="5.25" width="16.5" height="15" rx="2"/><path d="M3.75 9.75h16.5M8 3.5v3.5M16 3.5v3.5M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"/></Icon>;
export const InboxIcon = ({className}: P) => <Icon className={className}><path d="M4 13.5 6.2 5.6A1.5 1.5 0 0 1 7.64 4.5h8.72a1.5 1.5 0 0 1 1.44 1.1L20 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z"/><path d="M4 13.5h4.5l1 2h5l1-2H20"/></Icon>;
export const FileIcon = ({className}: P) => <Icon className={className}><path d="M7 3.75h6.5l4.75 4.75V19.25a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.75a1 1 0 0 1 1-1z"/><path d="M13.5 3.75V8.5h4.75M9 12.5h6M9 16h4"/></Icon>;
export const UserIcon = ({className}: P) => <Icon className={className}><circle cx="12" cy="8.5" r="3.75"/><path d="M4.75 20c.9-3.6 3.8-5.5 7.25-5.5s6.35 1.9 7.25 5.5"/></Icon>;
export const BellIcon = ({className}: P) => <Icon className={className}><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></Icon>;
export const ChevronRightIcon = ({className}: P) => <Icon className={className}><path d="m9.5 6 6 6-6 6"/></Icon>;
export const ChevronDownIcon = ({className}: P) => <Icon className={className}><path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></Icon>;
export const ChevronLeftIcon = ({className}: P) => <Icon className={className}><path d="m14.5 6-6 6 6 6"/></Icon>;
export const LogoutIcon = ({className}: P) => <Icon className={className}><path d="M10 4.5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h4"/><path d="M14 8l4 4-4 4M18 12H9.5"/></Icon>;
export const EnterIcon = ({className}: P) => <Icon className={className}><path d="M14 4.5h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-4"/><path d="M10 8l4 4-4 4M14 12H4.5"/></Icon>;
export const CoffeeIcon = ({className}: P) => <Icon className={className}><path d="M5 9.5h11v4.75a4.75 4.75 0 0 1-4.75 4.75h-1.5A4.75 4.75 0 0 1 5 14.25z"/><path d="M16 11h1.25a2.25 2.25 0 0 1 0 4.5H16M8.5 3.75v2.5M12 3.75v2.5"/></Icon>;
export const WalletIcon = ({className}: P) => <Icon className={className}><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3"/><rect x="4" y="8" width="16" height="11" rx="2"/><path d="M16 13.5h.01"/></Icon>;
export const SunIcon = ({className}: P) => <Icon className={className}><circle cx="12" cy="12" r="3.75"/><path d="M12 3.5v1.75M12 18.75v1.75M3.5 12h1.75M18.75 12h1.75M6 6l1.25 1.25M16.75 16.75 18 18M6 18l1.25-1.25M16.75 7.25 18 6"/></Icon>;
export const ChartIcon = ({className}: P) => <Icon className={className}><path d="M5 19.5V13M10 19.5V8.5M15 19.5v-8M20 19.5V5"/></Icon>;
export const MegaphoneIcon = ({className}: P) => <Icon className={className}><path d="M4 10v4a1 1 0 0 0 1 1h2.5l8 4.5v-15l-8 4.5H5a1 1 0 0 0-1 1z"/><path d="M7.5 15.25 9 20M19 9.5a3.5 3.5 0 0 1 0 5"/></Icon>;
export const HistoryIcon = ({className}: P) => <Icon className={className}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9M12 8v4l2.75 1.75"/></Icon>;
export const DownloadIcon = ({className}: P) => <Icon className={className}><path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></Icon>;
export const DeviceIcon = ({className}: P) => <Icon className={className}><rect x="7" y="3.5" width="10" height="17" rx="2"/><path d="M11 17.5h2"/></Icon>;
export const KeyIcon = ({className}: P) => <Icon className={className}><circle cx="8.5" cy="15.5" r="3.75"/><path d="m11.25 12.75 7.25-7.25M16 8l2.5 2.5M14 10l1.5 1.5"/></Icon>;
export const CheckIcon = ({className}: P) => <Icon className={className}><path d="m5.5 12.5 4 4 9-9"/></Icon>;
export const AlertIcon = ({className}: P) => <Icon className={className}><path d="M12 4 3.5 19h17z"/><path d="M12 10v4M12 16.75h.01"/></Icon>;
export const PlusIcon = ({className}: P) => <Icon className={className}><path d="M12 5v14M5 12h14"/></Icon>;
export const ShieldIcon = ({className}: P) => <Icon className={className}><path d="M12 3.5 5 6v5.5c0 4.25 3 7.75 7 9 4-1.25 7-4.75 7-9V6z"/><path d="m9 12 2 2 4-4"/></Icon>;
export const BriefcaseIcon = ({className}: P) => <Icon className={className}><rect x="3.75" y="7.5" width="16.5" height="12" rx="2"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.75 12.5h16.5"/></Icon>;
export const PinIcon = ({className}: P) => <Icon className={className}><path d="M12 20.5s6-5.5 6-10.25a6 6 0 0 0-12 0C6 15 12 20.5 12 20.5z"/><circle cx="12" cy="10.25" r="2.25"/></Icon>;
export const SearchIcon = ({className}: P) => <Icon className={className}><circle cx="11" cy="11" r="6.25"/><path d="m15.75 15.75 4 4"/></Icon>;
export const ArrowUpRightIcon = ({className}: P) => <Icon className={className}><path d="M7.5 16.5 16.5 7.5M9 7.5h7.5V15"/></Icon>;
export const MedicalIcon = ({className}: P) => <Icon className={className}><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.5v7M8.5 12h7"/></Icon>;

export const navIcons = {home: HomeIcon, clock: ClockIcon, calendar: CalendarIcon, inbox: InboxIcon, file: FileIcon} as const;
