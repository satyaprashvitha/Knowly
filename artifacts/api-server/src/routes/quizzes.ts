import { Router, type IRouter } from "express";
import { eq, and, max } from "drizzle-orm";
import { db, quizzes, quizQuestions, quizAttempts, studyMessages } from "@workspace/db";
import { requireAuth } from "../lib/requireAuth";
import { ensureUser } from "../lib/ensureUser";
import { openai } from "@workspace/integrations-openai-ai-server";
import { checkAndGrantAchievements } from "./achievements";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/quizzes", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  await ensureUser(userId);

  const quizList = await db.select().from(quizzes).where(eq(quizzes.userId, userId)).orderBy(quizzes.createdAt);

  const result = await Promise.all(quizList.map(async quiz => {
    const questions = await db.select({ id: quizQuestions.id }).from(quizQuestions).where(eq(quizQuestions.quizId, quiz.id));
    const attempts = await db.select({ score: quizAttempts.score, total: quizAttempts.totalQuestions }).from(quizAttempts).where(eq(quizAttempts.quizId, quiz.id));
    const bestScore = attempts.length > 0 ? Math.max(...attempts.map(a => a.total > 0 ? Math.round((a.score / a.total) * 100) : 0)) : null;
    return { ...quiz, questionCount: questions.length, attemptCount: attempts.length, bestScore };
  }));

  res.json(result);
});

router.post("/quizzes", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const { sessionId, title, subject, questionCount = 5 } = req.body;
  await ensureUser(userId);

  if (!sessionId || !subject) {
    res.status(400).json({ error: "sessionId and subject are required" });
    return;
  }

  const messages = await db.select().from(studyMessages).where(eq(studyMessages.sessionId, sessionId)).orderBy(studyMessages.createdAt);
  const context = messages.map(m => `${m.role}: ${m.content}`).join("\n\n");
  const quizTitle = title || `${subject} Quiz`;

  const [quiz] = await db.insert(quizzes).values({ userId, title: quizTitle, subject, sessionId }).returning();

  let questionData: { questionText: string; options: string[]; correctAnswer: string; explanation: string }[] = [];
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 4096,
      messages: [
        {
          role: "system",
          content: `You are a study assistant. Generate exactly ${questionCount} multiple-choice quiz questions from the provided study session. Return ONLY a valid JSON array of objects with fields: "questionText" (string), "options" (array of 4 strings), "correctAnswer" (one of the options strings, exact match), "explanation" (brief explanation of why this answer is correct).`,
        },
        { role: "user", content: `Generate quiz questions from this study session:\n\n${context}` },
      ],
    });
    const text = response.choices[0]?.message?.content ?? "[]";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) questionData = JSON.parse(jsonMatch[0]);
  } catch (err) {
    logger.error({ err }, "Error generating quiz questions");
    questionData = [{
      questionText: "What was the main topic covered in this session?",
      options: ["Topic A", "Topic B", "Topic C", "Topic D"],
      correctAnswer: "Topic A",
      explanation: "Review your session to see the main topic.",
    }];
  }

  const insertedQuestions = await Promise.all(
    questionData.map((q, i) => db.insert(quizQuestions).values({
      quizId: quiz.id,
      questionText: q.questionText,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      order: i,
    }).returning())
  );
  const questions = insertedQuestions.flat();

  res.status(201).json({ ...quiz, questionCount: questions.length, attemptCount: 0, bestScore: null, questions });
});

router.get("/quizzes/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [quiz] = await db.select().from(quizzes).where(and(eq(quizzes.id, id), eq(quizzes.userId, userId))).limit(1);
  if (!quiz) { res.status(404).json({ error: "Quiz not found" }); return; }

  const questions = await db.select().from(quizQuestions).where(eq(quizQuestions.quizId, id)).orderBy(quizQuestions.order);
  const attempts = await db.select({ score: quizAttempts.score, total: quizAttempts.totalQuestions }).from(quizAttempts).where(eq(quizAttempts.quizId, id));
  const bestScore = attempts.length > 0 ? Math.max(...attempts.map(a => a.total > 0 ? Math.round((a.score / a.total) * 100) : 0)) : null;

  res.json({ ...quiz, questionCount: questions.length, attemptCount: attempts.length, bestScore, questions });
});

router.get("/quizzes/:id/attempts", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const attempts = await db.select().from(quizAttempts).where(and(eq(quizAttempts.quizId, id), eq(quizAttempts.userId, userId))).orderBy(quizAttempts.completedAt);
  res.json(attempts);
});

router.post("/quizzes/:id/attempts", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const quizId = parseInt(raw, 10);
  const { answers } = req.body;

  const [quiz] = await db.select().from(quizzes).where(and(eq(quizzes.id, quizId), eq(quizzes.userId, userId))).limit(1);
  if (!quiz) { res.status(404).json({ error: "Quiz not found" }); return; }

  const questions = await db.select().from(quizQuestions).where(eq(quizQuestions.quizId, quizId));
  const answeredMap = new Map((answers as { questionId: number; selectedAnswer: string; isCorrect: boolean }[]).map(a => [a.questionId, a]));

  let score = 0;
  const processedAnswers = questions.map(q => {
    const ans = answeredMap.get(q.id);
    const isCorrect = ans?.selectedAnswer === q.correctAnswer;
    if (isCorrect) score++;
    return { questionId: q.id, selectedAnswer: ans?.selectedAnswer ?? "", isCorrect };
  });

  const [attempt] = await db.insert(quizAttempts).values({
    quizId,
    userId,
    score,
    totalQuestions: questions.length,
    answers: processedAnswers,
  }).returning();

  await checkAndGrantAchievements(userId);
  res.status(201).json(attempt);
});

export default router;
