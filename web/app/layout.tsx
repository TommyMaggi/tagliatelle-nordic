import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import ControlsDrawer from "./components/ControlsDrawer";

export const metadata: Metadata = {
  title: "AsOfAudit: what did this page say on that day?",
  description: "See what a web page said on a past date, compare it with today, and seal the result so anyone can check it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <Link href="/" className="brand">
            <span className="mark">§</span> AsOfAudit
          </Link>
          <nav>
            <Link href="/">Audit a page</Link>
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
