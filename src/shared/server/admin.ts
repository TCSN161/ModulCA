import type { NextRequest } from "next/server";
import { getAuthenticatedUser } from "@/shared/lib/api-auth";

/** Same default as the /admin page. Override with ADMIN_EMAILS="a@x.com,b@y.com" (Vercel env). */
const DEFAULT_ADMINS = "uii.acgs.auto@gmail.com";

const adminEmails = () =>
  (process.env.ADMIN_EMAILS || DEFAULT_ADMINS).split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

/** True only for a verified session whose confirmed email is on the admin list. */
export async function isAdminRequest(req: NextRequest): Promise<boolean> {
  const user = await getAuthenticatedUser(req);
  return !!user?.email && !!user.emailConfirmedAt && adminEmails().includes(user.email.toLowerCase());
}
