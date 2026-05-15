import { Router, type IRouter } from "express";
import { eq, count, and } from "drizzle-orm";
import { db, flashcardDecks, flashcards, studyMessages } from "@workspace/db";
import { requireAuth } from "../lib/requireAuth";
import { ensureUser } from "../lib/ensureUser";
import { openai } from "@workspace/integrations-openai-ai-server";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/flashcards", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  await ensureUser(userId);

  const decks = await db.select().from(flashcardDecks).where(eq(flashcardDecks.userId, userId)).orderBy(flashcardDecks.createdAt);

  const result = await Promise.all(decks.map(async deck => {
    const cards = await db.select().from(flashcards).where(eq(flashcards.deckId, deck.id));
    const knownCount = cards.filter(c => c.isKnown).length;
    return { ...deck, cardCount: cards.length, knownCount };
  }));

  res.json(result);
});

router.post("/flashcards", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const { sessionId, title, subject } = req.body;
  await ensureUser(userId);

  if (!sessionId || !subject) {
    res.status(400).json({ error: "sessionId and subject are required" });
    return;
  }

  // Get session messages to generate flashcards from
  const messages = await db.select().from(studyMessages).where(eq(studyMessages.sessionId, sessionId)).orderBy(studyMessages.createdAt);
  const context = messages.map(m => `${m.role}: ${m.content}`).join("\n\n");

  const deckTitle = title || `${subject} Flashcards`;

  const [deck] = await db.insert(flashcardDecks).values({ userId, title: deckTitle, subject, sessionId }).returning();

  let cardData: { front: string; back: string }[] = [];
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 2048,
      messages: [
        {
          role: "system",
          content: "You are a study assistant. Generate 6-10 flashcards from the provided study session. Return ONLY a valid JSON array of objects with 'front' (question/term) and 'back' (answer/definition) fields.",
        },
        { role: "user", content: `Generate flashcards from this study session:\n\n${context}` },
      ],
    });
    const text = response.choices[0]?.message?.content ?? "[]";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) cardData = JSON.parse(jsonMatch[0]);
  } catch (err) {
    logger.error({ err }, "Error generating flashcards");
    cardData = [
      { front: "Study concept 1", back: "Review the session to fill this in" },
      { front: "Study concept 2", back: "Review the session to fill this in" },
    ];
  }

  const insertedCards = await Promise.all(
    cardData.map((c: { front: string; back: string }) => db.insert(flashcards).values({ deckId: deck.id, front: c.front, back: c.back }).returning())
  );
  const cards = insertedCards.flat();

  res.status(201).json({ ...deck, cardCount: cards.length, knownCount: 0, cards: cards.map(c => ({ ...c, isKnown: false })) });
});

router.get("/flashcards/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [deck] = await db.select().from(flashcardDecks).where(and(eq(flashcardDecks.id, id), eq(flashcardDecks.userId, userId))).limit(1);
  if (!deck) { res.status(404).json({ error: "Deck not found" }); return; }

  const cards = await db.select().from(flashcards).where(eq(flashcards.deckId, id)).orderBy(flashcards.id);
  const knownCount = cards.filter(c => c.isKnown).length;

  res.json({ ...deck, cardCount: cards.length, knownCount, cards });
});

router.delete("/flashcards/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [deck] = await db.select().from(flashcardDecks).where(and(eq(flashcardDecks.id, id), eq(flashcardDecks.userId, userId))).limit(1);
  if (!deck) { res.status(404).json({ error: "Deck not found" }); return; }

  await db.delete(flashcardDecks).where(eq(flashcardDecks.id, id));
  res.sendStatus(204);
});

router.patch("/flashcards/:id/cards/:cardId", requireAuth, async (req, res): Promise<void> => {
  const userId = req.userId!;
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const rawCard = Array.isArray(req.params.cardId) ? req.params.cardId[0] : req.params.cardId;
  const deckId = parseInt(raw, 10);
  const cardId = parseInt(rawCard, 10);
  const { isKnown } = req.body;

  const [deck] = await db.select().from(flashcardDecks).where(and(eq(flashcardDecks.id, deckId), eq(flashcardDecks.userId, userId))).limit(1);
  if (!deck) { res.status(404).json({ error: "Deck not found" }); return; }

  const [updated] = await db.update(flashcards).set({ isKnown: !!isKnown }).where(and(eq(flashcards.id, cardId), eq(flashcards.deckId, deckId))).returning();
  if (!updated) { res.status(404).json({ error: "Card not found" }); return; }

  res.json(updated);
});

export default router;
