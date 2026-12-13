"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/store";
import { authHeaders } from "@/shared/lib/authHeaders";
import type { FunnelReport, FunnelStep } from "../steps";

/** 6.05 — counts per funnel step per week, on /admin/analytics (internal page, English like the rest of it). */

const LABEL: Record<FunnelStep, string> = {
  visit: "Visit *",
  permit_checked: "Permit route checked *",
  project_saved: "Project saved",
  render_made: "Render made",
  contact_left: "Quote, contact or email left",
  checkout_started: "Package checkout started",
  paid: "Package paid",
};

const weekLabel = (monday: string) =>
  new Date(`${monday}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const th: React.CSSProperties = { textAlign: "right", padding: "10px 12px", fontSize: "11px", fontWeight: 700, color: "#888", whiteSpace: "nowrap" };
const td: React.CSSProperties = { textAlign: "right", padding: "8px 12px", fontVariantNumeric: "tabular-nums" };
const left: React.CSSProperties = { textAlign: "left", position: "sticky", left: 0, background: "#141414", whiteSpace: "nowrap" };

export default function FunnelTable() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [report, setReport] = useState<FunnelReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/funnel", { headers: await authHeaders() });
      const body = await res.json();
      setReport(res.ok ? body : null);
      setError(res.ok ? null : body.error ?? "Failed to load");
    } catch {
      setError("Network error");
    }
  }, []);

  useEffect(() => { void load(); }, [load, isAuthenticated]);

  return (
    <section style={{ marginBottom: "32px" }} data-testid="funnel">
      <h2 style={{ fontSize: "18px", fontWeight: 600, marginBottom: "12px" }}>Funnel per week</h2>
      {error && <p style={{ color: "#fca5a5", fontSize: "14px" }}>{error}</p>}
      {!report && !error && <p style={{ color: "#888", fontSize: "14px" }}>Loading…</p>}
      {report && (
        <>
          <div style={{ background: "#141414", borderRadius: "12px", border: "1px solid #222", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #333" }}>
                  <th scope="col" style={{ ...th, ...left }}>Week from</th>
                  {report.weeks.map((w, i) => (
                    <th scope="col" key={w} style={th}>{weekLabel(w)}{i === report.weeks.length - 1 ? " (now)" : ""}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.steps.map(({ step, cells }) => (
                  <tr key={step} style={{ borderBottom: "1px solid #222" }}>
                    <th scope="row" style={{ ...td, ...left, fontWeight: 600 }}>{LABEL[step]}</th>
                    {cells ? cells.map((c, i) => (
                      <td key={report.weeks[i]} style={{ ...td, color: c.count ? "#e0e0e0" : "#666" }}>
                        {c.count}
                        {c.test > 0 && <span style={{ color: "#fbbf24" }}> +{c.test} test</span>}
                      </td>
                    )) : (
                      <td colSpan={report.weeks.length} style={{ ...td, textAlign: "left", color: "#888" }}>
                        No data: the table is missing (migrations 020 / 022) or cannot be read
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ color: "#888", fontSize: "12px", lineHeight: 1.6, marginTop: "8px" }}>
            * Only visitors who accepted analytics, once per browser session; the real number is higher. The other steps are counted
            from saved records, for everyone, our own tests included. So do not read one row divided by another as an exact conversion rate.
            &quot;Test&quot; = Stripe test payments. Subscriptions are not included. People who unsubscribe or never confirm disappear from past weeks.
          </p>
        </>
      )}
    </section>
  );
}
