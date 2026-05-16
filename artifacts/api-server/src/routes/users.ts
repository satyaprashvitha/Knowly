import { Router, type IRouter } from "express";
import { eq, sql, count, avg } from "drizzle-orm";
import {
  db, users, studySessions, flashcardDecks, flashcards, quizzes, quizAttempts, achievementDefinitions, userAchievements,
} from "@workspace/db";
import { requireAuth } from "../lib/requireAuth";
import { ensureUser, getTodayString, FREE_DAILY_LIMIT, PREMIUM_DAILY_LIMIT, isOnTrial, trialEndsAt, hasUsedTrial } from "../lib/ensureUser";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/users/me", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const user = await ensureUser(userId);
  const totalSessions = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));
  const limit = user.plan === "premium" ? PREMIUM_DAILY_LIMIT : FREE_DAILY_LIMIT;

  const onTrial = isOnTrial(user);
  res.json({
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    plan: user.plan,
    streak: user.streak,
    totalSessions: Number(totalSessions[0]?.count ?? 0),
    dailyLimit: limit,
    isOnTrial: onTrial,
    isTrialUsed: hasUsedTrial(user),
    trialEndsAt: onTrial ? trialEndsAt(user).toISOString() : null,
    createdAt: user.createdAt,
  });
});

router.patch("/users/me", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const { displayName } = req.body;
  await ensureUser(userId);
  const [updated] = await db.update(users).set({ displayName, updatedAt: new Date() }).where(eq(users.id, userId)).returning();
  const totalSessions = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));
  const limit = updated.plan === "premium" ? PREMIUM_DAILY_LIMIT : FREE_DAILY_LIMIT;
  const onTrial = isOnTrial(updated);

  res.json({
    id: updated.id,
    email: updated.email,
    displayName: updated.displayName,
    avatarUrl: updated.avatarUrl,
    plan: updated.plan,
    streak: updated.streak,
    totalSessions: Number(totalSessions[0]?.count ?? 0),
    dailyLimit: limit,
    isOnTrial: onTrial,
    isTrialUsed: hasUsedTrial(updated),
    trialEndsAt: onTrial ? trialEndsAt(updated).toISOString() : null,
    createdAt: updated.createdAt,
  });
});

router.post("/users/me/subscription", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  await ensureUser(userId);
  const [updated] = await db.update(users).set({ plan: "premium", updatedAt: new Date() }).where(eq(users.id, userId)).returning();
  const totalSessions = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));

  res.json({
    id: updated.id,
    email: updated.email,
    displayName: updated.displayName,
    avatarUrl: updated.avatarUrl,
    plan: updated.plan,
    streak: updated.streak,
    totalSessions: Number(totalSessions[0]?.count ?? 0),
    dailyLimit: PREMIUM_DAILY_LIMIT,
    isOnTrial: false,
    isTrialUsed: hasUsedTrial(updated),
    trialEndsAt: null,
    createdAt: updated.createdAt,
  });
});

router.post("/users/me/trial", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const user = await ensureUser(userId);

  if (hasUsedTrial(user)) {
    res.status(409).json({ error: "Trial already used" });
    return;
  }

  const now = new Date();
  const [updated] = await db.update(users).set({ trialStartedAt: now, updatedAt: now }).where(eq(users.id, userId)).returning();
  const totalSessions = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));
  const limit = FREE_DAILY_LIMIT;

  res.json({
    id: updated.id,
    email: updated.email,
    displayName: updated.displayName,
    avatarUrl: updated.avatarUrl,
    plan: updated.plan,
    streak: updated.streak,
    totalSessions: Number(totalSessions[0]?.count ?? 0),
    dailyLimit: PREMIUM_DAILY_LIMIT,
    isOnTrial: true,
    isTrialUsed: true,
    trialEndsAt: trialEndsAt(updated).toISOString(),
    createdAt: updated.createdAt,
  });
});

router.get("/users/me/daily-usage", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const user = await ensureUser(userId);
  const today = getTodayString();
  const used = user.dailyUsageDate === today ? user.dailyUsageCount : 0;
  const limit = user.plan === "premium" ? PREMIUM_DAILY_LIMIT : FREE_DAILY_LIMIT;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  const onTrial = isOnTrial(user);
  res.json({
    used,
    limit,
    resetsAt: tomorrow.toISOString(),
    isPremium: user.plan === "premium",
    isOnTrial: onTrial,
    trialEndsAt: onTrial ? trialEndsAt(user).toISOString() : null,
  });
});

router.get("/users/me/stats", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const user = await ensureUser(userId);

  const totalSessionsResult = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));
  const totalFlashcardsResult = await db.select({ count: count() }).from(flashcardDecks).where(eq(flashcardDecks.userId, userId));
  const totalQuizzesResult = await db.select({ count: count() }).from(quizzes).where(eq(quizzes.userId, userId));

  const quizAttemptsResult = await db.select({ score: quizAttempts.score, total: quizAttempts.totalQuestions }).from(quizAttempts).where(eq(quizAttempts.userId, userId));
  let averageQuizScore: number | null = null;
  if (quizAttemptsResult.length > 0) {
    const pcts = quizAttemptsResult.map(a => a.total > 0 ? (a.score / a.total) * 100 : 0);
    averageQuizScore = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
  }

  // Weekly activity last 7 days
  const weeklyActivity: { date: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().split("T")[0];
    weeklyActivity.push({ date: d, count: 0 });
  }
  const sessions7days = await db.select({
    createdAt: studySessions.createdAt,
  }).from(studySessions).where(eq(studySessions.userId, userId));
  for (const s of sessions7days) {
    const day = new Date(s.createdAt).toISOString().split("T")[0];
    const idx = weeklyActivity.findIndex(w => w.date === day);
    if (idx !== -1) weeklyActivity[idx].count++;
  }

  // Subject breakdown
  const subjectRows = await db.select({
    subject: studySessions.subject,
    createdAt: studySessions.createdAt,
  }).from(studySessions).where(eq(studySessions.userId, userId));
  const subjectMap = new Map<string, { count: number; lastStudied: Date }>();
  for (const s of subjectRows) {
    const existing = subjectMap.get(s.subject);
    if (!existing || s.createdAt > existing.lastStudied) {
      subjectMap.set(s.subject, { count: (existing?.count ?? 0) + 1, lastStudied: s.createdAt });
    } else {
      subjectMap.set(s.subject, { count: existing.count + 1, lastStudied: existing.lastStudied });
    }
  }
  const subjectBreakdown = Array.from(subjectMap.entries()).map(([subject, v]) => ({
    subject,
    count: v.count,
    lastStudied: v.lastStudied.toISOString(),
  }));

  const unlockedResult = await db.select({ count: count() }).from(userAchievements).where(eq(userAchievements.userId, userId));
  const totalAchievementsResult = await db.select({ count: count() }).from(achievementDefinitions);

  res.json({
    streak: user.streak,
    longestStreak: user.longestStreak,
    totalSessions: Number(totalSessionsResult[0]?.count ?? 0),
    totalFlashcards: Number(totalFlashcardsResult[0]?.count ?? 0),
    totalQuizzes: Number(totalQuizzesResult[0]?.count ?? 0),
    averageQuizScore,
    weeklyActivity,
    subjectBreakdown,
    unlockedAchievements: Number(unlockedResult[0]?.count ?? 0),
    totalAchievements: Number(totalAchievementsResult[0]?.count ?? 0),
  });
});

export default router;
