import { useTranslations } from "next-intl";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import PackagesSection from "@/features/pricing/components/PackagesSection";
import PlansSection from "@/features/pricing/components/PlansSection";

/** 18 Dec 2026: two parts. Packages (building one annex, paid once) first, then subscriptions. */
export default function PricingPage() {
  const t = useTranslations("pricing");
  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <h1 className="text-3xl font-extrabold tracking-heading text-brand-charcoal sm:text-4xl">{t("title")}</h1>
        <p className="mb-10 mt-3 max-w-2xl text-lg font-medium leading-relaxed text-brand-charcoal" data-testid="pricing-rule">
          {t("subtitle")}
        </p>
        <PackagesSection />
        <PlansSection />
      </div>
    </div>
  );
}
