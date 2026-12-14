import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { QUIZ_UI as T } from "@/features/quiz/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await getLocale()) as Locale;
  const title = T.metaTitle[lang], description = T.metaDescription[lang];
  return {
    title,
    description,
    openGraph: {
      title: `${title} | ModulCA`,
      description,
      images: [{ url: `/og?${new URLSearchParams({ title })}`, width: 1200, height: 630 }],
    },
  };
}

export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
