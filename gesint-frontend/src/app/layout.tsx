import "./globals.css";

import type { Metadata } from "next";
import { Inter, Outfit, Plus_Jakarta_Sans } from "next/font/google";

import { auth } from "@/auth";
import { AppProviders } from "@/shared/components/providers/AppProviders";
import { ThemeInitScript } from "@/shared/components/providers/ThemeInitScript";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
    display: "swap",
});
const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    variable: "--font-jakarta",
    display: "swap",
    weight: ["400", "500", "600", "700"],
});
const outfit = Outfit({
    subsets: ["latin"],
    variable: "--font-outfit",
    display: "swap",
    weight: ["500", "600", "700"],
});
export const metadata: Metadata = {
    title: "Gesint",
    description: "Sistema de gestão de RH e departamento pessoal",
    icons: {
        icon: "/brand/gesint-logo-favicon-blue.svg",
        apple: "/brand/gesint-logo-favicon-blue.svg",
    },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const session = await auth();

    return (
        <html
            lang="pt-BR"
            className={`${inter.variable} ${jakarta.variable} ${outfit.variable}`}
            suppressHydrationWarning
        >
            <body className="surface-page min-h-full antialiased">
                <ThemeInitScript />
                <AppProviders session={session}>{children}</AppProviders>
            </body>
        </html>
    );
}
