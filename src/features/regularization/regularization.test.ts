import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { leadSchema } from "@/features/leads/schema";
import { teamLeadEmail } from "@/features/leads/emails";
import { REGULARIZATION_UI } from "./i18n";
import { hasContact, regularizationLead, type RegularizationAnswers } from "./message";

type Leaf = Record<string, string>;
const leaves = (v: unknown): Leaf[] =>
  Array.isArray(v) ? v.flatMap(leaves)
  : v && typeof v === "object" && "ro" in v ? [v as Leaf]
  : v && typeof v === "object" ? Object.values(v).flatMap(leaves)
  : [];

const answers: RegularizationAnswers = {
  name: "Ion Test", email: "", phone: "0722 123 456", county: "Cluj", areaM2: "24,5", kind: "kitchen",
  cadastral: "123456", notes: "Făcută în 2015.", website: "",
};

describe("/anexa-construita text", () => {
  it("has every text in RO, EN and NL", () => {
    const all = leaves(REGULARIZATION_UI);
    expect(all.length).toBeGreaterThan(30);
    for (const t of all) for (const l of LOCALES) expect(t[l]?.trim(), JSON.stringify(t)).toBeTruthy();
  });

  it("promises no prices", () => {
    expect(JSON.stringify(REGULARIZATION_UI)).not.toMatch(/€|\blei\b|EUR/);
  });
});

describe("waiting-list lead", () => {
  it("accepts a phone instead of an email and tags the team email [Regularizare]", () => {
    const parsed = leadSchema.safeParse(regularizationLead(answers, "ro"));
    expect(parsed.success).toBe(true);
    const lead = parsed.data!;
    expect(lead).toMatchObject({ kind: "contact", topic: "regularization", phone: "0722 123 456" });
    expect(lead.email).toBeUndefined();
    expect(lead.message).toContain("Județ: Cluj");
    expect(lead.message).toContain("25 m²");
    expect(lead.message).toContain("Anexa: Bucătărie de vară");
    expect(lead.message).toContain("Nr. cadastral: 123456");
    const mail = teamLeadEmail(lead, { stored: true });
    expect(mail.subject.startsWith("[Regularizare] ")).toBe(true);
    expect(mail.subject).not.toContain("Ion");
  });

  it("needs an email or a phone", () => {
    const none = { ...answers, phone: "" };
    expect(hasContact(none)).toBe(false);
    expect(leadSchema.safeParse(regularizationLead(none, "ro")).success).toBe(false);
    expect(leadSchema.safeParse(regularizationLead({ ...none, email: "ion@example.com" }, "en")).success).toBe(true);
  });

  it("the /contact form still needs a valid email and its usual topics", () => {
    const contact = { kind: "contact", locale: "ro", name: "Ana", email: "ana@example.com", topic: "annex", message: "Salut" };
    expect(leadSchema.safeParse(contact).success).toBe(true);
    expect(leadSchema.safeParse({ ...contact, email: "" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...contact, email: "nope" }).success).toBe(false);
    expect(teamLeadEmail(leadSchema.parse(contact), { stored: true }).subject.startsWith("Mesaj de contact")).toBe(true);
  });
});
