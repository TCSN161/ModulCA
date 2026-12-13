import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import SubscriptionAction from "@/features/leads/components/SubscriptionAction";

export const metadata: Metadata = { title: "Newsletter", robots: { index: false, follow: false } };

/** 6.05 — /newsletter/confirm#<token> and /newsletter/unsubscribe#<token> (links in our emails). */
export default async function NewsletterActionPage({ params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== "confirm" && action !== "unsubscribe") notFound();
  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-16">
        <SubscriptionAction action={action} />
      </main>
    </div>
  );
}
