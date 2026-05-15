import { pgTable, serial, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { users } from "./users";

export const studySessions = pgTable("study_sessions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  subject: text("subject").notNull().default("other"),
  questionText: text("question_text"),
  imageUrl: text("image_url"),
  status: text("status").notNull().default("pending"), // pending | completed | error
  messageCount: integer("message_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const insertStudySessionSchema = createInsertSchema(studySessions).omit({
  id: true,
  messageCount: true,
  createdAt: true,
  updatedAt: true,
});

export type StudySession = typeof studySessions.$inferSelect;
export type InsertStudySession = z.infer<typeof insertStudySessionSchema>;

export const studyMessages = pgTable("study_messages", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => studySessions.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // user | assistant
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const insertStudyMessageSchema = createInsertSchema(studyMessages).omit({
  id: true,
  createdAt: true,
});

export type StudyMessage = typeof studyMessages.$inferSelect;
export type InsertStudyMessage = z.infer<typeof insertStudyMessageSchema>;
