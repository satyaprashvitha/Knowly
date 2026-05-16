import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { users } from "@workspace/db/schema";

const router: IRouter = Router();

type RevenueCatEvent = {
  event: {
    type: string;
    app_user_id: string;
    entitlement_ids?: string[];
    entitlement_id?: string;
    expiration_at_ms?: number;
  };
  api_version?: string;
};

const PREMIUM_ENTITLEMENT = process.env.REVENUECAT_PREMIUM_ENTITLEMENT_ID ?? "premium";

const PREMIUM_GRANTING_EVENTS = new Set([
  "INITIAL_PURCHASE",
  "RENEWAL",
  "PRODUCT_CHANGE",
  "UNCANCELLATION",
  "NON_RENEWING_PURCHASE",
]);

const PREMIUM_REVOKING_EVENTS = new Set([
  "CANCELLATION",
  "EXPIRATION",
  "SUBSCRIPTION_PAUSED",
  "REFUND",
]);

router.post("/revenuecat/webhook", async (req, res): Promise<void> => {
  const expectedAuth = process.env.REVENUECAT_WEBHOOK_AUTH_HEADER;
  if (!expectedAuth) {
    req.log.error("REVENUECAT_WEBHOOK_AUTH_HEADER not set — refusing webhook");
    res.status(503).json({ error: "Webhook not configured" });
    return;
  }

  const auth = req.header("authorization");
  if (auth !== expectedAuth) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const payload = req.body as RevenueCatEvent;
  const evt = payload?.event;
  if (!evt?.type || !evt.app_user_id) {
    res.status(400).json({ error: "Malformed event" });
    return;
  }

  const entitlements = evt.entitlement_ids ?? (evt.entitlement_id ? [evt.entitlement_id] : []);
  const touchesPremium = entitlements.length === 0 || entitlements.includes(PREMIUM_ENTITLEMENT);

  if (!touchesPremium) {
    res.status(200).json({ received: true, ignored: "entitlement_mismatch" });
    return;
  }

  try {
    if (PREMIUM_GRANTING_EVENTS.has(evt.type)) {
      await db
        .update(users)
        .set({ plan: "premium", updatedAt: new Date() })
        .where(eq(users.id, evt.app_user_id));
    } else if (PREMIUM_REVOKING_EVENTS.has(evt.type)) {
      await db
        .update(users)
        .set({ plan: "free", updatedAt: new Date() })
        .where(eq(users.id, evt.app_user_id));
    }

    res.status(200).json({ received: true });
  } catch (err: any) {
    req.log.error({ err }, "Failed to apply RevenueCat event");
    res.status(500).json({ error: "Failed to apply event" });
  }
});

export default router;
