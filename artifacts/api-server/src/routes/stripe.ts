import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { users } from "@workspace/db/schema";
import { requireAuth } from "../lib/requireAuth";
import { ensureUser } from "../lib/ensureUser";
import { getUncachableStripeClient } from "../lib/stripeClient";

const router: IRouter = Router();

const BASE_URL = `https://${process.env.REPLIT_DOMAINS?.split(",")[0] ?? "localhost"}`;

router.get("/stripe/prices", async (req, res): Promise<void> => {
  try {
    const result = await db.execute(sql`
      SELECT
        pr.id,
        pr.unit_amount,
        pr.currency,
        pr.recurring,
        p.name AS product_name,
        p.metadata AS product_metadata
      FROM stripe.prices pr
      JOIN stripe.products p ON p.id = pr.product
      WHERE pr.active = true AND p.active = true
      ORDER BY pr.unit_amount ASC
    `);
    res.json({ data: result.rows });
  } catch (err: any) {
    req.log.error({ err }, "Failed to fetch Stripe prices");
    res.status(500).json({ error: "Failed to fetch prices" });
  }
});

router.post("/stripe/checkout", requireAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.userId!;
    const { priceId } = req.body as { priceId: string };

    if (!priceId) {
      res.status(400).json({ error: "priceId is required" });
      return;
    }

    const user = await ensureUser(userId);

    const stripe = await getUncachableStripeClient();

    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { userId },
      });
      customerId = customer.id;
      await db
        .update(users)
        .set({ stripeCustomerId: customerId, updatedAt: new Date() })
        .where(eq(users.id, userId));
    }

    const priceRow = await db.execute(
      sql`SELECT * FROM stripe.prices WHERE id = ${priceId} LIMIT 1`
    );
    const price = priceRow.rows[0] as Record<string, unknown> | undefined;
    const mode = price?.recurring ? "subscription" : "payment";

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: mode as "subscription" | "payment",
      success_url: `${BASE_URL}/settings?checkout_success=1`,
      cancel_url: `${BASE_URL}/settings`,
    });

    res.json({ url: session.url });
  } catch (err: any) {
    req.log.error({ err }, "Failed to create checkout session");
    res.status(500).json({ error: "Failed to create checkout session" });
  }
});

router.post("/stripe/portal", requireAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.userId!;
    const [user] = await db.select().from(users).where(eq(users.id, userId));

    if (!user?.stripeCustomerId) {
      res.status(400).json({ error: "No billing account found" });
      return;
    }

    const stripe = await getUncachableStripeClient();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${BASE_URL}/settings`,
    });

    res.json({ url: portalSession.url });
  } catch (err: any) {
    req.log.error({ err }, "Failed to create billing portal session");
    res.status(500).json({ error: "Failed to create billing portal" });
  }
});

router.post("/stripe/sync", requireAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.userId!;
    const [user] = await db.select().from(users).where(eq(users.id, userId));

    if (!user?.stripeCustomerId) {
      res.json({ plan: user?.plan ?? "free" });
      return;
    }

    const subResult = await db.execute(sql`
      SELECT status FROM stripe.subscriptions
      WHERE customer = ${user.stripeCustomerId}
      AND status IN ('active', 'trialing')
      ORDER BY created DESC
      LIMIT 1
    `);

    const hasActiveSub = subResult.rows.length > 0;

    if (hasActiveSub && user.plan !== "premium") {
      await db
        .update(users)
        .set({ plan: "premium", updatedAt: new Date() })
        .where(eq(users.id, userId));
    } else if (!hasActiveSub && user.plan === "premium" && user.stripeCustomerId) {
      const paymentResult = await db.execute(sql`
        SELECT id FROM stripe.payment_intents
        WHERE customer = ${user.stripeCustomerId}
        AND status = 'succeeded'
        LIMIT 1
      `);
      if (paymentResult.rows.length === 0) {
        await db
          .update(users)
          .set({ plan: "free", updatedAt: new Date() })
          .where(eq(users.id, userId));
      }
    }

    const [updated] = await db.select().from(users).where(eq(users.id, userId));
    res.json({ plan: updated?.plan ?? "free" });
  } catch (err: any) {
    req.log.error({ err }, "Failed to sync subscription");
    res.status(500).json({ error: "Failed to sync subscription" });
  }
});

export default router;
