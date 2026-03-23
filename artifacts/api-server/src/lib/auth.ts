import crypto from "crypto";
import { db } from "@workspace/db";
import { sessionsTable, usersTable } from "@workspace/db";
import { eq, and, gt, or, isNull } from "drizzle-orm";
import type { Request, Response, NextFunction } from "express";
import type { User } from "@workspace/db";

const ADMIN_EMAILS = ["jared@chamberlaingroup.ca", "jessica@chamberlaingroup.ca"];

export function determineUserType(email: string): "lead" | "agent" | "admin" {
  const lower = email.toLowerCase();
  if (lower.endsWith("@chamberlaingroup.ca")) {
    return ADMIN_EMAILS.includes(lower) ? "admin" : "agent";
  }
  return "lead";
}

export function isTeamEmail(email: string): boolean {
  return email.toLowerCase().endsWith("@chamberlaingroup.ca");
}

export function generateToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

export function generate6DigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function sessionExpiresAt(userType: "lead" | "agent" | "admin"): Date | null {
  if (userType === "lead") {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d;
  }
  return null;
}

export async function getSessionUser(token: string): Promise<User | null> {
  const now = new Date();
  const [row] = await db
    .select({ user: usersTable })
    .from(sessionsTable)
    .innerJoin(usersTable, eq(sessionsTable.userId, usersTable.id))
    .where(
      and(
        eq(sessionsTable.token, token),
        or(isNull(sessionsTable.expiresAt), gt(sessionsTable.expiresAt, now))
      )
    )
    .limit(1);

  return row?.user ?? null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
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
  (req as Request & { user: User }).user = user;
  next();
}
