import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import syncRouter from "./sync";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(syncRouter);

export default router;
