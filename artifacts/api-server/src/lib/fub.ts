import { logger } from "./logger";

const FUB_BASE = "https://api.followupboss.com/v1";

export interface FubUser {
  id: number;
  name: string;
  email: string;
  isActive?: boolean;
}

let agentCache: { agents: FubUser[]; fetchedAt: number } | null = null;
const AGENT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export async function getActiveAgents(): Promise<FubUser[]> {
  if (agentCache && Date.now() - agentCache.fetchedAt < AGENT_CACHE_TTL_MS) {
    return agentCache.agents;
  }
  try {
    const res = await fubFetch("/users?limit=200");
    if (!res.ok) {
      logger.warn({ status: res.status }, "FUB getActiveAgents failed");
      return agentCache?.agents ?? [];
    }
    const data = await res.json() as { users?: (FubUser & { active?: boolean })[] };
    const all = data.users ?? [];
    logger.info({ totalUsers: all.length, sample: all.slice(0, 3).map(u => ({ id: u.id, name: u.name, email: u.email, isActive: u.isActive, active: u.active })) }, "FUB getActiveAgents raw sample");
    const active = all
      .filter(u => u.isActive !== false && (u as any).active !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
    agentCache = { agents: active, fetchedAt: Date.now() };
    logger.info({ activeCount: active.length }, "FUB getActiveAgents cached");
    return active;
  } catch (err) {
    logger.error({ err }, "FUB getActiveAgents error");
    return agentCache?.agents ?? [];
  }
}

export async function getFubUserById(userId: number): Promise<FubUser | null> {
  const agents = await getActiveAgents();
  const cached = agents.find(a => a.id === userId);
  if (cached) return cached;
  try {
    const res = await fubFetch(`/users/${userId}`);
    if (!res.ok) return null;
    return await res.json() as FubUser;
  } catch (err) {
    logger.error({ err, userId }, "FUB getFubUserById error");
    return null;
  }
}

function getAuth(): string {
  const key = process.env.FUB_API_KEY;
  if (!key) throw new Error("FUB_API_KEY is not set");
  return "Basic " + Buffer.from(`${key}:`).toString("base64");
}

async function fubFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const url = `${FUB_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: getAuth(),
      "Content-Type": "application/json",
      "X-System": "CREG Affordability Calculator",
      "X-System-Key": process.env.FUB_API_KEY ?? "",
      ...options.headers,
    },
  });
  return res;
}

export interface FubContact {
  id: number;
  firstName?: string;
  lastName?: string;
  emails?: { value: string }[];
  phones?: { value: string }[];
  tags?: string[];
  assignedTo?: string;
  assignedUserId?: number;
  assignedLender?: string;
}

export async function searchContact(email: string): Promise<FubContact | null> {
  try {
    const res = await fubFetch(`/people?email=${encodeURIComponent(email)}`);
    if (!res.ok) {
      logger.warn({ status: res.status, email }, "FUB searchContact failed");
      return null;
    }
    const data = await res.json() as { people?: FubContact[] };
    return data.people?.[0] ?? null;
  } catch (err) {
    logger.error({ err, email }, "FUB searchContact error");
    return null;
  }
}

const DEFAULT_ASSIGNED_AGENT_EMAIL = "jaredc@chamberlaingroup.ca";

async function getDefaultAgentId(): Promise<number | null> {
  const agents = await getActiveAgents();
  const jared = agents.find(a => a.email === DEFAULT_ASSIGNED_AGENT_EMAIL);
  if (jared) return jared.id;
  logger.warn({ email: DEFAULT_ASSIGNED_AGENT_EMAIL }, "FUB getDefaultAgentId: default agent not found in user list");
  return null;
}

export async function createContact(contact: {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  assignedToId?: number | null;
}): Promise<FubContact | null> {
  try {
    const defaultId = await getDefaultAgentId();
    const assignedUserId = contact.assignedToId ?? defaultId;

    const body: Record<string, unknown> = {
      firstName: contact.firstName ?? "",
      lastName: contact.lastName ?? "",
      emails: [{ value: contact.email }],
      phones: contact.phone ? [{ value: contact.phone }] : [],
      source: "Affordability Calculator",
      tags: ["weekly newsletter", "affordability calculator access"],
    };
    if (assignedUserId != null) body.assignedUserId = assignedUserId;

    logger.info({ payload: body }, "FUB createContact: sending request");
    const res = await fubFetch("/people", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      logger.warn({ status: res.status, responseBody: text }, "FUB createContact failed");
      return null;
    }

    const created = await res.json() as FubContact;
    logger.info({ fubId: created.id, assignedUserId }, "FUB createContact: success");
    return created;
  } catch (err) {
    logger.error({ err }, "FUB createContact error");
    return null;
  }
}

export async function updateContactTags(personId: number, tagsToAdd: string[]): Promise<void> {
  try {
    const res = await fubFetch(`/people/${personId}`);
    if (!res.ok) return;
    const person = await res.json() as FubContact;
    const existing = person.tags ?? [];
    const merged = [...existing];
    for (const tag of tagsToAdd) {
      if (!merged.includes(tag)) merged.push(tag);
    }
    if (merged.length === existing.length) return;
    await fubFetch(`/people/${personId}`, {
      method: "PUT",
      body: JSON.stringify({ tags: merged }),
    });
  } catch (err) {
    logger.error({ err, personId }, "FUB updateContactTags error");
  }
}

const DISCLAIMER_PHRASE = "self-declared they are not a licensed real estate agent";

export async function hasDisclaimerNote(email: string): Promise<boolean> {
  try {
    const contact = await searchContact(email);
    if (!contact) return false;
    const res = await fubFetch(`/notes?personId=${contact.id}&limit=50`);
    if (!res.ok) return false;
    const data = await res.json() as { notes?: { body?: string }[] };
    return (data.notes ?? []).some(n => n.body?.includes(DISCLAIMER_PHRASE));
  } catch (err) {
    logger.error({ err, email }, "FUB hasDisclaimerNote error");
    return false;
  }
}

export async function pushDisclaimerNote(email: string): Promise<void> {
  try {
    const contact = await searchContact(email);
    if (!contact) return;
    const name = [contact.firstName, contact.lastName].filter(Boolean).join(" ") || email;
    await pushNote(
      contact.id,
      `${name} has self-declared they are not a licensed real estate agent or currently working with another brokerage, and consented to receiving communications from Chamberlain Real Estate Group.`
    );
  } catch (err) {
    logger.error({ err, email }, "FUB pushDisclaimerNote error");
  }
}

export async function pushNote(personId: number, noteBody: string): Promise<void> {
  try {
    await fubFetch("/notes", {
      method: "POST",
      body: JSON.stringify({ personId, body: noteBody }),
    });
  } catch (err) {
    logger.error({ err, personId }, "FUB pushNote error");
  }
}

export async function sendEmail(personId: number, subject: string, body: string): Promise<void> {
  try {
    await fubFetch("/emails", {
      method: "POST",
      body: JSON.stringify({ personId, subject, body }),
    });
  } catch (err) {
    logger.error({ err, personId }, "FUB sendEmail error");
  }
}

export async function getAssignedAgent(personId: number): Promise<{ name?: string; email?: string } | null> {
  try {
    const res = await fubFetch(`/people/${personId}`);
    if (!res.ok) return null;
    const person = await res.json() as FubContact;
    if (!person.assignedTo) return null;
    return { email: person.assignedTo };
  } catch (err) {
    logger.error({ err, personId }, "FUB getAssignedAgent error");
    return null;
  }
}

function clientFilter(people: FubContact[], query: string): FubContact[] {
  const q = query.toLowerCase().trim();
  return people.filter(p => {
    const firstName = (p.firstName ?? "").toLowerCase();
    const lastName  = (p.lastName  ?? "").toLowerCase();
    const email     = (p.emails?.[0]?.value ?? "").toLowerCase();
    const phone     = (p.phones?.[0]?.value ?? "").replace(/\D/g, "");
    const phoneQ    = q.replace(/\D/g, "");
    return (
      firstName.includes(q) ||
      lastName.includes(q)  ||
      `${firstName} ${lastName}`.includes(q) ||
      email.includes(q)     ||
      (phoneQ.length >= 4 && phone.includes(phoneQ))
    );
  });
}

export async function searchContacts(query: string): Promise<FubContact[]> {
  if (!query.trim()) return [];
  try {
    const url1 = `/people?search=${encodeURIComponent(query)}&limit=50`;
    logger.info({ url: `${FUB_BASE}${url1}`, query }, "FUB searchContacts request");

    const res = await fubFetch(url1);
    if (!res.ok) {
      logger.warn({ status: res.status, query }, "FUB searchContacts (search) failed");
    } else {
      const data = await res.json() as { people?: FubContact[] };
      const people = data.people ?? [];
      logger.info({ query, total: people.length, names: people.map(p => `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim()) }, "FUB raw results");

      const filtered = clientFilter(people, query);
      logger.info({ query, filtered: filtered.length }, "FUB after client-side filter");
      if (filtered.length > 0) return filtered;
    }

    // fallback: try ?name= param
    const url2 = `/people?name=${encodeURIComponent(query)}&limit=50`;
    logger.info({ url: `${FUB_BASE}${url2}`, query }, "FUB searchContacts fallback request");
    const res2 = await fubFetch(url2);
    if (!res2.ok) return [];
    const data2 = await res2.json() as { people?: FubContact[] };
    const people2 = data2.people ?? [];
    logger.info({ query, total: people2.length }, "FUB fallback raw results");
    return clientFilter(people2, query);
  } catch (err) {
    logger.error({ err, query }, "FUB searchContacts error");
    return [];
  }
}

export async function syncNewLead(user: {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  selectedAgentFubUserId?: number | null;
}): Promise<void> {
  logger.info({ email: user.email, selectedAgentFubUserId: user.selectedAgentFubUserId }, "syncNewLead: started");
  try {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
    const existing = await searchContact(user.email);
    logger.info({ email: user.email, existingFubId: existing?.id ?? null }, "syncNewLead: FUB contact lookup result");

    if (existing) {
      // ── Existing FUB contact ──────────────────────────────────────────────
      logger.info({ email: user.email, fubId: existing.id }, "syncNewLead: existing FUB contact — updating tags and noting access");
      await updateContactTags(existing.id, ["weekly newsletter", "affordability calculator access"]);

      // Resolve assigned agent name for @mention
      const assignedEmail = existing.assignedTo ?? null;
      let agentContact: FubContact | null = null;
      let agentName = "";
      if (assignedEmail) {
        agentContact = await searchContact(assignedEmail);
        if (agentContact) {
          agentName = [agentContact.firstName, agentContact.lastName].filter(Boolean).join(" ");
        }
      }

      // Alert email to agent
      if (agentContact) {
        await sendEmail(
          agentContact.id,
          `Affordability Calculator Access — ${fullName}`,
          `${fullName} is now using the affordability calculator. Any mortgage calculations they save will be saved for reference as notes in Follow Up Boss.`
        );
      }

      // Note: existing FUB lead — no self-declaration line
      const mention = agentName ? ` @${agentName}` : "";
      await pushNote(
        existing.id,
        `${fullName} has accessed the Affordability Calculator.${mention}`
      );
      logger.info({ email: user.email }, "syncNewLead: existing contact — done");

    } else {
      // ── Brand-new FUB contact ─────────────────────────────────────────────
      logger.info({ email: user.email }, "syncNewLead: no existing FUB contact — creating new contact");

      // Resolve agent name and email from FUB users API (not contact search — agents are team members, not contacts)
      let selectedAgentName = "";
      let alertAgentEmail = DEFAULT_ASSIGNED_AGENT_EMAIL;

      if (user.selectedAgentFubUserId) {
        const selectedFubUser = await getFubUserById(user.selectedAgentFubUserId);
        logger.info({ selectedFubUser: selectedFubUser ? { id: selectedFubUser.id, name: selectedFubUser.name, email: selectedFubUser.email } : null }, "syncNewLead: getFubUserById result");
        if (selectedFubUser) {
          selectedAgentName = selectedFubUser.name;
          if (selectedFubUser.email) alertAgentEmail = selectedFubUser.email;
        }
      }

      logger.info({ assignedToId: user.selectedAgentFubUserId ?? null, alertAgentEmail }, "syncNewLead: calling createContact");
      const created = await createContact({
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        assignedToId: user.selectedAgentFubUserId ?? null,
      });
      logger.info({ createdFubId: created?.id ?? null }, "syncNewLead: createContact result");

      if (!created) {
        logger.error({ email: user.email }, "syncNewLead: createContact returned null — FUB contact NOT created");
        return;
      }

      // Alert email to the assigned agent via SendGrid directly
      const { sendAgentAlertEmail } = await import("./email.js");
      await sendAgentAlertEmail({
        agentEmail: alertAgentEmail,
        agentName: selectedAgentName,
        leadName: fullName,
        leadEmail: user.email,
      });

      // Note: self-declaration + selected agent name (no @mention to avoid matching wrong contacts)
      const agentNote = selectedAgentName ? ` Lead selected ${selectedAgentName} as their preferred agent.` : "";
      await pushNote(
        created.id,
        `${fullName} has accessed the Affordability Calculator. They self-declared they are not a licensed real estate agent or currently working with another brokerage.${agentNote}`
      );
      logger.info({ email: user.email, fubId: created.id }, "syncNewLead: new contact — done");
    }
  } catch (err) {
    logger.error({ err, email: user.email }, "FUB syncNewLead error");
  }
}

export interface FullCalcData {
  purchasePrice: number;
  downPayment: number;
  downPaymentPercent: number;
  cmhcAmount: number;
  interestRate: number;
  amortization: number;
  monthlyPI: number;
  totalMonthlyCost: number;
  millRate?: number;
  condoFees?: number;
  insurance?: number;
  firstTimeBuyer?: boolean;
  stressRate?: number;
  gds: number;
  tds: number;
  housingPercent: number;
  grossHousehold: number;
  income1?: number;
  hasIncome2?: boolean;
  income2?: number;
  rentalIncome?: number;
  netMonthly: number;
  effectiveTaxRate?: number;
  needsItems?: { label: string; amount: number }[];
  wantsItems?: { label: string; amount: number }[];
  savingsItems?: { label: string; amount: number }[];
  budget?: {
    needsTotal: number; needsPct: number;
    wantsTotal: number; wantsPct: number;
    savingsTotal: number; savingsPct: number;
    totalLivingCosts: number; remainingIncome: number;
  };
  amortizationTable?: { year: number; balance: number; equity: number; interestPaid: number }[];
  homeSale?: {
    salePrice: number;
    mortgageBalance: number;
    commissionTotal: number;
    totalSellingCosts: number;
    netProceeds: number;
  };
  closingCosts?: {
    lawyerFees: number;
    homeInspection: number;
    propertyTaxAdjustment: number;
    movingCosts: number;
    otherCosts: number;
    totalClosingCosts: number;
  };
  bridgeFinancing?: {
    enabled: boolean;
    purchaseClosingDate: string;
    saleClosingDate: string;
    bridgeAmount: number;
    termDays: number;
    interestRate: number;
    interestCost: number;
    overlapCarryingCost: number;
    adminFee: number;
    totalBridgeCost: number;
  };
  totalCashToClose?: number;
  walkAwayNumber?: {
    salePrice: number;
    totalObligations: number;
    walkAwayNumber: number;
  };
}

export function formatCalculationNote(data: FullCalcData): string {
  const date = new Date().toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
  const C = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  const P = (n: number) => n.toFixed(2) + "%";

  const propertyTaxAnnual = data.purchasePrice > 0 && data.millRate ? data.purchasePrice * data.millRate / 1000 : 0;
  const propertyTaxMonthly = propertyTaxAnnual / 12;

  const lines: string[] = [];

  lines.push(`🏠 Affordability Calculator Scenario — ${date}`);
  lines.push("");

  // MORTGAGE
  lines.push("MORTGAGE");
  lines.push(`Purchase: ${C(data.purchasePrice)} | Down: ${C(data.downPayment)} (${P(data.downPaymentPercent)})`);
  lines.push(`CMHC Insurance: ${data.cmhcAmount > 0 ? C(data.cmhcAmount) : "None (≥ 20% down)"}`);
  lines.push(`Interest Rate: ${P(data.interestRate)} | Amortization: ${data.amortization} years`);
  lines.push(`Monthly P+I: ${C(data.monthlyPI)} | Total Monthly Cost: ${C(data.totalMonthlyCost)}`);
  if (propertyTaxAnnual > 0) {
    lines.push(`Property Tax: ${C(propertyTaxAnnual)}/yr (${C(propertyTaxMonthly)}/mo)${data.condoFees ? ` | Condo Fees: ${C(data.condoFees)}/mo` : ""}`);
  }
  if (data.insurance && data.insurance > 0) {
    lines.push(`Homeowner's Insurance: ${C(data.insurance)}/yr`);
  }
  lines.push(`First-time Buyer / New Construction: ${data.firstTimeBuyer ? "Yes" : "No"}`);
  lines.push("");

  // QUALIFICATION
  const stressRate = data.stressRate ?? 0;
  lines.push(`QUALIFICATION (Stress Test Rate: ${P(stressRate)})`);
  lines.push(`GDS: ${P(data.gds)} of 39% max | TDS: ${P(data.tds)} of 44% max`);
  lines.push(`Housing costs: ${P(data.housingPercent)} of net income`);
  lines.push("");

  // INCOME
  lines.push("INCOME");
  lines.push(`Gross Annual: ${C(data.grossHousehold)} | Net Monthly: ${C(data.netMonthly)}`);
  if (data.hasIncome2 && data.income2 && data.income2 > 0) {
    lines.push(`Income 2: ${C(data.income2)} gross`);
  }
  if (data.rentalIncome && data.rentalIncome > 0) {
    lines.push(`Rental Income: ${C(data.rentalIncome)}/yr (50% used for qualification)`);
  }
  if (data.effectiveTaxRate && data.effectiveTaxRate > 0) {
    lines.push(`Effective Tax Rate: ${P(data.effectiveTaxRate)}`);
  }
  lines.push("");

  // MONTHLY EXPENSES
  if (data.budget) {
    const b = data.budget;
    lines.push("MONTHLY EXPENSES");

    lines.push("— Needs —");
    if (data.needsItems && data.needsItems.length > 0) {
      const chunks: string[] = [];
      for (const item of data.needsItems) chunks.push(`${item.label}: ${C(item.amount)}`);
      lines.push(chunks.join(" | "));
    }
    lines.push(`Total Needs: ${C(b.needsTotal)} (${P(b.needsPct)} of net)`);
    lines.push("");

    lines.push("— Wants —");
    if (data.wantsItems && data.wantsItems.length > 0) {
      const chunks: string[] = [];
      for (const item of data.wantsItems) chunks.push(`${item.label}: ${C(item.amount)}`);
      lines.push(chunks.join(" | "));
    }
    lines.push(`Total Wants: ${C(b.wantsTotal)} (${P(b.wantsPct)} of net)`);
    lines.push("");

    lines.push("— Savings —");
    if (data.savingsItems && data.savingsItems.length > 0) {
      const chunks: string[] = [];
      for (const item of data.savingsItems) chunks.push(`${item.label}: ${C(item.amount)}`);
      lines.push(chunks.join(" | "));
    }
    lines.push(`Total Savings: ${C(b.savingsTotal)} (${P(b.savingsPct)} of net)`);
    lines.push("");

    lines.push(`TOTAL LIVING COSTS: ${C(b.totalLivingCosts)} | Remaining: ${C(b.remainingIncome)}/mo`);
    lines.push("");
  }

  // 5-YEAR EQUITY PREVIEW
  if (data.amortizationTable && data.amortizationTable.length > 0) {
    lines.push("5-YEAR EQUITY PREVIEW");
    for (const row of data.amortizationTable.slice(0, 5)) {
      lines.push(`Year ${row.year}: Balance ${C(row.balance)} | Equity ${C(row.equity)} | Interest Paid ${C(row.interestPaid)}`);
    }
    lines.push("");
  }

  // HOME SALE EQUITY
  if (data.homeSale && data.homeSale.salePrice > 0) {
    const hs = data.homeSale;
    lines.push("HOME SALE EQUITY");
    lines.push(`Sale Price: ${C(hs.salePrice)} | Mortgage Balance: ${C(hs.mortgageBalance)}`);
    lines.push(`Gross Equity: ${C(hs.salePrice - hs.mortgageBalance)} | Selling Costs: ${C(hs.totalSellingCosts)}`);
    lines.push(`Net Proceeds: ${C(hs.netProceeds)}`);
    lines.push("");
  }

  // CLOSING COSTS
  if (data.closingCosts) {
    const cc = data.closingCosts;
    lines.push("BUYER CLOSING COSTS");
    lines.push(`Lawyer/Notary: ${C(cc.lawyerFees)} | Home Inspection: ${C(cc.homeInspection)}`);
    if (cc.propertyTaxAdjustment > 0) lines.push(`Property Tax Adj: ${C(cc.propertyTaxAdjustment)}`);
    if (cc.movingCosts > 0) lines.push(`Moving Costs: ${C(cc.movingCosts)}`);
    if (cc.otherCosts > 0) lines.push(`Other: ${C(cc.otherCosts)}`);
    lines.push(`Total Closing Costs: ${C(cc.totalClosingCosts)}`);
    lines.push("");
  }

  // BRIDGE FINANCING
  if (data.bridgeFinancing && data.bridgeFinancing.enabled) {
    const bf = data.bridgeFinancing;
    lines.push("BRIDGE FINANCING");
    lines.push(`Purchase Closing: ${bf.purchaseClosingDate} | Sale Closing: ${bf.saleClosingDate}`);
    lines.push(`Bridge Amount: ${C(bf.bridgeAmount)} | Term: ${bf.termDays} days | Rate: ${P(bf.interestRate)}`);
    lines.push(`Interest Cost: ${C(bf.interestCost)} | Overlap Carrying: ${C(bf.overlapCarryingCost)} | Admin Fee: ${C(bf.adminFee)}`);
    lines.push(`Total Bridge Cost: ${C(bf.totalBridgeCost)}`);
    lines.push("");
  }

  // TOTAL CASH TO CLOSE
  if (data.totalCashToClose !== undefined && data.totalCashToClose > 0) {
    lines.push(`TOTAL CASH TO CLOSE: ${C(data.totalCashToClose)}`);
    lines.push("");
  }

  // WALK AWAY NUMBER
  if (data.walkAwayNumber) {
    const w = data.walkAwayNumber;
    const sign = w.walkAwayNumber >= 0 ? "+" : "";
    lines.push("WALK AWAY NUMBER");
    lines.push(`Sale Price: ${C(w.salePrice)} | Total Obligations: ${C(w.totalObligations)}`);
    lines.push(`Walk Away: ${sign}${C(w.walkAwayNumber)}`);
  }

  return lines.join("\n");
}
