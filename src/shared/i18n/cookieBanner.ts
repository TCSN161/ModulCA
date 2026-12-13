/** 6.05 — cookie banner texts (RO + EN + NL). The EN text is the one that was on the site before. */
import type { Locale } from "@/i18n/config";

type T = Record<Locale, string>;

export const COOKIE_BANNER: Record<"label" | "text" | "policy" | "decline" | "accept", T> = {
  label: { en: "Cookies", ro: "Cookie-uri", nl: "Cookies" },
  text: {
    en: "We use cookies and analytics to understand how you use ModulCA and improve your experience. No personal data is sold.",
    ro: "Folosim cookie-uri și statistici ca să înțelegem cum este folosit ModulCA și să îl îmbunătățim. Nu vindem date personale.",
    nl: "We gebruiken cookies en statistieken om te begrijpen hoe ModulCA wordt gebruikt en om het te verbeteren. We verkopen geen persoonsgegevens.",
  },
  policy: { en: "Privacy Policy", ro: "Politica de confidențialitate", nl: "Privacybeleid" },
  decline: { en: "Decline", ro: "Refuz", nl: "Weigeren" },
  accept: { en: "Accept", ro: "Accept", nl: "Accepteren" },
};
