import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { calculationsTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { requireAuth } from "../../lib/auth";
import { searchContact, pushNote, formatCalculationNote, type FullCalcData } from "../../lib/fub";
import { sendScenarioEmail } from "../../lib/email";
import type { Request } from "express";
import type { User } from "@workspace/db";

const router: IRouter = Router();

interface AuthRequest extends Request {
  user: User;
}

function requireAgentOrAdmin(req: Request, res: any, next: any): void {
  const user = (req as AuthRequest).user;
  if (user.userType === "lead") {
    res.status(403).json({ error: "Agents and admins only" });
    return;
  }
  next();
}

router.post("/calculations", requireAuth, async (req, res): Promise<void> => {
  const { calculationData, clientEmail } = req.body as {
    calculationData?: Record<string, unknown>;
    clientEmail?: string;
  };

  if (!calculationData || typeof calculationData !== "object") {
    res.status(400).json({ error: "calculationData is required" });
    return;
  }

  const user = (req as AuthRequest).user;
  const targetEmail = clientEmail ?? user.email;

  const [calculation] = await db
    .insert(calculationsTable)
    .values({
      userId: user.id,
      clientEmail: clientEmail ?? null,
      calculationData,
    })
    .returning();

  try {
    const contact = await searchContact(targetEmail);
    if (contact) {
      const note = formatCalculationNote(calculationData as FullCalcData);
      await pushNote(contact.id, note);
    }
  } catch (err) {
    req.log.warn({ err }, "FUB note push failed — saved locally");
  }

  res.json({ success: true, calculationId: calculation.id });
});

router.get("/calculations", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthRequest).user;

  let rows;
  if (user.userType === "admin") {
    rows = await db
      .select()
      .from(calculationsTable)
      .orderBy(calculationsTable.createdAt);
  } else if (user.userType === "agent") {
    rows = await db
      .select()
      .from(calculationsTable)
      .where(
        or(
          eq(calculationsTable.userId, user.id),
          eq(calculationsTable.clientEmail, user.email)
        )
      )
      .orderBy(calculationsTable.createdAt);
  } else {
    rows = await db
      .select()
      .from(calculationsTable)
      .where(eq(calculationsTable.userId, user.id))
      .orderBy(calculationsTable.createdAt);
  }

  res.json({ calculations: rows });
});

router.post("/calculations/email", requireAuth, requireAgentOrAdmin, async (req, res): Promise<void> => {
  const { calculationId, clientEmail } = req.body as {
    calculationId?: number;
    clientEmail?: string;
  };

  if (!calculationId || !clientEmail) {
    res.status(400).json({ error: "calculationId and clientEmail are required" });
    return;
  }

  const user = (req as AuthRequest).user;

  const [calc] = await db
    .select()
    .from(calculationsTable)
    .where(eq(calculationsTable.id, calculationId));

  if (!calc) {
    res.status(404).json({ error: "Calculation not found" });
    return;
  }

  const agentName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  const agentEmail = user.email;

  try {
    await sendScenarioEmail({
      to: clientEmail,
      agentName,
      agentEmail,
      data: calc.calculationData as FullCalcData,
    });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Scenario email failed");
    res.status(500).json({ error: "Email delivery failed" });
  }
});

export default router;
