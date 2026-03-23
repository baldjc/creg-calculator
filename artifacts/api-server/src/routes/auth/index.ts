import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  verificationCodesTable,
  sessionsTable,
} from "@workspace/db";
import { eq, and, gt, count, gte } from "drizzle-orm";
import { logger } from "../../lib/logger";
import { sendVerificationEmail } from "../../lib/email";
import {
  determineUserType,
  isTeamEmail,
  generateToken,
  generate6DigitCode,
  sessionExpiresAt,
  getSessionUser,
  requireAuth,
} from "../../lib/auth";
import { syncNewLead } from "../../lib/fub";

const router: IRouter = Router();

router.post("/auth/check-email", async (req, res): Promise<void> => {
  const { email } = req.body as { email?: string };
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email required" });
    return;
  }
  const lower = email.toLowerCase().trim();
  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, lower))
    .limit(1);
  res.json({ exists: !!existing, isTeamMember: isTeamEmail(lower) });
});

router.post("/auth/request-code", async (req, res): Promise<void> => {
  const { email, firstName, lastName, phone } = req.body as {
    email?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };

  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email required" });
    return;
  }

  const lower = email.toLowerCase().trim();
  const teamMember = isTeamEmail(lower);

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, lower))
    .limit(1);

  const isReturning = !!existing;

  if (!teamMember && !isReturning) {
    if (!firstName || !lastName || !phone) {
      res.status(400).json({ error: "firstName, lastName, and phone are required for new leads" });
      return;
    }
  }

  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
  const [{ recentCount }] = await db
    .select({ recentCount: count() })
    .from(verificationCodesTable)
    .where(
      and(
        eq(verificationCodesTable.email, lower),
        gte(verificationCodesTable.createdAt, fifteenMinutesAgo)
      )
    );

  if (recentCount >= 3) {
    res.status(429).json({ error: "Too many codes requested. Please wait 15 minutes." });
    return;
  }

  const code = generate6DigitCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.insert(verificationCodesTable).values({ email: lower, code, expiresAt });

  try {
    await sendVerificationEmail(lower, code);
  } catch (err) {
    req.log.error({ err }, "Failed to send verification email");
    res.status(500).json({ error: "Failed to send verification email" });
    return;
  }

  res.json({ success: true, isTeamMember: teamMember, isReturning });
});

router.post("/auth/verify-code", async (req, res): Promise<void> => {
  const { email, code } = req.body as { email?: string; code?: string };

  if (!email || !code) {
    res.status(400).json({ error: "email and code required" });
    return;
  }

  const lower = email.toLowerCase().trim();
  const now = new Date();

  const [record] = await db
    .select()
    .from(verificationCodesTable)
    .where(
      and(
        eq(verificationCodesTable.email, lower),
        eq(verificationCodesTable.used, false),
        gt(verificationCodesTable.expiresAt, now)
      )
    )
    .orderBy(verificationCodesTable.createdAt)
    .limit(1);

  if (!record) {
    res.status(400).json({ error: "No valid code found. Please request a new one." });
    return;
  }

  if (record.attempts >= 3) {
    res.status(400).json({ error: "Too many failed attempts. Please request a new code." });
    return;
  }

  if (record.code !== code.trim()) {
    await db
      .update(verificationCodesTable)
      .set({ attempts: record.attempts + 1 })
      .where(eq(verificationCodesTable.id, record.id));
    res.status(400).json({ error: "Incorrect code. Please try again." });
    return;
  }

  await db
    .update(verificationCodesTable)
    .set({ used: true })
    .where(eq(verificationCodesTable.id, record.id));

  const { email: _e, firstName, lastName, phone } = req.body as {
    email: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };

  const userType = determineUserType(lower);

  const [existingUser] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, lower))
    .limit(1);

  let user = existingUser;

  let isNewUser = false;
  if (!user) {
    const [created] = await db
      .insert(usersTable)
      .values({
        email: lower,
        firstName: firstName ?? null,
        lastName: lastName ?? null,
        phone: phone ?? null,
        userType,
      })
      .returning();
    user = created;
    isNewUser = true;
  }

  if (isNewUser && userType === "lead") {
    syncNewLead(user).catch((err) =>
      logger.error({ err, email: lower }, "FUB syncNewLead background error")
    );
  }

  const token = generateToken();
  const expiresAt = sessionExpiresAt(user.userType);

  await db.insert(sessionsTable).values({ userId: user.id, token, expiresAt });

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      userType: user.userType,
    },
  });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7);
    await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
  }
  res.json({ success: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = auth.slice(7);
  const user = await getSessionUser(token);
  if (!user) {
    res.status(401).json({ error: "Invalid or expired session" });
    return;
  }
  res.json({
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      userType: user.userType,
    },
  });
});

export default router;
