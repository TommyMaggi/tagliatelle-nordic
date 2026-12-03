import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import ControlsDrawer from "./components/ControlsDrawer";
import { AsItWasLogo } from "./components/AsItWasLogo";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "AsItWas: prove the web as it was",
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
            <Link href="/demo">Live demo</Link>
            <Link href="/verify">Verify a seal</Link>
            <ControlsDrawer />
          </nav>
        </header>
        <main>{children}</main>
        <footer className="foot">
          Snapshots by Keenable Time Machine · Payments and license keys by CREEM (test mode) · AI comparison of the two versions
        </footer>
      </body>
    </html>
  );
}
