import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import "./globals.css";

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Mama J's Cookbook",
    template: "%s · Mama J's Cookbook",
  },
  description: "A private family recipe book. Everyone can read. The cook who wrote a recipe decides who else may change it.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();

  return (
    <html lang="en" className={`${sourceSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full font-sans text-foreground">
        <div className="flex min-h-full flex-col">
          <SiteHeader user={user} />
          <main className="flex-1">{children}</main>
          <footer className="no-print border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
          An online version of Mom&apos;s cookbook. Just harder to spill sauce on.
          </footer>
        </div>
      </body>
    </html>
  );
}
