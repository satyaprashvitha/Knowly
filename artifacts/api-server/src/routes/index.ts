import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import studyRouter from "./study";
import flashcardsRouter from "./flashcards";
import quizzesRouter from "./quizzes";
import achievementsRouter from "./achievements";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(studyRouter);
router.use(flashcardsRouter);
router.use(quizzesRouter);
router.use(achievementsRouter);
router.use(openaiRouter);

export default router;
