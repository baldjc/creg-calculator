import sgMail from "@sendgrid/mail";
import { logger } from "./logger";
import type { FullCalcData } from "./fub";

if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

const FROM_EMAIL = "noreply@chamberlaingroup.ca";
const FROM_NAME = "Chamberlain Real Estate Group";
const ACCENT = "#05c3f9";
const DARK = "#222222";

export async function sendVerificationEmail(to: string, code: string): Promise<void> {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SENDGRID_API_KEY is not configured — email features are disabled");
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Verification Code</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Poppins',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:${DARK};padding:28px 40px;">
              <span style="font-family:'Playfair Display',Georgia,serif;font-size:22px;color:#ffffff;font-weight:700;letter-spacing:1px;">CREG</span>
              <span style="font-size:13px;color:#8e8e8e;margin-left:12px;">Chamberlain Real Estate Group</span>
            </td>
          </tr>
          <tr>
            <td style="padding:40px;">
              <h2 style="font-family:'Playfair Display',Georgia,serif;font-size:24px;color:#222;margin:0 0 16px;">Your Verification Code</h2>
              <p style="font-size:15px;color:#555;margin:0 0 32px;line-height:1.6;">
                Use the code below to access the CREG Affordability Calculator. It expires in <strong>10 minutes</strong>.
              </p>
              <div style="background:#f8f9fa;border:2px dashed ${ACCENT};border-radius:8px;padding:28px;text-align:center;margin-bottom:32px;">
                <span style="font-size:42px;font-weight:700;letter-spacing:12px;color:#222;font-family:monospace;">${code}</span>
              </div>
              <p style="font-size:13px;color:#8e8e8e;margin:0;line-height:1.6;">
                If you didn't request this code, you can safely ignore this email. Never share your verification code with anyone.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f8f9fa;padding:20px 40px;border-top:1px solid #eee;">
              <p style="font-size:12px;color:#aaa;margin:0;text-align:center;">
                &copy; ${new Date().getFullYear()} Chamberlain Real Estate Group &bull; Real Broker &bull; Calgary, AB
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sgMail.send({
    to,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: "Your CREG Verification Code",
    html,
    text: `Your CREG verification code is: ${code}\n\nThis code expires in 10 minutes.\n\nIf you didn't request this, ignore this email.`,
  });

  logger.info({ to }, "Verification email sent");
}

function C(n: number): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);
}

function P(n: number): string {
  return n.toFixed(2) + "%";
}

function row(label: string, value: string, shaded = false): string {
  const bg = shaded ? "background:#f8f9fa;" : "";
  return `<tr style="${bg}">
    <td style="color:#555;font-size:14px;padding:7px ${shaded ? "8px" : "0"};">${label}</td>
    <td style="text-align:right;font-weight:600;color:#222;font-size:14px;padding:7px ${shaded ? "8px" : "0"};">${value}</td>
  </tr>`;
}

function sectionHeader(title: string): string {
  return `<h2 style="font-size:15px;font-weight:700;color:#222;margin:0 0 14px;border-bottom:2px solid ${ACCENT};padding-bottom:8px;">${title}</h2>`;
}

function expenseRows(items: { label: string; amount: number }[] | undefined): string {
  if (!items || items.length === 0) return "";
  return items.map((it, i) => row(it.label, C(it.amount), i % 2 === 1)).join("");
}

export interface ScenarioEmailParams {
  to: string;
  agentName: string;
  agentEmail: string;
  data: FullCalcData;
}

export async function sendScenarioEmail(params: ScenarioEmailParams): Promise<void> {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SENDGRID_API_KEY is not configured — email features are disabled");
  }

  const { to, agentName, agentEmail, data: d } = params;

  const propertyTaxAnnual = d.purchasePrice > 0 && d.millRate ? d.purchasePrice * d.millRate / 1000 : 0;
  const propertyTaxMonthly = propertyTaxAnnual / 12;

  const gdsColor = d.gds > 39 ? "#dc3545" : "#3c8227";
  const tdsColor = d.tds > 44 ? "#dc3545" : "#3c8227";
  const housingColor = d.housingPercent > 45 ? "#dc3545" : "#3c8227";

  const b = d.budget;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Mortgage Scenario</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Poppins',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="620" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:${DARK};padding:28px 40px;">
              <span style="font-family:'Playfair Display',Georgia,serif;font-size:24px;color:#ffffff;font-weight:700;letter-spacing:1px;">CREG</span>
              <span style="font-size:13px;color:#8e8e8e;margin-left:12px;">Chamberlain Real Estate Group</span>
            </td>
          </tr>

          <!-- Title -->
          <tr>
            <td style="padding:36px 40px 24px;">
              <h1 style="font-family:'Playfair Display',Georgia,serif;font-size:26px;color:#222;margin:0 0 6px;">Your Affordability Scenario</h1>
              <p style="font-size:13px;color:#8e8e8e;margin:0;">Prepared by ${agentName} &bull; Chamberlain Real Estate Group</p>
            </td>
          </tr>

          <!-- Key Numbers -->
          <tr>
            <td style="padding:0 40px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="33%" style="padding-right:6px;">
                    <div style="background:${DARK};border-radius:8px;padding:18px;text-align:center;">
                      <p style="font-size:11px;color:rgba(255,255,255,0.6);margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Total Monthly</p>
                      <p style="font-size:24px;font-weight:700;color:#fff;margin:0;">${C(d.totalMonthlyCost)}</p>
                    </div>
                  </td>
                  <td width="33%" style="padding:0 3px;">
                    <div style="background:#f8f9fa;border:1px solid #eee;border-radius:8px;padding:18px;text-align:center;">
                      <p style="font-size:11px;color:#8e8e8e;margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">% of Net Income</p>
                      <p style="font-size:24px;font-weight:700;color:${housingColor};margin:0;">${P(d.housingPercent)}</p>
                    </div>
                  </td>
                  <td width="33%" style="padding-left:6px;">
                    <div style="background:#f8f9fa;border:1px solid #eee;border-radius:8px;padding:18px;text-align:center;">
                      <p style="font-size:11px;color:#8e8e8e;margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Net Monthly</p>
                      <p style="font-size:24px;font-weight:700;color:#222;margin:0;">${C(d.netMonthly)}</p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MORTGAGE -->
          <tr>
            <td style="padding:0 40px 28px;">
              ${sectionHeader("Mortgage")}
              <table width="100%" cellpadding="0" cellspacing="0">
                ${row("Purchase Price", C(d.purchasePrice))}
                ${row("Down Payment", `${C(d.downPayment)} (${P(d.downPaymentPercent)})`, true)}
                ${row("CMHC Insurance", d.cmhcAmount > 0 ? C(d.cmhcAmount) : "None (≥ 20% down)")}
                ${row("Interest Rate", P(d.interestRate), true)}
                ${row("Amortization", `${d.amortization} years`)}
                ${row("Monthly P+I", C(d.monthlyPI), true)}
                ${propertyTaxAnnual > 0 ? row("Property Tax", `${C(propertyTaxAnnual)}/yr (${C(propertyTaxMonthly)}/mo)`) : ""}
                ${d.condoFees ? row("Condo Fees", `${C(d.condoFees)}/mo`, true) : ""}
                ${d.insurance ? row("Homeowner's Insurance", `${C(d.insurance)}/yr`) : ""}
                ${row("First-time Buyer / New Construction", d.firstTimeBuyer ? "Yes" : "No", true)}
              </table>
            </td>
          </tr>

          <!-- QUALIFICATION -->
          <tr>
            <td style="padding:0 40px 28px;">
              ${sectionHeader(`Qualification (Stress Test Rate: ${P(d.stressRate ?? 0)})`)}
              <table width="100%" cellpadding="0" cellspacing="0">
                ${row("GDS Ratio (Max 39%)", `<span style="color:${gdsColor}">${P(d.gds)}</span>`)}
                ${row("TDS Ratio (Max 44%)", `<span style="color:${tdsColor}">${P(d.tds)}</span>`, true)}
                ${row("Housing Costs vs Net Income", `<span style="color:${housingColor}">${P(d.housingPercent)}</span>`)}
              </table>
            </td>
          </tr>

          <!-- INCOME -->
          <tr>
            <td style="padding:0 40px 28px;">
              ${sectionHeader("Income")}
              <table width="100%" cellpadding="0" cellspacing="0">
                ${row("Gross Annual Income", `${C(d.grossHousehold)}/yr`)}
                ${d.hasIncome2 && d.income2 ? row("Income 2 (gross)", `${C(d.income2)}/yr`, true) : ""}
                ${d.rentalIncome && d.rentalIncome > 0 ? row("Rental Income (50% for qualification)", `${C(d.rentalIncome)}/yr`) : ""}
                ${row("Net Monthly Take-Home", `${C(d.netMonthly)}/mo`, !!(d.rentalIncome && d.rentalIncome > 0))}
                ${d.effectiveTaxRate ? row("Effective Tax Rate", P(d.effectiveTaxRate), true) : ""}
              </table>
            </td>
          </tr>

          ${b ? `
          <!-- MONTHLY EXPENSES -->
          <tr>
            <td style="padding:0 40px 28px;">
              ${sectionHeader("Monthly Expenses")}

              <p style="font-size:12px;font-weight:700;color:#555;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Needs</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                ${expenseRows(d.needsItems)}
                ${row("Total Needs", `${C(b.needsTotal)} (${P(b.needsPct)} of net)`, true)}
              </table>

              <p style="font-size:12px;font-weight:700;color:#555;margin:16px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Wants</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                ${expenseRows(d.wantsItems)}
                ${row("Total Wants", `${C(b.wantsTotal)} (${P(b.wantsPct)} of net)`, true)}
              </table>

              <p style="font-size:12px;font-weight:700;color:#555;margin:16px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Savings</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                ${expenseRows(d.savingsItems)}
                ${row("Total Savings", `${C(b.savingsTotal)} (${P(b.savingsPct)} of net)`, true)}
              </table>

              <div style="margin-top:16px;background:${DARK};border-radius:8px;padding:14px 16px;display:flex;justify-content:space-between;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:14px;color:#fff;font-weight:600;">Total Living Costs</td>
                    <td style="text-align:right;font-size:14px;color:#fff;font-weight:700;">${C(b.totalLivingCosts)}</td>
                  </tr>
                  <tr>
                    <td style="font-size:13px;color:#8e8e8e;padding-top:4px;">Remaining after all costs</td>
                    <td style="text-align:right;font-size:13px;color:${ACCENT};font-weight:600;padding-top:4px;">${C(b.remainingIncome)}/mo</td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>` : ""}

          ${d.amortizationTable && d.amortizationTable.length > 0 ? `
          <!-- 5-YEAR EQUITY PREVIEW -->
          <tr>
            <td style="padding:0 40px 28px;">
              ${sectionHeader("5-Year Equity Preview")}
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr style="background:#f8f9fa;">
                  <td style="font-size:12px;font-weight:700;color:#8e8e8e;padding:8px;text-transform:uppercase;letter-spacing:0.5px;">Year</td>
                  <td style="font-size:12px;font-weight:700;color:#8e8e8e;padding:8px;text-align:right;text-transform:uppercase;letter-spacing:0.5px;">Balance</td>
                  <td style="font-size:12px;font-weight:700;color:#8e8e8e;padding:8px;text-align:right;text-transform:uppercase;letter-spacing:0.5px;">Equity</td>
                  <td style="font-size:12px;font-weight:700;color:#8e8e8e;padding:8px;text-align:right;text-transform:uppercase;letter-spacing:0.5px;">Interest Paid</td>
                </tr>
                ${d.amortizationTable.slice(0, 5).map((r, i) => `
                <tr style="${i % 2 === 0 ? "" : "background:#f8f9fa;"}">
                  <td style="font-size:14px;color:#222;padding:8px;font-weight:600;">Year ${r.year}</td>
                  <td style="font-size:14px;color:#222;padding:8px;text-align:right;">${C(r.balance)}</td>
                  <td style="font-size:14px;color:#3c8227;padding:8px;text-align:right;font-weight:600;">${C(r.equity)}</td>
                  <td style="font-size:14px;color:#555;padding:8px;text-align:right;">${C(r.interestPaid)}</td>
                </tr>`).join("")}
              </table>
            </td>
          </tr>` : ""}

          <!-- Disclaimer -->
          <tr>
            <td style="padding:0 40px 28px;">
              <div style="background:#fff8e1;border-left:4px solid #f59e0b;border-radius:4px;padding:14px;">
                <p style="font-size:12px;color:#555;margin:0;line-height:1.6;">
                  <strong>Disclaimer:</strong> This is an estimate based on the information provided. Actual mortgage qualification depends on lender criteria, credit score, and other factors. Always consult a licensed mortgage professional before making purchase decisions.
                </p>
              </div>
            </td>
          </tr>

          <!-- Agent Footer -->
          <tr>
            <td style="background:#f8f9fa;padding:24px 40px;border-top:1px solid #eee;">
              <p style="font-size:14px;font-weight:600;color:#222;margin:0 0 4px;">${agentName}</p>
              <p style="font-size:13px;color:#8e8e8e;margin:0 0 10px;">Chamberlain Real Estate Group &bull; Real Broker &bull; Calgary, AB</p>
              <p style="font-size:13px;color:${ACCENT};margin:0;">Have questions? Reply to this email to reach your agent directly.</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:${DARK};padding:14px 40px;">
              <p style="font-size:11px;color:#8e8e8e;margin:0;text-align:center;">
                &copy; ${new Date().getFullYear()} Chamberlain Real Estate Group. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    "Your Affordability Scenario — Chamberlain Real Estate Group",
    `Prepared by ${agentName}`,
    "",
    "MORTGAGE",
    `Purchase: ${C(d.purchasePrice)} | Down: ${C(d.downPayment)} (${P(d.downPaymentPercent)})`,
    `CMHC: ${d.cmhcAmount > 0 ? C(d.cmhcAmount) : "None"} | Rate: ${P(d.interestRate)} | ${d.amortization} years`,
    `Monthly P+I: ${C(d.monthlyPI)} | Total Monthly: ${C(d.totalMonthlyCost)}`,
    "",
    "QUALIFICATION",
    `GDS: ${P(d.gds)} of 39% | TDS: ${P(d.tds)} of 44%`,
    `Housing costs: ${P(d.housingPercent)} of net income`,
    "",
    "INCOME",
    `Gross: ${C(d.grossHousehold)}/yr | Net: ${C(d.netMonthly)}/mo`,
    "",
    "Have questions? Reply to this email to reach your agent.",
  ];

  await sgMail.send({
    to,
    from: { email: agentEmail, name: agentName },
    replyTo: agentEmail,
    subject: "Your Affordability Scenario from Chamberlain Real Estate Group",
    html,
    text: textLines.join("\n"),
  });

  logger.info({ to, agent: agentEmail }, "Scenario email sent");
}
