import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Inventarioya - Smart Cloud POS, Inventory & AI Business Intelligence",
  description:
    "Next-generation Cloud POS, Multi-branch Inventory, Staff Management, and Gemini AI Business Analytics platform.",
  keywords: ["POS", "Inventory Management", "Bangladesh POS", "Cloud Billing", "Gemini AI", "Retail Software"],
};

import { ApiLogDrawer } from "@/components/ui/ApiLogDrawer";
import { ServerWakeupBanner } from "@/components/ui/ServerWakeupBanner";
import { ServerMaintenanceOverlay } from "@/components/ui/ServerMaintenanceOverlay";
import { ThemeProvider } from "@/context/ThemeContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { ToastProvider } from "@/context/ToastContext";
import { AuthProvider } from "@/context/AuthContext";
import { BranchProvider } from "@/context/BranchContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('inventarioya_theme') || 'dark';
                  var root = document.documentElement;
                  if (theme === 'system') {
                    var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                    root.classList.toggle('dark', dark);
                    root.classList.toggle('light', !dark);
                  } else if (theme === 'light') {
                    root.classList.remove('dark');
                    root.classList.add('light');
                  } else {
                    root.classList.add('dark');
                    root.classList.remove('light');
                  }

                  var locale = localStorage.getItem('inventarioya_locale') || 'bn';
                  root.setAttribute('lang', locale);
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 antialiased selection:bg-indigo-500 selection:text-white transition-colors duration-200">
        <ThemeProvider>
          <LanguageProvider>
            <ToastProvider>
              <AuthProvider>
                <BranchProvider>
                  <ServerWakeupBanner />
                  <ServerMaintenanceOverlay />
                  {children}
                  <ApiLogDrawer />
                </BranchProvider>
              </AuthProvider>
            </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
