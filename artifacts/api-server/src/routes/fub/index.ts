import { Router, type IRouter } from "express";
import { requireAuth } from "../../lib/auth";
import { searchContacts, getActiveAgents } from "../../lib/fub";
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

const EXCLUDED_AGENT_NAMES = [
  "Hugh & Adam",
  "Jared C",
  "Deidre Harrison",
  "Jessica Urstadt",
  "Lindsay Labrecque",
];

router.get("/fub/agents", async (_req, res): Promise<void> => {
  try {
    const agents = await getActiveAgents();
    const filtered = agents.filter(a => !EXCLUDED_AGENT_NAMES.includes(a.name));
    res.json({ agents: filtered.map(a => ({ id: a.id, name: a.name })) });
  } catch {
    res.json({ agents: [] });
  }
});

router.get("/fub/search", requireAuth, requireAgentOrAdmin, async (req, res): Promise<void> => {
  const q = String(req.query.q ?? "").trim();
  if (!q) {
    res.json({ contacts: [] });
    return;
  }
  const contacts = await searchContacts(q);
  res.json({
    contacts: contacts.map(c => ({
      id: c.id,
      name: [c.firstName, c.lastName].filter(Boolean).join(" ") || "(No Name)",
      email: c.emails?.[0]?.value ?? "",
      phone: c.phones?.[0]?.value ?? "",
      assignedTo: c.assignedTo ?? "",
      lender: c.assignedLender ?? "",
    })),
  });
});

router.get("/fub/my-clients", requireAuth, requireAgentOrAdmin, async (req, res): Promise<void> => {
  const user = (req as AuthRequest).user;
  const query = user.userType === "admin" ? "" : user.email;
  const contacts = await searchContacts(query);
  res.json({
    contacts: contacts.map(c => ({
      id: c.id,
      name: [c.firstName, c.lastName].filter(Boolean).join(" ") || "(No Name)",
      email: c.emails?.[0]?.value ?? "",
      phone: c.phones?.[0]?.value ?? "",
      assignedTo: c.assignedTo ?? "",
      lender: c.assignedLender ?? "",
    })),
  });
});

export default router;
