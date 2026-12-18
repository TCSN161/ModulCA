/**
 * Topics of the contact form. Kept apart from schema.ts so the browser form does
 * not download the validation library (about 33 KB), which only the API needs.
 */
export const LEAD_TOPICS = ["annex", "price", "permit", "technical", "partner", "other"] as const;
export type LeadTopic = (typeof LEAD_TOPICS)[number];

/**
 * Not in the /contact list: only the /anexa-construita waiting list sends it (annexes built
 * without papers, to regularize). The team email subject then starts with [Regularizare].
 */
export const REGULARIZATION_TOPIC = "regularization";
