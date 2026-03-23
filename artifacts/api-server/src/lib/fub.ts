import { logger } from "./logger";

const FUB_BASE = "https://api.followupboss.com/v1";
const ASSIGNED_TO = "jaredc@chamberlaingroup.ca";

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

export async function createContact(contact: {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
}): Promise<FubContact | null> {
  try {
    const body = {
      firstName: contact.firstName ?? "",
      lastName: contact.lastName ?? "",
      emails: [{ value: contact.email }],
      phones: contact.phone ? [{ value: contact.phone }] : [],
      source: "Affordability Calculator",
      tags: ["weekly newsletter", "affordability calculator access"],
      assignedTo: ASSIGNED_TO,
    };
    const res = await fubFetch("/people", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      logger.warn({ status: res.status, body: text }, "FUB createContact failed");
      return null;
    }
    return await res.json() as FubContact;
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

export async function searchContacts(query: string): Promise<FubContact[]> {
  try {
    const res = await fubFetch(`/people?search=${encodeURIComponent(query)}`);
    if (!res.ok) return [];
    const data = await res.json() as { people?: FubContact[] };
    return data.people ?? [];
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
}): Promise<void> {
  try {
    const existing = await searchContact(user.email);
    if (existing) {
      await updateContactTags(existing.id, ["weekly newsletter", "affordability calculator access"]);
      const agent = await getAssignedAgent(existing.id);
      if (agent?.email) {
        const agentContact = await searchContact(agent.email);
        if (agentContact) {
          const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
          await sendEmail(
            agentContact.id,
            `Affordability Calculator Access — ${fullName}`,
            `${fullName} is now using the affordability calculator. Any mortgage calculations they save will be saved for reference as notes in Follow Up Boss.`
          );
        }
      }
    } else {
      await createContact({
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
      });
    }
  } catch (err) {
    logger.error({ err, email: user.email }, "FUB syncNewLead error");
  }
}

export function formatCalculationNote(data: {
  purchasePrice: number;
  downPayment: number;
  downPaymentPercent: number;
  monthlyPI: number;
  totalMonthlyCost: number;
  grossHousehold: number;
  netMonthly: number;
  housingPercent: number;
}): string {
  const date = new Date().toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  const fmt = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  return [
    `🏠 Affordability Calculator Scenario — ${date}`,
    `Purchase: ${fmt(data.purchasePrice)} | Down: ${fmt(data.downPayment)} (${data.downPaymentPercent.toFixed(1)}%)`,
    `Monthly Mortgage (P+I): ${fmt(data.monthlyPI)} | Total Monthly: ${fmt(data.totalMonthlyCost)}`,
    `Income: ${fmt(data.grossHousehold)} gross | ${fmt(data.netMonthly)} net monthly`,
    `Housing costs: ${data.housingPercent.toFixed(1)}% of net income`,
  ].join("\n");
}
