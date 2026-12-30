import { Hono } from "hono";
import type { FlowController } from "../controllers/flow.controller.ts";

export const flowRoutes = (flowController: FlowController) =>
  new Hono()
    .get("/flows", ...flowController.list)
    .post("/flows", ...flowController.create)
    .post("/flow-plans", ...flowController.createFromPlan)
    .patch("/flows/:flowId", ...flowController.edit)
    .put("/flows/:flowId/activity", ...flowController.changeActivity)
    .post("/flows/:flowId/runs", ...flowController.run)
    .delete("/flows/:flowId", ...flowController.remove)
    .post("/flow-rehearsals", ...flowController.rehearse)
    .get("/flow-runs", ...flowController.listRuns)
    .post("/flow-runs/answers", ...flowController.answerSteps)
    .get("/flow-notices", ...flowController.listNotices)
    .post("/flow-notices/delivered", ...flowController.markNoticesDelivered);
