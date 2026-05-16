import Stripe from "stripe";
import { eq, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { users } from "@workspace/db/schema";
import { getStripeSync, getStripeCredentials } from "./stripeClient";

async function updatePlanByCustomerId(customerId: string, plan: "free" | "premium") {
  await db
    .update(users)
    .set({ plan, updatedAt: new Date() })
    .where(eq(users.stripeCustomerId, customerId));
}

async function handleSubscriptionEvent(event: Stripe.Event) {
  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated"
  ) {
    const sub = event.data.object as Stripe.Subscription;
    const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    const isActive = sub.status === "active" || sub.status === "trialing";
    await updatePlanByCustomerId(customerId, isActive ? "premium" : "free");
  }

  if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    await updatePlanByCustomerId(customerId, "free");
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const customerId =
      typeof session.customer === "string" ? session.customer : session.customer?.id;
    if (customerId && session.mode === "payment" && session.payment_status === "paid") {
      await updatePlanByCustomerId(customerId, "premium");
    }
  }
}

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        "STRIPE WEBHOOK ERROR: Payload must be a Buffer. " +
          "This usually means express.json() parsed the body before reaching this handler. " +
          "FIX: Ensure webhook route is registered BEFORE app.use(express.json())."
      );
    }

    const sync = await getStripeSync();
    await sync.processWebhook(payload, signature);

    try {
      const { secretKey, webhookSecret } = await getStripeCredentials();
      if (webhookSecret) {
        const stripe = new Stripe(secretKey);
        const event = stripe.webhooks.constructEvent(
          payload.toString("utf8"),
          signature,
          webhookSecret
        );
        await handleSubscriptionEvent(event);
      }
    } catch (_err) {
      // Non-fatal: stripe-replit-sync already processed the webhook
    }
  }
}
