"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AuthNav } from "@/features/auth/components/AuthNav";
import LanguageSwitcher from "@/features/shared/components/LanguageSwitcher";
import { ANNEX_START_HREF } from "../links";

/** One header for the public pages; below lg everything lives in the menu. */
export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const t = useTranslations("showcase.nav");
  const tNav = useTranslations("nav");

  const links = [
    { href: "/#uses", label: t("uses") },
    { href: "/#sizes", label: t("sizes") },
    { href: "/#process", label: t("how") },
    { href: "/#faq", label: t("faq") },
    { href: "/portfolio", label: tNav("portfolio") },
    { href: "/pricing", label: t("plans") },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-brand-bone-300/60 bg-brand-bone-100/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="text-xl font-bold tracking-heading text-brand-charcoal">
          Modul<span className="text-brand-olive-700">CA</span>
        </Link>

        <nav className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap text-sm font-medium text-brand-gray hover:text-brand-charcoal">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
          <AuthNav hideDemo />
          <Link
            href={ANNEX_START_HREF}
            className="whitespace-nowrap rounded-[12px] bg-brand-olive-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-olive-800"
          >
            {t("start")}
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            href={ANNEX_START_HREF}
            className="whitespace-nowrap rounded-[12px] bg-brand-olive-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            {t("start")}
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={tNav("toggleMenu")}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-brand-charcoal hover:bg-brand-bone-200"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" d={open ? "M6 6l12 12M18 6L6 18" : "M4 6h16M4 12h16M4 18h16"} />
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-brand-bone-300 bg-brand-bone-100 px-4 py-3 lg:hidden">
          <nav className="flex flex-col">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-brand-charcoal hover:bg-brand-bone-200"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-brand-bone-300 px-3 pt-3">
            <LanguageSwitcher variant="inline" />
            <AuthNav hideDemo />
          </div>
        </div>
      )}
    </header>
  );
}
