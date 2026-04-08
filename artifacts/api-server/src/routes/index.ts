import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import syncRouter from "./sync";
import ocRouter from "./oc";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(syncRouter);
router.use(ocRouter);

export default router;
