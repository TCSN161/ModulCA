import Link from "next/link";
import { getImageProps } from "next/image";
import { useTranslations } from "next-intl";
import { imagePath } from "../uses";
import { ANNEX_START_HREF } from "../links";

const SMALL_LINK =
  "block w-fit py-2 text-sm font-medium text-brand-gray underline underline-offset-4 hover:text-brand-charcoal lg:text-white/85 lg:hover:text-white";

/**
 * One button (18 Dec 2026): a visitor sees in 10 seconds what we do and where to click.
 * Desktop: wide render behind the text (hero-gazebo.jpg, building on the right).
 * Below lg: the 4:3 render on top, whole building visible, text under it.
 */
export default function Hero() {
  const t = useTranslations("showcase");
  const common = { alt: t("concept.alt", { name: t("uses.gazebo.name") }), fill: true, sizes: "100vw", priority: true };
  const { props: wide } = getImageProps({ ...common, src: imagePath("hero-gazebo") });
  const { props: small } = getImageProps({ ...common, src: imagePath("gazebo") });

  return (
    <section className="relative lg:flex lg:min-h-[78vh] lg:items-center">
      <div className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-[16/9] lg:absolute lg:inset-0 lg:aspect-auto">
        <picture>
          <source media="(min-width: 1024px)" srcSet={wide.srcSet} sizes="100vw" />
          <img {...small} alt={common.alt} className="object-cover lg:object-top" />
        </picture>
        <div className="absolute inset-0 hidden bg-gradient-to-r from-black/75 via-black/20 to-transparent lg:block" />
        <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
          {t("concept.badge")}
        </span>
      </div>
      <div className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="max-w-lg">
          <h1 className="mb-4 text-4xl font-extrabold leading-[1.05] tracking-heading text-brand-charcoal sm:text-5xl lg:text-6xl lg:text-white">
            {t("hero.title")}
          </h1>
          <p className="mb-7 text-base leading-relaxed text-brand-gray sm:text-lg lg:text-white/90">{t("hero.subtitle")}</p>
          <Link
            href={ANNEX_START_HREF}
            data-testid="hero-cta"
            className="btn-primary flex min-h-[52px] justify-center px-9 py-4 text-center text-lg sm:inline-flex"
          >
            {t("hero.cta")}
          </Link>
          <div className="mt-3 flex flex-wrap gap-x-6">
            <Link href="/calculator-anexa" data-testid="hero-calculator" className={SMALL_LINK}>{t("hero.calculator")}</Link>
            <Link href="/project/demo/choose" className={SMALL_LINK}>{t("hero.demo")}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
