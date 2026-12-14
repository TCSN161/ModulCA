import { authHeaders } from "@/shared/lib/authHeaders";

/**
 * Ask the server to send an account email to the signed-in user (fire-and-forget, never throws).
 * The server reads the address from the session.
 */
export async function requestAccountEmail(type: "welcome" | "password_reset_confirm", displayName?: string): Promise<void> {
  try {
    await fetch("/api/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ type, displayName }),
    });
  } catch {
    /* non-blocking */
  }
}
