import Link from "next/link";
import { useTranslations } from "next-intl";
import { CONTACT_EMAIL, mailtoHref, whatsappHref } from "../uses";

/** Contact buttons: our form (/contact, 6.05) with the subject prefilled. WhatsApp appears only when NEXT_PUBLIC_WHATSAPP_NUMBER is set. */
export function ContactButtons({ subject, className = "" }: { subject: string; className?: string }) {
  const t = useTranslations("showcase.contact");
  const wa = whatsappHref(subject);
  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      <Link href={`/contact?about=${encodeURIComponent(subject)}`} className="btn-primary min-h-[44px] justify-center px-6 py-3 text-center text-sm">
        {t("email")}
      </Link>
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-secondary min-h-[44px] justify-center px-6 py-3 text-center text-sm">
          WhatsApp
        </a>
      )}
    </div>
  );
}

export default function ContactSection({ subject }: { subject: string }) {
  const t = useTranslations("showcase.contact");
  return (
    <section id="contact" className="scroll-mt-20 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl rounded-[16px] border border-brand-bone-300 bg-white p-6 text-center sm:p-10">
        <h2 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal sm:text-3xl">{t("title")}</h2>
        <p className="mx-auto mb-6 max-w-xl text-sm leading-relaxed text-brand-gray sm:text-base">{t("text")}</p>
        <ContactButtons subject={subject} className="justify-center" />
        <p className="mt-4 text-xs text-brand-gray">
          <a href={mailtoHref(subject)} className="hover:underline">{CONTACT_EMAIL}</a>
        </p>
      </div>
    </section>
  );
}
