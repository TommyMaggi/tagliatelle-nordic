"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const HOOD = [
  { href: "/creem", label: "How we use CREEM" },
  { href: "/keenable", label: "How we use Keenable" },
  { href: "/usage", label: "Usage tracker (internal)" },
];

// Header links that mark the page you are on. "Under the hood" is a dropdown that the server hides at publish.
export default function NavLinks({ hood }: { hood: boolean }) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  // Close the dropdown after navigating, on Escape, and on a click outside it.
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const d = menu.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const cur = (href: string) => (path === href ? "page" : undefined);
  return (
    <>
      <Link href="/demo" aria-current={cur("/demo")}>Live demo</Link>
      <Link href="/account" aria-current={cur("/account")}>My reports</Link>
      <Link href="/#pricing" className="nav-pricing">Pricing</Link>
      <Link href="/verify" aria-current={cur("/verify")}>Verify a seal</Link>
      <Link href="/compliance" aria-current={cur("/compliance")} className="nav-compliance">Compliance</Link>
      {hood && (
        <details className="hood" ref={menu}>
          <summary className={HOOD.some((h) => h.href === path) ? "on" : undefined}>Under the hood</summary>
          <div className="hood-menu" role="menu">
            {HOOD.map((h) => (
              <Link key={h.href} href={h.href} role="menuitem" aria-current={cur(h.href)}>
                {h.label}
              </Link>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
