/**
 * 6.05 — what the lead API accepts. Shared by the forms (types) and the routes (validation).
 * Everything the browser sends is untrusted: lengths are capped and unknown keys are dropped.
 */
import { z } from "zod";
import { LOCALES } from "@/i18n/config";
import { LEAD_TOPICS, REGULARIZATION_TOPIC } from "./topics";

/** Bump when the newsletter consent text changes (stored with every subscription). */
export const CONSENT_VERSION = "2026-12-12";

const text = (max: number) => z.string().trim().max(max);
const oneLine = (max: number) => text(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
/** At least 6 digits: enough to call back, whatever the spacing or the +40 / 0040 prefix. */
const hasPhone = (p?: string) => (p ?? "").replace(/\D/g, "").length >= 6;

const base = {
  locale: z.enum(LOCALES).catch("en"),
  /** Honeypot: hidden from people, so a value means a bot. */
  website: z.string().max(500).optional(),
};

export const projectSummarySchema = z.object({
  type: oneLine(120),
  modules: z.number().int().min(0).max(500),
  areaM2: z.number().min(0).max(10_000),
  heightM: z.number().min(0).max(20).optional(),
  finish: oneLine(60).optional(),
  estimateEur: z.number().min(0).max(100_000_000),
  route: z.enum(["ac", "notification", "none", "unknown"]),
  /** Best route this use can reach (annexTypes.likelyRoute), when the answers are not complete. */
  likelyRoute: z.enum(["F1", "F2", "N1", "AC"]).optional(),
});
export type ProjectSummary = z.infer<typeof projectSummarySchema>;

const projectId = z.string().regex(/^[\w-]{1,64}$/);
/** Path only: never a query string or a hash, they can hold tokens. */
const page = z.string().max(300).transform((s) => s.split(/[?#]/)[0]).pipe(z.string().regex(/^\/[\w\-./%[\]]*$/));

export const leadSchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("contact"),
    name: oneLine(120).pipe(z.string().min(1)),
    /** Email, or a phone number instead (the /anexa-construita list accepts either). */
    email: z.union([z.literal("").transform(() => undefined), email]).optional(),
    phone: oneLine(40).optional(),
    topic: z.enum([...LEAD_TOPICS, REGULARIZATION_TOPIC]),
    message: text(4000).pipe(z.string().min(1)),
  }).refine((l) => !!l.email || hasPhone(l.phone), { path: ["email"] }),
  z.object({
    ...base,
    kind: z.enum(["quote", "consultation"]),
    name: oneLine(120).pipe(z.string().min(1)),
    email,
    phone: oneLine(40).optional(),
    message: text(4000).optional(),
    projectId,
    project: projectSummarySchema,
  }),
  z.object({
    ...base,
    kind: z.literal("feedback"),
    email: z.union([z.literal("").transform(() => undefined), email]).optional(),
    message: text(4000).pipe(z.string().min(1)),
    page,
    projectId: projectId.optional(),
  }),
]);
export type Lead = z.infer<typeof leadSchema>;
export type LeadInput = z.input<typeof leadSchema>;

export const subscribeSchema = z.object({
  ...base,
  email,
  /** The separate, unticked checkbox. Without it nothing is stored. */
  consent: z.literal(true),
  source: z.enum(["contact", "quote", "page"]).catch("page"),
});

export const subscriptionSchema = z.object({
  token: z.uuid(),
  action: z.enum(["confirm", "unsubscribe"]),
});
