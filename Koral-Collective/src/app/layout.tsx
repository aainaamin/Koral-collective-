import type { Metadata } from "next";
import type { ReactNode } from "react";
import { EB_Garamond, Source_Sans_3 } from "next/font/google";

import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SkipToMain } from "@/components/layout/SkipToMain";
import { AnalyticsTracker } from "@/components/layout/AnalyticsTracker";
import { RouteChrome } from "@/components/layout/RouteChrome";
import { siteConfig } from "@/content/site";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.tagline,

  icons: {
    icon: "/images/branding/koral-collective-logo-transparent.png",
    shortcut: "/images/branding/koral-collective-logo-transparent.png",
    apple: "/images/branding/koral-collective-logo-transparent.png",
  },
};

const fontDisplay = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-display",
  display: "swap",
});

const fontBody = Source_Sans_3({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-body",
  display: "swap",
});

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`min-h-screen antialiased ${fontDisplay.variable} ${fontBody.variable}`}
      >
        <SkipToMain />
        <AnalyticsTracker />
        <RouteChrome header={<SiteHeader />} footer={<SiteFooter />}>{children}</RouteChrome>
      </body>
    </html>
  );
}
