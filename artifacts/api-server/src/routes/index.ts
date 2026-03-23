import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import calculationsRouter from "./calculations";
import fubRouter from "./fub";
import youtubeRouter from "./youtube";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(calculationsRouter);
router.use(fubRouter);
router.use(youtubeRouter);

export default router;
