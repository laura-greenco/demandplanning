import { Router, type IRouter } from "express";
import { syncAll } from "../services/sheetsSync";

const router: IRouter = Router();

router.post("/dashboard/sync", async (req, res): Promise<void> => {
  try {
    const result = await syncAll();
    req.log.info({ syncResult: result }, "Sheets sync completed");
    res.json({ ok: true, ...result });
  } catch (err: any) {
    req.log.error({ err }, "Sheets sync failed");
    res.status(500).json({ ok: false, error: err?.message ?? "Sync failed" });
  }
});

export default router;
