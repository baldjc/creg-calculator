import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { calculationsTable } from "@workspace/db";
import { eq, or, and, gte } from "drizzle-orm";
import { requireAuth } from "../../lib/auth";
import { searchContact, pushNote, formatCalculationNote, type FullCalcData } from "../../lib/fub";
import { sendScenarioEmail, sendShareEmail } from "../../lib/email";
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

  // FUB note + lead self-email (background — don't block the response)
  (async () => {
    try {
      const contact = await searchContact(targetEmail);
      if (contact) {
        const note = formatCalculationNote(calculationData as FullCalcData);
        await pushNote(contact.id, note);
      }

      // Send branded scenario email to the lead's own address when they save
      if (user.userType === "lead") {
        let agentName = "Chamberlain Real Estate Group";
        let agentEmail = "jared@chamberlaingroup.ca";

        if (contact?.assignedTo) {
          const agentContact = await searchContact(contact.assignedTo);
          if (agentContact) {
            const name = [agentContact.firstName, agentContact.lastName].filter(Boolean).join(" ");
            if (name) agentName = name;
            agentEmail = contact.assignedTo;
          }
        }

        await sendScenarioEmail({
          to: user.email,
          agentName,
          agentEmail,
          data: calculationData as FullCalcData,
        });
      }
    } catch (err) {
      req.log.warn({ err }, "Post-save FUB/email task failed");
    }
  })();

  res.json({ success: true, calculationId: calculation.id, emailSent: user.userType === "lead" });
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
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    rows = await db
      .select()
      .from(calculationsTable)
      .where(
        and(
          eq(calculationsTable.userId, user.id),
          gte(calculationsTable.createdAt, thirtyDaysAgo)
        )
      )
      .orderBy(calculationsTable.createdAt);
  }

  res.json({ calculations: rows });
});

router.post("/calculations/share", requireAuth, async (req, res): Promise<void> => {
  const { recipientEmail, calculationData } = req.body as {
    recipientEmail?: string;
    calculationData?: Record<string, unknown>;
  };

  if (!recipientEmail || !calculationData) {
    res.status(400).json({ error: "recipientEmail and calculationData are required" });
    return;
  }

  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRx.test(recipientEmail)) {
    res.status(400).json({ error: "Invalid recipient email" });
    return;
  }

  const user = (req as AuthRequest).user;
  const senderName = [user.firstName, user.lastName].filter(Boolean).join(" ") || "Someone";
  const accessUrl = "https://calculator.chamberlaingroup.ca";

  try {
    await sendShareEmail({
      to: recipientEmail,
      senderName,
      data: calculationData as FullCalcData,
      accessUrl,
    });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Share email failed");
    res.status(500).json({ error: "Email delivery failed. Please try again." });
  }
});

router.post("/calculations/email", requireAuth, requireAgentOrAdmin, async (req, res): Promise<void> => {
  const { calculationId, clientEmail, ccEmail } = req.body as {
    calculationId?: number;
    clientEmail?: string;
    ccEmail?: string;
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

  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const rawCc = ccEmail && emailRx.test(ccEmail) ? ccEmail : agentEmail;
  const resolvedCc = rawCc.toLowerCase() !== clientEmail.toLowerCase() ? rawCc : undefined;

  try {
    await sendScenarioEmail({
      to: clientEmail,
      agentName,
      agentEmail,
      cc: resolvedCc,
      data: calc.calculationData as FullCalcData,
    });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Scenario email failed");
    res.status(500).json({ error: "Email delivery failed" });
  }
});

export default router;
