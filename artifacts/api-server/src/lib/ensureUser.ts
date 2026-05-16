import { db, users } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { User } from "@workspace/db";

export async function ensureUser(userId: string, email?: string, displayName?: string): Promise<User> {
  const existing = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }
  const [created] = await db.insert(users).values({
    id: userId,
    email: email ?? `${userId}@unknown.local`,
    displayName: displayName ?? null,
    plan: "free",
    streak: 0,
  }).returning();
  return created;
}

export function getTodayString(): string {
  return new Date().toISOString().split("T")[0];
}

export const FREE_DAILY_LIMIT = 5;
export const PREMIUM_DAILY_LIMIT = 999;
export const TRIAL_DAYS = 7;

export function hasUsedTrial(user: User): boolean {
  return user.trialStartedAt !== null;
}

export function isOnTrial(user: User): boolean {
  if (user.plan === "premium" || !user.trialStartedAt) return false;
  const trialEnd = new Date(user.trialStartedAt);
  trialEnd.setDate(trialEnd.getDate() + TRIAL_DAYS);
  return new Date() < trialEnd;
}

export function trialEndsAt(user: User): Date {
  const start = user.trialStartedAt ?? new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + TRIAL_DAYS);
  return end;
}

export async function checkAndIncrementUsage(user: User): Promise<{ allowed: boolean; used: number; limit: number }> {
  const today = getTodayString();
  const limit = (user.plan === "premium" || isOnTrial(user)) ? PREMIUM_DAILY_LIMIT : FREE_DAILY_LIMIT;

  let used = user.dailyUsageDate === today ? user.dailyUsageCount : 0;
  if (used >= limit) return { allowed: false, used, limit };

  await db.update(users).set({
    dailyUsageCount: used + 1,
    dailyUsageDate: today,
    updatedAt: new Date(),
  }).where(eq(users.id, user.id));

  return { allowed: true, used: used + 1, limit };
}

export async function updateStreak(userId: string): Promise<void> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return;

  const today = getTodayString();
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

  let newStreak = user.streak;
  if (user.lastStudyDate === today) return; // already counted today
  if (user.lastStudyDate === yesterday) {
    newStreak = user.streak + 1;
  } else {
    newStreak = 1;
  }

  const longestStreak = Math.max(newStreak, user.longestStreak);

  await db.update(users).set({
    streak: newStreak,
    longestStreak,
    lastStudyDate: today,
    updatedAt: new Date(),
  }).where(eq(users.id, userId));
}
