import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { calculationsTable, usersTable, sessionsTable } from "@workspace/db";
import { eq, or, and, gt, isNull } from "drizzle-orm";
import { requireAuth } from "../../lib/auth";
import { searchContact, pushNote, formatCalculationNote } from "../../lib/fub";
import type { Request } from "express";
import type { User } from "@workspace/db";

const router: IRouter = Router();

interface AuthRequest extends Request {
  user: User;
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
      const d = calculationData as {
        purchasePrice?: number;
        downPayment?: number;
        downPaymentPercent?: number;
        monthlyPI?: number;
        totalMonthlyCost?: number;
        grossHousehold?: number;
        netMonthly?: number;
        housingPercent?: number;
      };
      const note = formatCalculationNote({
        purchasePrice: d.purchasePrice ?? 0,
        downPayment: d.downPayment ?? 0,
        downPaymentPercent: d.downPaymentPercent ?? 0,
        monthlyPI: d.monthlyPI ?? 0,
        totalMonthlyCost: d.totalMonthlyCost ?? 0,
        grossHousehold: d.grossHousehold ?? 0,
        netMonthly: d.netMonthly ?? 0,
        housingPercent: d.housingPercent ?? 0,
      });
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

export default router;
