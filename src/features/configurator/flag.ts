/**
 * 5.37: the one-screen annex configurator ships dark.
 * Server only: on in local dev and on Vercel preview deployments, off in
 * production until CONFIGURATOR_ENABLED=1 (or "true") is set. "0" forces it off.
 */
export function isConfiguratorEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.CONFIGURATOR_ENABLED;
  if (v) return v === "1" || v === "true";
  return env.VERCEL_ENV === "preview" || env.NODE_ENV === "development";
}
