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

const LOGO_URL = "https://calculator.chamberlaingroup.ca/cg-real-lockup.png";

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
  <title>Your Login Code: ${code}</title>
</head>
<body style="margin:0;padding:0;background:#f0f0f0;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f0f0;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.10);">

          <!-- Header: black with logo -->
          <tr>
            <td style="background:${DARK};padding:22px 36px;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">Chamberlain Real Estate Group</p>
              <p style="margin:4px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:${ACCENT};letter-spacing:2px;text-transform:uppercase;">Affordability Calculator</p>
            </td>
          </tr>

          <!-- Hero band -->
          <tr>
            <td style="background:${DARK};padding:28px 36px 32px;">
              <h1 style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#ffffff;margin:0;line-height:1.25;">
                Your login code<br />is ready
              </h1>
            </td>
          </tr>

          <!-- Code block -->
          <tr>
            <td style="padding:36px 36px 28px;">
              <p style="font-size:15px;color:#555;margin:0 0 28px;line-height:1.65;">
                Enter the code below to sign in to your Chamberlain Group profile. It expires in <strong style="color:#222;">10 minutes</strong>.
              </p>

              <!-- Code pill -->
              <div style="background:${DARK};border-radius:10px;padding:28px 20px;text-align:center;margin-bottom:28px;">
                <p style="font-size:11px;font-weight:600;color:${ACCENT};letter-spacing:2px;text-transform:uppercase;margin:0 0 14px;">
                  Your one-time code
                </p>
                <div style="letter-spacing:14px;font-size:44px;font-weight:700;color:#ffffff;font-family:'Courier New',monospace;line-height:1;">
                  ${code}
                </div>
              </div>

              <p style="font-size:13px;color:#999;margin:0;line-height:1.6;text-align:center;">
                Didn't request this? You can safely ignore this email.<br />
                Never share your verification code with anyone.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8f9fa;padding:20px 36px;border-top:2px solid ${ACCENT};">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="font-size:12px;color:#aaa;margin:0;line-height:1.6;">
                      &copy; ${new Date().getFullYear()} Chamberlain Real Estate Group<br />
                      Real Broker &bull; Calgary, AB
                    </p>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="font-size:11px;color:${ACCENT};font-weight:600;letter-spacing:1px;">CREG</span>
                  </td>
                </tr>
              </table>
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
    subject: `Your login code: ${code} | Chamberlain Group`,
    html,
    text: `Your CREG login code is: ${code}\n\nThis code expires in 10 minutes.\n\nIf you didn't request this, you can safely ignore this email.`,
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
  cc?: string;
  data: FullCalcData;
}

export async function sendScenarioEmail(params: ScenarioEmailParams): Promise<void> {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SENDGRID_API_KEY is not configured — email features are disabled");
  }

  const { to, agentName, agentEmail, data: d } = params;

  const propertyTaxAnnual = d.purchasePrice > 0 && d.millRate ? d.purchasePrice * d.millRate / 1000 : 0;
  const propertyTaxMonthly = propertyTaxAnnual / 12;

  const hasIncome = d.grossHousehold > 0;
  const gdsColor = d.gds * 100 > 39 ? "#dc3545" : "#3c8227";
  const tdsColor = d.tds * 100 > 44 ? "#dc3545" : "#3c8227";
  const housingColor = d.housingPercent > 45 ? "#dc3545" : "#3c8227";

  const b = d.budget;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Mortgage Scenario</title>
  <style>
    @media only screen and (max-width:600px){
      .em-body{padding:0!important;}
      .em-inner{border-radius:0!important;width:100%!important;}
      .em-pad{padding-left:20px!important;padding-right:20px!important;}
      .em-stat{display:block!important;width:100%!important;box-sizing:border-box!important;padding:0 0 8px 0!important;}
      .em-stat-box{border-radius:6px!important;padding:14px 16px!important;}
      .em-h1{font-size:22px!important;}
      .eq-bal,.eq-int{display:none!important;}
      .em-eq-cell{padding:8px 6px!important;font-size:13px!important;}
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" class="em-body" style="background:#f2f2f2;padding:32px 16px;">
    <tr>
      <td align="center" valign="top">
        <table class="em-inner" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.09);">

          <!-- Header -->
          <tr>
            <td class="em-pad" style="background:${DARK};padding:20px 36px;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">Chamberlain Real Estate Group</p>
              <p style="margin:3px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:10px;color:${ACCENT};letter-spacing:2px;text-transform:uppercase;">Affordability Calculator</p>
            </td>
          </tr>

          <!-- Title -->
          <tr>
            <td class="em-pad" style="padding:28px 36px 20px;">
              <h1 class="em-h1" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#222;margin:0 0 5px;line-height:1.25;">Your ${hasIncome ? "Affordability" : "Mortgage"} Scenario</h1>
              <p style="font-size:13px;color:#8e8e8e;margin:0;">Prepared by ${agentName} &bull; Chamberlain Real Estate Group</p>
            </td>
          </tr>

          <!-- Key Numbers -->
          <tr>
            <td class="em-pad" style="padding:0 36px 28px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td class="em-stat" width="34%" style="padding-right:6px;vertical-align:top;">
                    <div class="em-stat-box" style="background:${DARK};border-radius:8px;padding:16px;text-align:center;">
                      <p style="font-size:10px;color:rgba(255,255,255,0.6);margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Total Monthly Cost</p>
                      <p style="font-size:22px;font-weight:700;color:#fff;margin:0;">${C(d.totalMonthlyCost)}</p>
                    </div>
                  </td>
                  ${hasIncome ? `
                  <td class="em-stat" width="33%" style="padding:0 3px;vertical-align:top;">
                    <div class="em-stat-box" style="background:#f8f9fa;border:1px solid #e8e8e8;border-radius:8px;padding:16px;text-align:center;">
                      <p style="font-size:10px;color:#8e8e8e;margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Housing % of Net</p>
                      <p style="font-size:22px;font-weight:700;color:${housingColor};margin:0;">${P(d.housingPercent)}</p>
                    </div>
                  </td>
                  <td class="em-stat" width="33%" style="padding-left:6px;vertical-align:top;">
                    <div class="em-stat-box" style="background:#f8f9fa;border:1px solid #e8e8e8;border-radius:8px;padding:16px;text-align:center;">
                      <p style="font-size:10px;color:#8e8e8e;margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Net Take-Home</p>
                      <p style="font-size:22px;font-weight:700;color:#222;margin:0;">${C(d.netMonthly)}</p>
                    </div>
                  </td>` : `
                  <td class="em-stat" width="33%" style="padding:0 3px;vertical-align:top;">
                    <div class="em-stat-box" style="background:#f8f9fa;border:1px solid #e8e8e8;border-radius:8px;padding:16px;text-align:center;">
                      <p style="font-size:10px;color:#8e8e8e;margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Purchase Price</p>
                      <p style="font-size:22px;font-weight:700;color:#222;margin:0;">${C(d.purchasePrice)}</p>
                    </div>
                  </td>
                  <td class="em-stat" width="33%" style="padding-left:6px;vertical-align:top;">
                    <div class="em-stat-box" style="background:#f8f9fa;border:1px solid #e8e8e8;border-radius:8px;padding:16px;text-align:center;">
                      <p style="font-size:10px;color:#8e8e8e;margin:0 0 5px;text-transform:uppercase;letter-spacing:1px;">Down Payment</p>
                      <p style="font-size:22px;font-weight:700;color:#222;margin:0;">${d.downPaymentPercent?.toFixed(0) ?? 0}%</p>
                    </div>
                  </td>`}
                </tr>
              </table>
            </td>
          </tr>

          <!-- MORTGAGE -->
          <tr>
            <td class="em-pad" style="padding:0 36px 24px;">
              ${sectionHeader("Mortgage")}
              <table width="100%" cellpadding="0" cellspacing="0">
                ${row("Purchase Price", C(d.purchasePrice))}
                ${row("Down Payment", `${C(d.downPayment)} (${d.downPaymentPercent?.toFixed(1) ?? 0}%)`, true)}
                ${row("CMHC Insurance", d.cmhcAmount > 0 ? C(d.cmhcAmount) : "None (≥ 20% down)")}
                ${row("Interest Rate", P(d.interestRate), true)}
                ${row("Amortization", `${d.amortization} years`)}
                ${row("Monthly P+I", C(d.monthlyPI), true)}
                ${d.propertyTax?.monthly ? row("Property Tax", `${C(d.propertyTax.monthly)}/mo`) : propertyTaxAnnual > 0 ? row("Property Tax", `${C(propertyTaxAnnual)}/yr (${C(propertyTaxMonthly)}/mo)`) : ""}
                ${d.condoFees ? row("Condo Fees", `${C(d.condoFees)}/mo`, true) : ""}
                ${d.insurance ? row("Homeowner's Insurance", `${C(d.insurance)}/yr`) : ""}
              </table>

              <div style="margin-top:14px;background:${DARK};border-radius:8px;padding:14px 16px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:14px;color:#fff;font-weight:600;">Total Monthly Cost</td>
                    <td style="text-align:right;font-size:15px;color:#fff;font-weight:700;">${C(d.totalMonthlyCost)}</td>
                  </tr>
                  ${hasIncome ? `<tr>
                    <td style="font-size:12px;color:#8e8e8e;padding-top:4px;">Remaining take-home after housing</td>
                    <td style="text-align:right;font-size:13px;color:${ACCENT};font-weight:600;padding-top:4px;">${C(d.netMonthly - d.totalMonthlyCost)}/mo</td>
                  </tr>` : ""}
                </table>
              </div>
            </td>
          </tr>

          ${hasIncome ? `
          <!-- QUALIFICATION -->
          <tr>
            <td class="em-pad" style="padding:0 36px 24px;">
              ${sectionHeader("Qualification")}
              <table width="100%" cellpadding="0" cellspacing="0">
                ${row("GDS Ratio (Max 39%)", `<span style="color:${gdsColor}">${P(d.gds * 100)}</span>`)}
                ${row("TDS Ratio (Max 44%)", `<span style="color:${tdsColor}">${P(d.tds * 100)}</span>`, true)}
                ${row("Housing Costs vs Net Income", `<span style="color:${housingColor}">${P(d.housingPercent)}</span>`)}
              </table>
            </td>
          </tr>

          <!-- INCOME -->
          <tr>
            <td class="em-pad" style="padding:0 36px 24px;">
              ${sectionHeader("Income")}
              <table width="100%" cellpadding="0" cellspacing="0">
                ${row("Gross Annual Income", `${C(d.grossHousehold)}/yr`)}
                ${d.hasIncome2 && d.income2 ? row("Income 2 (gross)", `${C(d.income2)}/yr`, true) : ""}
                ${d.rentalIncome && d.rentalIncome > 0 ? row("Rental Income (50% for qualification)", `${C(d.rentalIncome)}/yr`) : ""}
                ${row("Net Monthly Take-Home", `${C(d.netMonthly)}/mo`, !!(d.rentalIncome && d.rentalIncome > 0))}
                ${d.effectiveTaxRate ? row("Effective Tax Rate", P(d.effectiveTaxRate * 100), true) : ""}
              </table>
            </td>
          </tr>` : ""}

          ${b ? `
          <!-- MONTHLY EXPENSES -->
          <tr>
            <td class="em-pad" style="padding:0 36px 24px;">
              ${sectionHeader("Monthly Expenses")}

              <p style="font-size:11px;font-weight:700;color:#555;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Needs</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                ${expenseRows(d.needsItems)}
                ${row("Total Needs", `${C(b.needsTotal)} (${P(b.needsPct * 100)} of net)`, true)}
              </table>

              <p style="font-size:11px;font-weight:700;color:#555;margin:14px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Wants</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                ${expenseRows(d.wantsItems)}
                ${row("Total Wants", `${C(b.wantsTotal)} (${P(b.wantsPct * 100)} of net)`, true)}
              </table>

              <p style="font-size:11px;font-weight:700;color:#555;margin:14px 0 8px;text-transform:uppercase;letter-spacing:0.5px;">Savings</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                ${expenseRows(d.savingsItems)}
                ${row("Total Savings", `${C(b.savingsTotal)} (${P(b.savingsPct * 100)} of net)`, true)}
              </table>

              <div style="margin-top:14px;background:${DARK};border-radius:8px;padding:14px 16px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:14px;color:#fff;font-weight:600;">Total Living Costs</td>
                    <td style="text-align:right;font-size:14px;color:#fff;font-weight:700;">${C(b.totalLivingCosts)}</td>
                  </tr>
                  <tr>
                    <td style="font-size:12px;color:#8e8e8e;padding-top:4px;">Remaining after all costs</td>
                    <td style="text-align:right;font-size:13px;color:${ACCENT};font-weight:600;padding-top:4px;">${C(b.remainingIncome)}/mo</td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>` : ""}

          ${d.amortizationTable && d.amortizationTable.length > 0 ? `
          <!-- 5-YEAR EQUITY PREVIEW -->
          <tr>
            <td class="em-pad" style="padding:0 36px 24px;">
              ${sectionHeader("5-Year Equity Preview")}
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr style="background:#f8f9fa;">
                  <td class="em-eq-cell" style="font-size:11px;font-weight:700;color:#8e8e8e;padding:8px;text-transform:uppercase;letter-spacing:0.5px;">Year</td>
                  <td class="em-eq-cell eq-bal" style="font-size:11px;font-weight:700;color:#8e8e8e;padding:8px;text-align:right;text-transform:uppercase;letter-spacing:0.5px;">Balance</td>
                  <td class="em-eq-cell" style="font-size:11px;font-weight:700;color:#8e8e8e;padding:8px;text-align:right;text-transform:uppercase;letter-spacing:0.5px;">Equity</td>
                  <td class="em-eq-cell eq-int" style="font-size:11px;font-weight:700;color:#8e8e8e;padding:8px;text-align:right;text-transform:uppercase;letter-spacing:0.5px;">Interest</td>
                </tr>
                ${d.amortizationTable.slice(0, 5).map((r, i) => `
                <tr style="${i % 2 === 0 ? "" : "background:#f8f9fa;"}">
                  <td class="em-eq-cell" style="font-size:14px;color:#222;padding:8px;font-weight:600;">Year ${r.year}</td>
                  <td class="em-eq-cell eq-bal" style="font-size:14px;color:#555;padding:8px;text-align:right;">${C(r.balance)}</td>
                  <td class="em-eq-cell" style="font-size:14px;color:#3c8227;padding:8px;text-align:right;font-weight:600;">${C(r.equity)}</td>
                  <td class="em-eq-cell eq-int" style="font-size:14px;color:#555;padding:8px;text-align:right;">${C(r.interestPaid)}</td>
                </tr>`).join("")}
              </table>
            </td>
          </tr>` : ""}

          <!-- Disclaimer -->
          <tr>
            <td class="em-pad" style="padding:0 36px 24px;">
              <div style="background:#fff8e1;border-left:4px solid #f59e0b;border-radius:4px;padding:12px 14px;">
                <p style="font-size:12px;color:#555;margin:0;line-height:1.6;">
                  <strong>Disclaimer:</strong> This is an estimate based on the information provided. Actual mortgage qualification depends on lender criteria, credit score, and other factors. Always consult a licensed mortgage professional before making purchase decisions.
                </p>
              </div>
            </td>
          </tr>

          <!-- Agent Footer -->
          <tr>
            <td class="em-pad" style="background:#f8f9fa;padding:20px 36px;border-top:1px solid #eee;">
              <p style="font-size:14px;font-weight:600;color:#222;margin:0 0 3px;">${agentName}</p>
              <p style="font-size:12px;color:#8e8e8e;margin:0 0 8px;">Chamberlain Real Estate Group &bull; Real Broker &bull; Calgary, AB</p>
              <p style="font-size:12px;color:${ACCENT};margin:0;">Have questions? Reply to this email to reach your agent directly.</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="em-pad" style="background:${DARK};padding:12px 36px;">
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
    `GDS: ${P(d.gds * 100)} of 39% | TDS: ${P(d.tds * 100)} of 44%`,
    `Housing costs: ${P(d.housingPercent)} of net income`,
    "",
    "INCOME",
    `Gross: ${C(d.grossHousehold)}/yr | Net: ${C(d.netMonthly)}/mo`,
    "",
    "Have questions? Reply to this email to reach your agent.",
  ];

  const { cc } = params;
  await sgMail.send({
    to,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    replyTo: agentEmail,
    ...(cc ? { cc } : {}),
    subject: "Your Affordability Scenario from Chamberlain Real Estate Group",
    html,
    text: textLines.join("\n"),
  });

  logger.info({ to, agent: agentEmail, cc }, "Scenario email sent");
}

export interface ShareEmailParams {
  to: string;
  senderName: string;
  data: FullCalcData;
  accessUrl: string;
}

export async function sendShareEmail(params: ShareEmailParams): Promise<void> {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SENDGRID_API_KEY is not configured — email features are disabled");
  }

  const { to, senderName, data: d, accessUrl } = params;

  const gdsColor = d.gds * 100 > 39 ? "#dc3545" : "#3c8227";
  const tdsColor = d.tds * 100 > 44 ? "#dc3545" : "#3c8227";
  const hasIncome = d.grossHousehold > 0;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Affordability Scenario</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Poppins',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.10);">

          <!-- Header -->
          <tr>
            <td style="background:${DARK};padding:22px 36px;">
              <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">Chamberlain Real Estate Group</p>
              <p style="margin:4px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:${ACCENT};letter-spacing:2px;text-transform:uppercase;">Affordability Calculator</p>
            </td>
          </tr>

          <!-- Intro -->
          <tr>
            <td style="padding:32px 36px 0;">
              <h1 style="font-family:'Playfair Display',Georgia,serif;font-size:22px;color:#222;margin:0 0 12px;font-weight:700;">
                ${senderName} shared an affordability scenario with you
              </h1>
              <p style="font-size:14px;color:#555;margin:0 0 24px;line-height:1.7;">
                They used the CREG Affordability Calculator to run a home purchase scenario and wanted to share it with you. Here's a summary of what they found:
              </p>
            </td>
          </tr>

          <!-- Key Numbers -->
          <tr>
            <td style="padding:0 36px 24px;">
              <div style="background:#f8f9fa;border-radius:8px;padding:20px;">
                <h2 style="font-size:13px;font-weight:700;color:#8e8e8e;margin:0 0 14px;text-transform:uppercase;letter-spacing:1px;">Mortgage Scenario</h2>
                <table width="100%" cellpadding="0" cellspacing="0">
                  ${row("Purchase Price", C(d.purchasePrice))}
                  ${row("Down Payment", `${C(d.downPayment)} (${d.downPaymentPercent.toFixed(1)}%)`, true)}
                  ${d.cmhcAmount > 0 ? row("CMHC Insurance", C(d.cmhcAmount)) : ""}
                  ${row("Interest Rate", `${d.interestRate.toFixed(2)}%`, d.cmhcAmount === 0)}
                  ${row("Amortization", `${d.amortization} years`, d.cmhcAmount > 0)}
                  ${row("Est. Monthly P+I", `<strong style="color:${ACCENT};">${C(d.monthlyPI)}/mo</strong>`, d.amortization % 2 === 0)}
                  ${row("Total Monthly Cost", `<strong style="color:#222;">${C(d.totalMonthlyCost)}/mo</strong>`, d.amortization % 2 !== 0)}
                </table>
              </div>
            </td>
          </tr>

          ${hasIncome ? `
          <!-- Qualification -->
          <tr>
            <td style="padding:0 36px 24px;">
              <div style="background:#f8f9fa;border-radius:8px;padding:20px;">
                <h2 style="font-size:13px;font-weight:700;color:#8e8e8e;margin:0 0 14px;text-transform:uppercase;letter-spacing:1px;">Qualification Ratios</h2>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="color:#555;font-size:14px;padding:7px 0;">GDS (target ≤ 39%)</td>
                    <td style="text-align:right;font-weight:700;color:${gdsColor};font-size:14px;padding:7px 0;">${P(d.gds * 100)}</td>
                  </tr>
                  <tr style="background:#f0f0f0;">
                    <td style="color:#555;font-size:14px;padding:7px 8px;">TDS (target ≤ 44%)</td>
                    <td style="text-align:right;font-weight:700;color:${tdsColor};font-size:14px;padding:7px 8px;">${P(d.tds * 100)}</td>
                  </tr>
                  ${row("Gross Household Income", `${C(d.grossHousehold)}/yr`)}
                </table>
              </div>
            </td>
          </tr>
          ` : ""}

          <!-- CTA -->
          <tr>
            <td style="padding:0 36px 32px;">
              <div style="background:${DARK};border-radius:10px;padding:28px;text-align:center;">
                <p style="font-size:15px;color:rgba(255,255,255,0.75);margin:0 0 8px;font-weight:500;">
                  Want to run your own scenario?
                </p>
                <p style="font-size:13px;color:rgba(255,255,255,0.5);margin:0 0 20px;line-height:1.6;">
                  The CREG Affordability Calculator is free to access. Sign up with your email and get instant access — no commitment required.
                </p>
                <a href="${accessUrl}" style="display:inline-block;background:${ACCENT};color:#222;font-weight:700;font-size:15px;padding:14px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.3px;">
                  Get Free Access →
                </a>
                <p style="font-size:11px;color:rgba(255,255,255,0.3);margin:16px 0 0;">
                  Powered by Chamberlain Real Estate Group · Real Broker · Calgary, AB
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8f9fa;padding:18px 36px;border-top:1px solid #eee;">
              <p style="font-size:12px;color:#aaa;margin:0;text-align:center;">
                &copy; ${new Date().getFullYear()} Chamberlain Real Estate Group &bull; This scenario is an estimate only and does not constitute financial or mortgage advice.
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
    replyTo: FROM_EMAIL,
    subject: `${senderName} shared an affordability scenario with you`,
    html,
    text: [
      `${senderName} shared an affordability scenario with you via the CREG Affordability Calculator.`,
      "",
      `Purchase Price: ${C(d.purchasePrice)}`,
      `Down Payment: ${C(d.downPayment)} (${d.downPaymentPercent.toFixed(1)}%)`,
      `Interest Rate: ${d.interestRate.toFixed(2)}%  |  Amortization: ${d.amortization} yrs`,
      `Monthly P+I: ${C(d.monthlyPI)}/mo`,
      `Total Monthly Cost: ${C(d.totalMonthlyCost)}/mo`,
      hasIncome ? `GDS: ${P(d.gds * 100)}  |  TDS: ${P(d.tds * 100)}` : "",
      "",
      `Get free access to run your own scenario: ${accessUrl}`,
    ].filter(Boolean).join("\n"),
  });

  logger.info({ to, sender: senderName }, "Share email sent");
}

export interface AgentAlertEmailParams {
  agentEmail: string;
  agentName: string;
  leadName: string;
  leadEmail: string;
}

export async function sendAgentAlertEmail(params: AgentAlertEmailParams): Promise<void> {
  if (!process.env.SENDGRID_API_KEY) {
    logger.warn({}, "sendAgentAlertEmail: SENDGRID_API_KEY not set, skipping");
    return;
  }
  const { agentEmail, agentName, leadName, leadEmail } = params;
  const greeting = agentName ? `Hi ${agentName.split(" ")[0]},` : "Hi,";
  try {
    await sgMail.send({
      to: agentEmail,
      from: { email: FROM_EMAIL, name: FROM_NAME },
      replyTo: agentEmail,
      subject: `New Affordability Calculator Lead — ${leadName}`,
      text: `${greeting}\n\n${leadName} (${leadEmail}) has just signed up and is now using the CREG Affordability Calculator.\n\nAny mortgage calculations they save will appear as notes in Follow Up Boss.\n\n— Chamberlain Real Estate Group`,
      html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f0f0f0;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f0f0;padding:40px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.10);">
        <tr><td style="background:${DARK};padding:22px 36px;">
          <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:700;color:#ffffff;">Chamberlain Real Estate Group</p>
          <p style="margin:4px 0 0;font-family:Arial,sans-serif;font-size:11px;color:${ACCENT};letter-spacing:2px;text-transform:uppercase;">New Lead Notification</p>
        </td></tr>
        <tr><td style="padding:32px 36px;">
          <p style="margin:0 0 16px;font-size:15px;color:#222;">${greeting}</p>
          <p style="margin:0 0 16px;font-size:15px;color:#222;">
            <strong>${leadName}</strong> (<a href="mailto:${leadEmail}" style="color:${ACCENT};">${leadEmail}</a>) has just signed up and is now using the <strong>CREG Affordability Calculator</strong>.
          </p>
          <p style="margin:0 0 24px;font-size:14px;color:#555;">Any mortgage calculations they save will appear as notes in Follow Up Boss automatically.</p>
          <p style="margin:0;font-size:13px;color:#8e8e8e;">— Chamberlain Real Estate Group</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });
    logger.info({ to: agentEmail, leadEmail }, "Agent alert email sent");
  } catch (err) {
    logger.error({ err, agentEmail, leadEmail }, "sendAgentAlertEmail: failed");
  }
}
