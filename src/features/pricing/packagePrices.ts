/**
 * Package prices shown on /pricing (Costin, 18 Dec 2026). Display only: packages
 * are not on sale, nothing here reaches checkout. The amounts that will be
 * charged live in features/permit-package/sales (server only); compare the two
 * before the first sale.
 *
 * Notification prices include the architect's and structural engineer's
 * signatures, estimated. The permit price does not.
 */
export const PACKAGE_GROUPS = ["simple", "closed", "installations"] as const;
export type PackageGroup = (typeof PACKAGE_GROUPS)[number];

export const PACKAGE_PRICES_EUR: Record<"none" | "notification", Record<PackageGroup, number>> = {
  none: { simple: 149, closed: 199, installations: 249 },
  notification: { simple: 690, closed: 790, installations: 890 },
};

export const PERMIT_FROM_EUR = 990;
