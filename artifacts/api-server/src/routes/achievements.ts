import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, achievementDefinitions, userAchievements, studySessions, quizAttempts, users } from "@workspace/db";
import { requireAuth } from "../lib/requireAuth";
import { ensureUser } from "../lib/ensureUser";

const router: IRouter = Router();

router.get("/achievements", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  await ensureUser(userId);

  const definitions = await db.select().from(achievementDefinitions).orderBy(achievementDefinitions.id);
  const unlocked = await db.select().from(userAchievements).where(eq(userAchievements.userId, userId));
  const unlockedMap = new Map(unlocked.map(u => [u.achievementId, u]));

  // Get user progress for dynamic thresholds
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const totalSessionsResult = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));
  const totalSessions = Number(totalSessionsResult[0]?.count ?? 0);
  const streak = user[0]?.streak ?? 0;
  const quizAttemptCount = await db.select({ count: count() }).from(quizAttempts).where(eq(quizAttempts.userId, userId));
  const totalQuizAttempts = Number(quizAttemptCount[0]?.count ?? 0);

  const getProgress = (def: typeof definitions[0]): number => {
    if (def.category === "streak") return Math.min(streak, def.threshold);
    if (def.category === "sessions") return Math.min(totalSessions, def.threshold);
    if (def.category === "quizzes") return Math.min(totalQuizAttempts, def.threshold);
    return 0;
  };

  const result = definitions.map(def => {
    const ua = unlockedMap.get(def.id);
    return {
      id: def.id,
      key: def.key,
      title: def.title,
      description: def.description,
      icon: def.icon,
      category: def.category,
      threshold: def.threshold,
      unlocked: !!ua,
      unlockedAt: ua?.unlockedAt?.toISOString() ?? null,
      progress: getProgress(def),
    };
  });

  res.json(result);
});

export async function checkAndGrantAchievements(userId: string): Promise<void> {
  const definitions = await db.select().from(achievementDefinitions);
  const unlocked = await db.select().from(userAchievements).where(eq(userAchievements.userId, userId));
  const unlockedIds = new Set(unlocked.map(u => u.achievementId));

  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0]) return;

  const totalSessionsResult = await db.select({ count: count() }).from(studySessions).where(eq(studySessions.userId, userId));
  const totalSessions = Number(totalSessionsResult[0]?.count ?? 0);
  const streak = user[0].streak;
  const quizAttemptCount = await db.select({ count: count() }).from(quizAttempts).where(eq(quizAttempts.userId, userId));
  const totalQuizAttempts = Number(quizAttemptCount[0]?.count ?? 0);

  for (const def of definitions) {
    if (unlockedIds.has(def.id)) continue;
    let achieved = false;
    if (def.category === "streak" && streak >= def.threshold) achieved = true;
    if (def.category === "sessions" && totalSessions >= def.threshold) achieved = true;
    if (def.category === "quizzes" && totalQuizAttempts >= def.threshold) achieved = true;
    if (achieved) {
      await db.insert(userAchievements).values({ userId, achievementId: def.id }).onConflictDoNothing();
    }
  }
}

export default router;
