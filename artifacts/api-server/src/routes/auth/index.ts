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
import { searchContact, syncNewLead, updateContactTags, hasDisclaimerNote, pushDisclaimerNote } from "../../lib/fub";

const router: IRouter = Router();

router.post("/auth/check-email", async (req, res): Promise<void> => {
  const { email } = req.body as { email?: string };
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email required" });
    return;
  }
  const lower = email.toLowerCase().trim();

  // Check local DB first
  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, lower))
    .limit(1);

  if (existing) {
    res.json({ exists: true, isTeamMember: isTeamEmail(lower) });
    return;
  }

  // Not in local DB — check FUB so Sign In tab works for pre-existing FUB contacts
  const fubContact = await searchContact(lower);
  res.json({ exists: !!fubContact, isTeamMember: isTeamEmail(lower) });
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

  // 1. Check local DB
  let [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, lower))
    .limit(1);

  let isReturning = !!existing;

  // 1b. Returning local-DB lead — ensure FUB tags are present (background, fire-and-forget)
  if (existing && existing.userType === "lead") {
    searchContact(lower)
      .then(fubContact => {
        if (fubContact) {
          return updateContactTags(fubContact.id, ["weekly newsletter", "affordability calculator access"]);
        }
      })
      .catch(err => logger.error({ err, email: lower }, "FUB tag sync for returning local lead failed"));
  }

  // 2. If not in local DB, check FUB
  if (!existing && !teamMember) {
    const fubContact = await searchContact(lower);
    if (fubContact) {
      const isSignInPath = !firstName && !lastName && !phone;

      if (isSignInPath) {
        // Sign In tab: no name/phone submitted — create locally from FUB data so they can log in
        logger.info({ email: lower, fubId: fubContact.id }, "FUB-only lead (sign-in) — creating local user from FUB data");

        const [created] = await db
          .insert(usersTable)
          .values({
            email: lower,
            firstName: fubContact.firstName ?? null,
            lastName: fubContact.lastName  ?? null,
            phone:     fubContact.phones?.[0]?.value ?? null,
            userType: "lead",
          })
          .returning();

        existing = created;
        isReturning = true;

        // Tag them in FUB in the background
        updateContactTags(fubContact.id, ["weekly newsletter", "affordability calculator access"])
          .catch(err => logger.error({ err, email: lower }, "FUB tag update for sign-in lead failed"));
      } else {
        // New User form: name/phone were submitted — let verify-code create the local user
        // with their submitted info and call syncNewLead to handle FUB tags + agent alert.
        // We do NOT create locally here; we just allow the code to be sent.
        logger.info({ email: lower, fubId: fubContact.id }, "FUB-only lead (new-user form) — deferring local creation to verify step");
        isReturning = true; // skip the "name/phone required" guard below
      }
    }
  }

  // 3. If still not found — genuinely new lead, require name + phone
  if (!teamMember && !isReturning) {
    if (!firstName || !lastName || !phone) {
      res.status(400).json({ error: "firstName, lastName, and phone are required for new leads" });
      return;
    }
  }

  // 4. For sign-in path (no name/phone submitted), check if user needs to accept disclaimers
  let needsDisclaimers = false;
  const isSignInPath = !firstName && !lastName && !phone;
  if (isSignInPath && !teamMember && existing) {
    if (!existing.disclaimersAcceptedAt) {
      needsDisclaimers = !(await hasDisclaimerNote(lower));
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

  res.json({ success: true, isTeamMember: teamMember, isReturning, needsDisclaimers });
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

  const { email: _e, firstName, lastName, phone, selectedAgentFubUserId, acceptDisclaimers } = req.body as {
    email: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    selectedAgentFubUserId?: number | null;
    acceptDisclaimers?: boolean;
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
        disclaimersAcceptedAt: new Date(),
      })
      .returning();
    user = created;
    isNewUser = true;
  }

  logger.info({ email: lower, isNewUser, userType, selectedAgentFubUserId: selectedAgentFubUserId ?? null, acceptDisclaimers }, "verify-code: user state");

  // Stamp disclaimers for returning sign-in users who just accepted on the code screen
  if (acceptDisclaimers && user && !user.disclaimersAcceptedAt) {
    await db
      .update(usersTable)
      .set({ disclaimersAcceptedAt: new Date() })
      .where(eq(usersTable.email, lower));
    pushDisclaimerNote(lower).catch(err =>
      logger.error({ err, email: lower }, "pushDisclaimerNote (verify-code) error")
    );
    logger.info({ email: lower }, "verify-code: disclaimers accepted and saved");
  }

  if (isNewUser && userType === "lead") {
    logger.info({ email: lower, selectedAgentFubUserId: selectedAgentFubUserId ?? null }, "verify-code: triggering syncNewLead");
    syncNewLead({ ...user, selectedAgentFubUserId: selectedAgentFubUserId ?? null }).catch((err) =>
      logger.error({ err, email: lower }, "FUB syncNewLead background error")
    );
  } else {
    logger.info({ email: lower, isNewUser, userType }, "verify-code: skipping syncNewLead (returning user or team member)");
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

router.post("/auth/check-disclaimers", async (req, res): Promise<void> => {
  const { email } = req.body as { email?: string };
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email required" });
    return;
  }
  const lower = email.toLowerCase().trim();

  // Check local DB first (fastest path)
  const [existing] = await db
    .select({ disclaimersAcceptedAt: usersTable.disclaimersAcceptedAt })
    .from(usersTable)
    .where(eq(usersTable.email, lower))
    .limit(1);

  if (existing?.disclaimersAcceptedAt) {
    res.json({ hasDisclaimers: true });
    return;
  }

  // Fall back to checking FUB notes
  const hasFubNote = await hasDisclaimerNote(lower);
  res.json({ hasDisclaimers: hasFubNote });
});

router.post("/auth/accept-disclaimers", async (req, res): Promise<void> => {
  const { email } = req.body as { email?: string };
  if (!email || typeof email !== "string") {
    res.status(400).json({ error: "email required" });
    return;
  }
  const lower = email.toLowerCase().trim();

  // Stamp the local user record
  await db
    .update(usersTable)
    .set({ disclaimersAcceptedAt: new Date() })
    .where(eq(usersTable.email, lower));

  // Push note to FUB in the background (best-effort)
  pushDisclaimerNote(lower).catch(err =>
    logger.error({ err, email: lower }, "pushDisclaimerNote background error")
  );

  res.json({ success: true });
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
