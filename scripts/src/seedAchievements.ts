import { db, achievementDefinitions } from "@workspace/db";

const ACHIEVEMENTS = [
  // Streak achievements
  { key: "streak_3", title: "On a Roll", description: "Study 3 days in a row", icon: "flame", category: "streak", threshold: 3 },
  { key: "streak_7", title: "Week Warrior", description: "Study 7 days in a row", icon: "flame", category: "streak", threshold: 7 },
  { key: "streak_30", title: "Dedicated Scholar", description: "Study 30 days in a row", icon: "star", category: "streak", threshold: 30 },
  // Session achievements
  { key: "sessions_1", title: "First Step", description: "Complete your first study session", icon: "book-open", category: "sessions", threshold: 1 },
  { key: "sessions_10", title: "Knowledge Seeker", description: "Complete 10 study sessions", icon: "book-open", category: "sessions", threshold: 10 },
  { key: "sessions_50", title: "Study Champion", description: "Complete 50 study sessions", icon: "trophy", category: "sessions", threshold: 50 },
  { key: "sessions_100", title: "Century Scholar", description: "Complete 100 study sessions", icon: "graduation-cap", category: "sessions", threshold: 100 },
  // Quiz achievements
  { key: "quizzes_1", title: "Quiz Taker", description: "Complete your first quiz", icon: "check-circle", category: "quizzes", threshold: 1 },
  { key: "quizzes_5", title: "Quiz Enthusiast", description: "Complete 5 quizzes", icon: "check-circle", category: "quizzes", threshold: 5 },
  { key: "quizzes_20", title: "Quiz Master", description: "Complete 20 quizzes", icon: "award", category: "quizzes", threshold: 20 },
];

async function seed() {
  console.log("Seeding achievement definitions...");
  for (const a of ACHIEVEMENTS) {
    await db.insert(achievementDefinitions).values(a).onConflictDoNothing();
  }
  console.log(`Seeded ${ACHIEVEMENTS.length} achievement definitions.`);
  process.exit(0);
}

seed().catch(err => {
  console.error("Seed failed:", err);
  process.exit(1);
});
