import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppNavbar } from "@/components/layout/AppNavbar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { LiveKeystrokeHud } from "@/components/layout/LiveKeystrokeHud";
import { TierOnboardingModal } from "@/components/mascot/TierOnboardingModal";
import { CloudAccountModal } from "@/components/auth/CloudAccountModal";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Barcell — Personal Interactive Excel Bootcamp & Practice Lab",
  description:
    "Laboratorium latihan & bootcamp Microsoft Excel interaktif pribadi dari pemula hingga professional: Spreadsheet Studio, Excel 365 Dynamic Arrays, Formula X-Ray, Shortcut Dojo, Broken Sheet Clinic, Pivot Studio, Power Query ETL, dan Automation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="min-h-dvh bg-[var(--color-background)] text-[var(--color-foreground)] antialiased">
        <Providers>
          <div className="flex min-h-dvh flex-col">
            <AppNavbar />
            <main className="flex-1">{children}</main>
          </div>
          <CommandPalette />
          <LiveKeystrokeHud />
          <TierOnboardingModal />
          <CloudAccountModal />
        </Providers>
      </body>
    </html>
  );
}
