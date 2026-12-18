/**
 * One-line link to the /anexa-construita waiting list. Meant for the annex calculator page
 * (/calculator-anexa, PR 107): `<AnnexBuiltLink lang={lang} />`. Server or client, no state.
 */
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { REGULARIZATION_UI as T } from "../i18n";

export default function AnnexBuiltLink({ lang, className = "" }: { lang: Locale; className?: string }) {
  return (
    <Link
      href="/anexa-construita"
      className={`inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-olive-700 underline hover:text-brand-teal-800 ${className}`}
      data-testid="annex-built-link"
    >
      {T.linkText[lang]} →
    </Link>
  );
}
