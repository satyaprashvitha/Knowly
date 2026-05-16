import { getUncachableStripeClient } from "./stripeClient";

async function seedProducts() {
  const stripe = await getUncachableStripeClient();

  console.log("Checking for existing Knowly Pro products...");

  const existing = await stripe.products.search({
    query: "name:'Knowly Pro' AND active:'true'",
  });

  if (existing.data.length > 0) {
    const product = existing.data[0];
    console.log(`Knowly Pro already exists (${product.id}). Listing prices:`);
    const prices = await stripe.prices.list({ product: product.id, active: true });
    for (const p of prices.data) {
      const interval = p.recurring?.interval ?? "one-time";
      console.log(`  ${interval}: $${(p.unit_amount! / 100).toFixed(2)} — ${p.id}`);
    }
    return;
  }

  console.log("Creating Knowly Pro product...");
  const product = await stripe.products.create({
    name: "Knowly Pro",
    description: "Unlimited AI questions, voice explanations, and premium study tools.",
    metadata: { entitlement: "knowly_pro" },
  });
  console.log(`Created product: ${product.id}`);

  const monthly = await stripe.prices.create({
    product: product.id,
    unit_amount: 499,
    currency: "usd",
    recurring: { interval: "month" },
    metadata: { lookup: "monthly" },
  });
  console.log(`Monthly price: $4.99/mo — ${monthly.id}`);

  const yearly = await stripe.prices.create({
    product: product.id,
    unit_amount: 3999,
    currency: "usd",
    recurring: { interval: "year" },
    metadata: { lookup: "yearly" },
  });
  console.log(`Yearly price: $39.99/yr — ${yearly.id}`);

  const lifetime = await stripe.prices.create({
    product: product.id,
    unit_amount: 9999,
    currency: "usd",
    metadata: { lookup: "lifetime" },
  });
  console.log(`Lifetime price: $99.99 one-time — ${lifetime.id}`);

  console.log("\nDone! Products and prices created in Stripe.");
  console.log("Webhooks will sync them to your database automatically.");
}

seedProducts().catch((err) => {
  console.error("Error seeding products:", err.message);
  process.exit(1);
});
