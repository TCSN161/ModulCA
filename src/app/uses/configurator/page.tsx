import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import ConfiguratorPage from "@/features/configurator/components/ConfiguratorPage";
import { isConfiguratorEnabled } from "@/features/configurator/flag";
import { UI } from "@/features/configurator/i18n";
import { uiLocale } from "@/features/design/rules/uiText";

/**
 * 5.37: /uses/configurator (optional ?use=<slug of /uses/[slug]>). Hidden: 404
 * unless the flag is on, noindex, linked from nowhere. Under /uses/ because
 * that prefix is public (no account) in src/proxy.ts.
 */
export async function generateMetadata(): Promise<Metadata> {
  const lang = uiLocale(await getLocale());
  return { title: UI.title[lang], description: UI.description[lang], robots: { index: false, follow: false }, alternates: {} };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ use?: string | string[] }> }) {
  if (!isConfiguratorEnabled()) notFound();
  const { use } = await searchParams;
  return <ConfiguratorPage use={typeof use === "string" ? use : undefined} />;
}
