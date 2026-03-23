import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import calculationsRouter from "./calculations";
import fubRouter from "./fub";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(calculationsRouter);
router.use(fubRouter);

export default router;
