# Knowly

An AI-powered study assistant that helps students understand their schoolwork faster. Upload a photo, paste an image URL, or type a question — Knowly explains it step-by-step, generates flashcards and quizzes, tracks streaks, and rewards progress with achievements.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at `/api`)
- `pnpm --filter @workspace/knowly run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed-achievements` — seed achievement definitions into DB
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite (Tailwind CSS v4, Framer Motion, Wouter, TanStack Query)
- Auth: Clerk (`@clerk/react`, `@clerk/express`)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI: OpenAI via Replit AI Integrations (`@workspace/integrations-openai-ai-server`)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/` — DB schema files (users, study, flashcards, quizzes, achievements)
- `lib/api-client-react/src/generated/` — generated React Query hooks + Zod schemas
- `artifacts/api-server/src/routes/` — all Express route handlers
- `artifacts/api-server/src/lib/` — shared middleware (requireAuth, ensureUser, logger)
- `artifacts/knowly/src/pages/` — frontend pages
- `artifacts/knowly/src/components/` — shared UI components

## Architecture decisions

- Contract-first API: all routes defined in OpenAPI spec first, then codegen produces hooks and schemas used in both frontend and backend
- Clerk auth is cookie-based on web — never add Authorization headers from the frontend; `requireAuth` middleware reads Clerk session from cookies
- SSE streaming for AI responses: raw `fetch` + `ReadableStream` on the client, streaming chat completions on the server
- Achievement unlocks are checked after each study session and quiz attempt (not a cron job)
- Free tier: 5 questions/day, tracked per-user in `daily_usage_count` + `daily_usage_date` fields

## Product

- **Ask**: type a question or paste an image URL, pick a subject, get a streamed AI explanation
- **Study sessions**: full conversation history with follow-up questions; generate flashcards or a quiz from any session
- **Flashcards**: AI-generated from session content; 3D flip animation; keyboard shortcuts (Space=flip, ←/→=mark)
- **Quizzes**: AI-generated multiple choice; one question at a time; explanations shown after each answer
- **Achievements**: 10 built-in achievements across streak, sessions, and quizzes categories
- **Streaks**: tracked daily, resets if a day is missed
- **Free/Premium**: free=5 questions/day; premium=unlimited + voice explanations

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm run typecheck:libs` before running the API server typecheck — leaf packages can't see new schema exports until composite libs are rebuilt
- Run `pnpm --filter @workspace/scripts run seed-achievements` once after DB setup to populate achievement definitions
- Vite config must use `tailwindcss({ optimize: false })` for Clerk + Tailwind v4 prod builds
- `index.css` must declare `@layer theme, base, clerk, components, utilities;` BEFORE `@import 'tailwindcss';`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
