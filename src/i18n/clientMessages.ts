/**
 * Texts sent to the browser with every page. Groups read only by server
 * components stay out: their text is already in the page's HTML.
 * clientMessages.test.ts fails if a browser component starts using one of them.
 */
export const SERVER_ONLY = ["faq", "press", "legal", "cookies"] as const;
/** Groups of which the browser needs only a part. */
export const CLIENT_PART = { showcase: ["nav"] } as const;

type Messages = Record<string, unknown>;

export function clientMessages(all: Messages): Messages {
  const out: Messages = { ...all };
  for (const key of SERVER_ONLY) delete out[key];
  for (const [key, parts] of Object.entries(CLIENT_PART)) {
    const group = all[key] as Messages | undefined;
    if (group) out[key] = Object.fromEntries(parts.filter((p) => p in group).map((p) => [p, group[p]]));
  }
  return out;
}
