import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.terms");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default function TermsPage() {
  const t = useTranslations("legal.terms");
  const tCommon = useTranslations("legal.common");
  const lastUpdated = t("lastUpdatedDate"); // terms have their own date

  return (
    <div className="min-h-screen bg-brand-bone-100">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-brand-bone-300/60 bg-white/95 backdrop-blur-md px-4 md:px-8">
        <Link href="/" className="text-lg font-bold text-brand-charcoal tracking-tight">
          Modul<span className="text-brand-olive-700">CA</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm text-brand-gray">
          <Link href="/" className="hover:text-brand-olive-700 transition-colors">{tCommon("home")}</Link>
          <Link href="/privacy" className="hover:text-brand-olive-700 transition-colors">{tCommon("privacy")}</Link>
        </nav>
      </header>

      <main className="max-w-3xl mx-auto px-4 md:px-8 py-12">
        <h1 className="text-2xl font-bold text-brand-charcoal mb-2">{t("title")}</h1>
        <p className="text-sm text-brand-gray mb-8">{tCommon("lastUpdated")} {lastUpdated}</p>

        <div className="space-y-8 text-sm text-brand-gray leading-relaxed">
          <Section title={t("sections.provider.title")}>
            <p>The ModulCA Platform is operated by:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li><strong>Legal entity:</strong> ATELIER DE PROIECTARE MCA S.R.L. </li>
              <li><strong>Registered address:</strong> Str. Lacul Plopului nr. 10, Sector 5, București, 051735, România</li>
              <li><strong>Registration (ONRC):</strong> J40/14760/2015</li>
              <li><strong>CUI:</strong> 35294600</li>
              <li><strong>Email:</strong> <a href="mailto:contact@modulca.eu" className="text-brand-olive-700 underline">contact@modulca.eu</a></li>
            </ul>
            <p className="mt-2 text-xs">
              This disclosure is provided in accordance with Romanian Law 365/2002 on e-commerce and
              EU Directive 2000/31/EC.
            </p>
          </Section>

          <Section title={t("sections.acceptance.title")}>
            <p>
              By accessing or using ModulCA (&quot;the Platform&quot;), you agree to be bound by
              these Terms of Service. If you do not agree, please do not use the Platform.
            </p>
          </Section>

          <Section title={t("sections.description.title")}>
            <p>
              ModulCA is an AI-powered modular construction design platform that allows users to
              design modular homes using a 3x3m grid system, generate visualizations, technical
              drawings, cost estimates, and connect with certified builders.
            </p>
            <p className="mt-2">
              The Platform is currently in <strong>Beta</strong>. Features may change, and the
              service may experience downtime or bugs.
            </p>
          </Section>

          <Section title={t("sections.accounts.title")}>
            <ul className="list-disc pl-5 space-y-1">
              <li>You must provide accurate information when creating an account</li>
              <li>You are responsible for maintaining the security of your account credentials</li>
              <li>You must be at least 16 years old to create an account</li>
              <li>One person may not maintain more than one free account</li>
            </ul>
          </Section>

          <Section title={t("sections.billing.title")}>
            <p>
              ModulCA offers free and paid subscription tiers (Explorer, Premium, Architect, Constructor).
              Paid plans are billed monthly or yearly via Stripe.
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>You may upgrade or downgrade your plan at any time via the Customer Portal.</li>
              <li>Downgrades take effect at the end of the current billing period.</li>
              <li>Prices are displayed in EUR and are final. MCA SRL is not registered for VAT (Romanian Fiscal Code art. 310), so no VAT is added. If this changes, the price shown at checkout will already include any VAT due.</li>
              <li>Subscriptions renew automatically until cancelled.</li>
            </ul>
            <p className="mt-3">
              <strong>Right of withdrawal (consumer purchases, EU Directive 2011/83).</strong> If you
              are an EU consumer, you have the right to withdraw from a paid subscription within
              <strong> 14 days</strong> of purchase without giving any reason. To exercise this right,
              email{" "}
              <a href="mailto:billing@modulca.eu" className="text-brand-olive-700 underline">billing@modulca.eu</a>
              {" "}within 14 days. Refunds are issued within 14 days of receipt of your withdrawal
              request using the original payment method.
            </p>
            <p className="mt-2">
              <strong>Digital-service waiver.</strong> By starting to use paid features during the
              14-day period (for example, generating AI renders, exporting drawings, or downloading
              content), you expressly consent to immediate performance of the service and acknowledge
              that you lose the right of withdrawal once the service has been fully performed, as
              permitted under Article 16(m) of Directive 2011/83/EU.
            </p>
            <p className="mt-2">
              <strong>Online dispute resolution.</strong> The EU Commission provides an online
              dispute resolution platform at{" "}
              <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener noreferrer" className="text-brand-olive-700 underline">
                ec.europa.eu/consumers/odr
              </a>. We do not commit to using alternative dispute resolution bodies unless required by law.
            </p>
          </Section>

          <Section title={t("sections.betaBonus.title")}>
            <p>
              New free accounts created until 31 January 2027 receive 3 months of Premium-level features at
              no cost. Accounts created from 1 February 2027 receive 1 month. People who asked to join the
              beta before that date and are on our list receive 3 months. The period starts on the day the
              account is created, applies once per account and requires a confirmed email address. No card is
              needed and nothing is charged automatically. Afterwards, the account continues on the free
              Explorer tier, or you may choose a paid plan.
            </p>
          </Section>

          <Section title={t("sections.referral.title")}>
            <p>
              <strong>Who can take part.</strong> Every ModulCA account holder gets a personal link. You send it to
              whoever you like; ModulCA never sends invitations on your behalf. The link is used when creating a new
              account. You cannot refer yourself or keep more than one free account. A friend can be referred only
              once, and their email address must not have been used with ModulCA before. A code is accepted only for
              an account created at most 7 days earlier.
            </p>
            <p className="mt-2">
              <strong>What your friend gets.</strong> After confirming their email address, your friend gets 30 days
              of Premium for free, with no card and no automatic renewal. While ModulCA is in beta, the link works as
              a beta invite: instead of the 30 days, the beta promotion applies (3 months at Premium level), on the
              same terms: no card and no automatic renewal. Someone who already has a paid plan or a beta invite gets
              no additional benefit.
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>
                <strong>One Premium month</strong> when your friend saves a first project with at least one module
                within 30 days of signing up. Granted only if you are on the Explorer plan, after a 7-day check.
              </li>
              <li>
                <strong>One more month</strong> when your friend pays a first invoice and 14 days pass without a
                refund. Granted only if you are on the Explorer plan.
              </li>
            </ul>
            <p className="mt-2">
              <strong>Limits.</strong> At most 6 months earned per calendar year and at most 10 pending invitations at
              a time. No rewards are granted beyond these limits. Earned months add up and are used one after another,
              after the beta promotion if you have one. They do not expire, have no cash value, cannot be redeemed for
              money and cannot be transferred.
            </p>
            <p className="mt-2">
              <strong>No reward.</strong> Accounts with disposable email addresses earn no rewards. There is no
              payment reward if your friend uses the same card as you or is refunded. Bulk sign-ups from the same link
              or IP address are reviewed before any reward, and the reward may be withheld.
            </p>
            <p className="mt-2">
              <strong>When earned months end.</strong> We delete nothing. Projects over your plan&apos;s limit become
              locked: you can view, export and delete them, but not edit them. You choose which projects stay active
              (one change every 30 days), or move to a paid plan, which unlocks all of them.
            </p>
            <p className="mt-2">
              <strong>Personal data.</strong> You see only the number and status of your invitations, never your
              friends&apos; names or email addresses. To prevent abuse we keep a fingerprint of the IP address for at
              most 30 days. See the Privacy Policy.
            </p>
            <p className="mt-2">
              <strong>Changes.</strong> We may change or end the programme, with notice on this page. Months already
              granted stay valid, and rewards for conditions met before the notice are granted under the rules in
              force at that time. In case of fraud or abuse we may cancel rewards obtained that way. The programme does
              not affect your statutory consumer rights, including the right of withdrawal.
            </p>
          </Section>

          <Section title={t("sections.content.title")}>
            <p>
              You retain ownership of all designs, configurations, and project data you create
              on ModulCA. By using the Platform, you grant us a limited license to store and
              process your content solely for providing the service.
            </p>
            <p className="mt-2">
              We do not claim ownership over your designs and will not use them for marketing
              without your explicit written consent.
            </p>
            <p className="mt-3">
              <strong>AI-generated renders and the public gallery.</strong> Images produced by
              the AI render pipeline are not protected by classical copyright under EU law because
              they lack a sufficient human creative input. If you choose to publish a render to
              our public gallery (via the &quot;Share publicly&quot; checkbox at save time), you
              grant ModulCA a non-exclusive, perpetual, royalty-free license to display the image
              alongside visible attribution (QR code or watermark linking back to ModulCA).
              Commercial reuse by third parties without preserving this attribution is not
              permitted. You may withdraw a render from the public gallery at any time by
              emailing{" "}
              <a href="mailto:privacy@modulca.eu" className="text-brand-olive-700 underline">privacy@modulca.eu</a>.
            </p>
          </Section>

          <Section title={t("sections.ai.title")}>
            <p>
              ModulCA uses AI services to generate renders, recommendations, and architectural
              analysis. AI-generated content is provided &quot;as is&quot; and should not be
              considered professional architectural or engineering advice.
            </p>
            <p className="mt-2">
              Always consult a licensed architect or structural engineer before making construction
              decisions based on ModulCA outputs.
            </p>
          </Section>

          <Section title={t("sections.acceptableUse.title")}>
            <p>You agree not to:</p>
            <ul className="list-disc pl-5 space-y-1 mt-1">
              <li>Use the Platform for any unlawful purpose</li>
              <li>Scrape, bulk-copy, or resell ModulCA content or designs</li>
              <li>Abuse AI generation features (excessive requests, harmful content)</li>
              <li>Share account credentials with unauthorized users</li>
              <li>Use automated tools to access the Platform without permission</li>
            </ul>
            <p className="mt-2 text-xs">
              Nothing in this clause restricts your rights to decompile or observe the software
              for the purpose of interoperability to the extent permitted by Article 6 of Directive
              2009/24/EC (EU Software Directive) or by mandatory local law.
            </p>
          </Section>

          <Section title={t("sections.liability.title")}>
            <p>
              ModulCA is a design tool, not a construction or engineering service. We are not
              responsible for:
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-1">
              <li>Construction outcomes based on Platform designs</li>
              <li>Cost estimates accuracy (these are indicative, not quotes)</li>
              <li>Building permit approvals or regulatory compliance</li>
              <li>Third-party builder performance or quality</li>
            </ul>
            <p className="mt-2">
              To the maximum extent permitted by law, our total liability is limited to the
              amount you paid for the service in the 12 months preceding the claim. Nothing in
              these Terms limits liability for fraud, gross negligence, death or personal injury
              caused by negligence, or any other liability that cannot be limited under applicable
              Romanian or EU consumer law.
            </p>
          </Section>

          <Section title={t("sections.termination.title")}>
            <p>
              We may suspend or terminate your account if you violate these terms. You may
              delete your account at any time by contacting us. Upon termination, your
              project data will be deleted within 30 days.
            </p>
          </Section>

          <Section title={t("sections.law.title")}>
            <p>
              These terms are governed by the laws of Romania and the European Union.
              Any disputes will be resolved in the courts of Romania.
            </p>
          </Section>

          <Section title={t("sections.contact.title")}>
            <p>
              For questions about these terms, contact us at{" "}
              <a href="mailto:contact@modulca.eu" className="text-brand-olive-700 underline">contact@modulca.eu</a>.
            </p>
          </Section>
        </div>
      </main>

      <footer className="border-t border-brand-bone-300/60 bg-brand-bone-100 py-8">
        <div className="max-w-3xl mx-auto px-4 flex items-center justify-between text-xs text-brand-gray">
          <span>{tCommon("beta")}</span>
          <div className="flex gap-4">
            <Link href="/" className="hover:text-brand-olive-700 transition-colors">{tCommon("home")}</Link>
            <Link href="/terms" className="hover:text-brand-olive-700 transition-colors font-semibold text-brand-olive-700">{tCommon("terms")}</Link>
            <Link href="/privacy" className="hover:text-brand-olive-700 transition-colors">{tCommon("privacy")}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-bold text-brand-charcoal mb-2">{title}</h2>
      {children}
    </section>
  );
}
