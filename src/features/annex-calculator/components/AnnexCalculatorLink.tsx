import Link from "next/link";
import { CALC_TEXT as T, type Lang } from "../text";

/**
 * Link to the calculator. Placed on /anexa-construita; the footer has its own short link.
 * Not on the landing page yet: that waits for a decision from Costin.
 */
export default function AnnexCalculatorLink({ lang, className }: { lang: Lang; className?: string }) {
  return (
    <Link
      href="/calculator-anexa"
      className={className ?? "inline-flex rounded-full bg-brand-olive-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-olive-800"}
    >
      {T.linkLabel[lang]}
    </Link>
  );
}
