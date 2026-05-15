import { Router, type IRouter } from "express";
import { eq, and, desc, sql } from "drizzle-orm";
import { db, studySessions, studyMessages, users } from "@workspace/db";
import { requireAuth } from "../lib/requireAuth";
import { ensureUser, checkAndIncrementUsage, updateStreak } from "../lib/ensureUser";
import { openai } from "@workspace/integrations-openai-ai-server";
import { checkAndGrantAchievements } from "./achievements";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const SUBJECT_PROMPTS: Record<string, string> = {
  math: "You are a patient, encouraging math tutor. Break down math problems step-by-step, show each calculation clearly, and explain the underlying concepts. Use simple language. For equations, write them clearly.",
  science: "You are an enthusiastic science tutor. Explain scientific concepts in simple terms with real-world examples. Break down processes step-by-step and connect concepts to things students see in everyday life.",
  history: "You are an engaging history tutor. Explain historical events with context, cause and effect, and help students understand why things happened. Make connections between events and their impacts.",
  english: "You are a supportive English and literature tutor. Help with grammar, writing, reading comprehension, and literary analysis. Provide clear examples and explain rules in simple terms.",
  other: "You are a helpful, patient study assistant. Explain concepts clearly, break down problems step-by-step, and use simple language that's easy to understand.",
};

router.get("/study/sessions", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  await ensureUser(userId);
  const { subject, limit = "20", offset = "0" } = req.query as Record<string, string>;

  let query = db.select().from(studySessions).where(eq(studySessions.userId, userId)).$dynamic();
  if (subject) query = query.where(and(eq(studySessions.userId, userId), eq(studySessions.subject, subject)));

  const sessions = await query.orderBy(desc(studySessions.createdAt)).limit(parseInt(limit)).offset(parseInt(offset));
  res.json(sessions);
});

router.post("/study/sessions", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const user = await ensureUser(userId);
  const { questionText, subject = "other", imageUrl } = req.body;

  if (!questionText && !imageUrl) {
    res.status(400).json({ error: "questionText or imageUrl is required" });
    return;
  }

  const usageCheck = await checkAndIncrementUsage(user);
  if (!usageCheck.allowed) {
    res.status(429).json({ error: "Daily limit reached. Upgrade to Premium for unlimited questions." });
    return;
  }

  const title = questionText
    ? questionText.slice(0, 80) + (questionText.length > 80 ? "..." : "")
    : `${subject} question`;

  const [session] = await db.insert(studySessions).values({
    userId,
    title,
    subject,
    questionText: questionText || null,
    imageUrl: imageUrl || null,
    status: "pending",
  }).returning();

  // Insert user message
  const userContent = questionText || (imageUrl ? `Please explain this: ${imageUrl}` : "");
  await db.insert(studyMessages).values({ sessionId: session.id, role: "user", content: userContent });

  // Generate initial AI response (non-streaming for creation)
  const systemPrompt = SUBJECT_PROMPTS[subject] || SUBJECT_PROMPTS.other;
  let aiResponse = "";
  try {
    const messages: { role: "system" | "user"; content: string | { type: string; text?: string; image_url?: { url: string } }[] }[] = [
      { role: "system", content: `${systemPrompt}\n\nIMPORTANT: Always structure your response with:\n1. A brief overview\n2. Step-by-step explanation\n3. Key takeaways or things to remember\n\nUse clear headings and bullet points. Keep language accessible for students.` },
    ];

    if (imageUrl) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: questionText || "Please explain what you see in this image and teach me about it." },
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      });
    } else {
      messages.push({ role: "user", content: userContent });
    }

    const response = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 2048,
      messages: messages as Parameters<typeof openai.chat.completions.create>[0]["messages"],
    });
    aiResponse = response.choices[0]?.message?.content ?? "I had trouble generating a response. Please try asking again.";
  } catch (err) {
    logger.error({ err }, "Error generating AI response");
    aiResponse = "I encountered an issue generating your explanation. Please try again.";
  }

  await db.insert(studyMessages).values({ sessionId: session.id, role: "assistant", content: aiResponse });

  await db.update(studySessions).set({
    status: "completed",
    messageCount: 2,
    updatedAt: new Date(),
  }).where(eq(studySessions.id, session.id));

  await updateStreak(userId);
  await checkAndGrantAchievements(userId);

  const [updatedSession] = await db.select().from(studySessions).where(eq(studySessions.id, session.id)).limit(1);
  res.status(201).json(updatedSession);
});

router.get("/study/sessions/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [session] = await db.select().from(studySessions).where(and(eq(studySessions.id, id), eq(studySessions.userId, userId))).limit(1);
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const messages = await db.select().from(studyMessages).where(eq(studyMessages.sessionId, id)).orderBy(studyMessages.createdAt);
  res.json({ ...session, messages });
});

router.delete("/study/sessions/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [session] = await db.select().from(studySessions).where(and(eq(studySessions.id, id), eq(studySessions.userId, userId))).limit(1);
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  await db.delete(studySessions).where(eq(studySessions.id, id));
  res.sendStatus(204);
});

router.post("/study/sessions/:id/messages", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { content } = req.body;

  if (!content) { res.status(400).json({ error: "content is required" }); return; }

  const [session] = await db.select().from(studySessions).where(and(eq(studySessions.id, id), eq(studySessions.userId, userId))).limit(1);
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  await db.insert(studyMessages).values({ sessionId: id, role: "user", content });

  const history = await db.select().from(studyMessages).where(eq(studyMessages.sessionId, id)).orderBy(studyMessages.createdAt);
  const systemPrompt = SUBJECT_PROMPTS[session.subject] || SUBJECT_PROMPTS.other;

  const chatMessages = [
    { role: "system" as const, content: `${systemPrompt}\n\nContinue helping this student. Be patient and encouraging.` },
    ...history.map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 2048,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const chunkContent = chunk.choices[0]?.delta?.content;
      if (chunkContent) {
        fullResponse += chunkContent;
        res.write(`data: ${JSON.stringify({ content: chunkContent })}\n\n`);
      }
    }
  } catch (err) {
    logger.error({ err }, "Error streaming AI response");
    const fallback = "I had trouble generating a response. Please try again.";
    fullResponse = fallback;
    res.write(`data: ${JSON.stringify({ content: fallback })}\n\n`);
  }

  await db.insert(studyMessages).values({ sessionId: id, role: "assistant", content: fullResponse });

  const msgCount = history.length + 2;
  await db.update(studySessions).set({ messageCount: msgCount, updatedAt: new Date() }).where(eq(studySessions.id, id));

  res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  res.end();
});

router.get("/study/subjects", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  await ensureUser(userId);

  const sessions = await db.select({
    subject: studySessions.subject,
    createdAt: studySessions.createdAt,
  }).from(studySessions).where(eq(studySessions.userId, userId));

  const subjectMap = new Map<string, { count: number; lastStudied: Date }>();
  for (const s of sessions) {
    const existing = subjectMap.get(s.subject);
    if (!existing || s.createdAt > existing.lastStudied) {
      subjectMap.set(s.subject, { count: (existing?.count ?? 0) + 1, lastStudied: s.createdAt });
    } else {
      subjectMap.set(s.subject, { count: existing.count + 1, lastStudied: existing.lastStudied });
    }
  }

  const result = Array.from(subjectMap.entries()).map(([subject, v]) => ({
    subject,
    count: v.count,
    lastStudied: v.lastStudied.toISOString(),
  }));

  res.json(result);
});

export default router;
