import { Router, type IRouter } from "express";
import healthRouter from "./health";
import moviesRouter from "./movies";
import watchlistRouter from "./watchlist";
import recommendationsRouter from "./recommendations";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(moviesRouter);
router.use(watchlistRouter);
router.use(recommendationsRouter);
router.use(openaiRouter);

export default router;
