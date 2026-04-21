import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import syncRouter from "./sync";
import ocRouter from "./oc";
import ocPendientesRouter from "./oc-pendientes";
import quiebresRouter from "./quiebres";
import reclamosRouter from "./reclamos";
import alertaRouter from "./alerta";
import planRouter from "./plan";
import faltantesRouter from "./faltantes";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(syncRouter);
router.use(ocRouter);
router.use(ocPendientesRouter);
router.use(quiebresRouter);
router.use(reclamosRouter);
router.use(alertaRouter);
router.use(planRouter);
router.use(faltantesRouter);

export default router;
