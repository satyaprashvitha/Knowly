import { Purchases, PackageType, type Package } from "@revenuecat/purchases-js";

const PUBLIC_KEY = import.meta.env.VITE_REVENUECAT_PUBLIC_API_KEY;

export const PREMIUM_ENTITLEMENT = "premium";

let instance: Purchases | null = null;
let currentUserId: string | null = null;

export function getPurchases(appUserId: string): Purchases {
  if (!PUBLIC_KEY) {
    throw new Error("VITE_REVENUECAT_PUBLIC_API_KEY is not configured.");
  }

  if (instance && currentUserId === appUserId) {
    return instance;
  }

  instance = Purchases.configure(PUBLIC_KEY, appUserId);
  currentUserId = appUserId;
  return instance;
}

export function isConfigured(): boolean {
  return Boolean(PUBLIC_KEY);
}

export type { Package };
export { PackageType };
