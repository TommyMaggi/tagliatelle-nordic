import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import ControlsDrawer from "./components/ControlsDrawer";
import NavLinks from "./components/NavLinks";
import { showUnderTheHood } from "./lib/flags";
import { AsItWasLogo } from "./components/AsItWasLogo";

const sans = Space_Grotesk({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "AsItWas: see what the page used to say",
  description: "See what a web page said on a past date, compare it with today, and seal the result so anyone can check it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <header className="top">
          <Link href="/" className="brand" aria-label="AsItWas, home">
            <AsItWasLogo />
          </Link>
          <nav>
            <NavLinks hood={showUnderTheHood()} />
            <ControlsDrawer />
          </nav>
        </header>
        <main>{children}</main>
        <footer className="foot">
          Archive: Keenable Time Machine · Payments and seals: CREEM (test mode) · AI comparison, quotes checked word for word ·{" "}
          <Link href="/compliance">Compliance</Link> · Not legal advice
        </footer>
      </body>
    </html>
  );
}
