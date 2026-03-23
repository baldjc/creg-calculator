import sgMail from "@sendgrid/mail";
import { logger } from "./logger";

sgMail.setApiKey(process.env.SENDGRID_API_KEY!);

const FROM_EMAIL = "noreply@chamberlaingroup.ca";
const FROM_NAME = "Chamberlain Real Estate Group";

export async function sendVerificationEmail(to: string, code: string): Promise<void> {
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
            <td style="background:#222222;padding:28px 40px;">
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
              <div style="background:#f8f9fa;border:2px dashed #0b64c5;border-radius:8px;padding:28px;text-align:center;margin-bottom:32px;">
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
                &copy; 2025 Chamberlain Real Estate Group &bull; Real Broker &bull; Calgary, AB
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

function fmt(n: number): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);
}

function pct(n: number): string {
  return n.toFixed(2) + "%";
}

export interface ScenarioEmailParams {
  to: string;
  agentName: string;
  agentEmail: string;
  data: {
    purchasePrice: number;
    downPayment: number;
    downPaymentPercent: number;
    interestRate: number;
    amortization: number;
    monthlyPI: number;
    totalMonthlyCost: number;
    cmhcAmount: number;
    grossHousehold: number;
    netMonthly: number;
    housingPercent: number;
    gds: number;
    tds: number;
  };
}

export async function sendScenarioEmail(params: ScenarioEmailParams): Promise<void> {
  const { to, agentName, agentEmail, data: d } = params;

  const gdsColor = d.gds > 0.39 ? "#dc3545" : "#3c8227";
  const tdsColor = d.tds > 0.44 ? "#dc3545" : "#3c8227";
  const housingColor = d.housingPercent > 45 ? "#dc3545" : "#3c8227";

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
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:#222222;padding:28px 40px;">
              <span style="font-family:'Playfair Display',Georgia,serif;font-size:24px;color:#ffffff;font-weight:700;letter-spacing:1px;">CREG</span>
              <span style="font-size:13px;color:#8e8e8e;margin-left:12px;">Chamberlain Real Estate Group</span>
            </td>
          </tr>

          <!-- Title -->
          <tr>
            <td style="padding:40px 40px 24px;">
              <h1 style="font-family:'Playfair Display',Georgia,serif;font-size:26px;color:#222;margin:0 0 8px;">Your Mortgage Scenario</h1>
              <p style="font-size:14px;color:#8e8e8e;margin:0;">Prepared by ${agentName} &bull; Chamberlain Real Estate Group</p>
            </td>
          </tr>

          <!-- Key Numbers -->
          <tr>
            <td style="padding:0 40px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="50%" style="padding-right:8px;">
                    <div style="background:#222;border-radius:8px;padding:20px;text-align:center;">
                      <p style="font-size:12px;color:rgba(255,255,255,0.7);margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Total Monthly Cost</p>
                      <p style="font-size:28px;font-weight:700;color:#fff;margin:0;font-family:'Playfair Display',Georgia,serif;">${fmt(d.totalMonthlyCost)}</p>
                    </div>
                  </td>
                  <td width="50%" style="padding-left:8px;">
                    <div style="background:#f8f9fa;border:1px solid #eee;border-radius:8px;padding:20px;text-align:center;">
                      <p style="font-size:12px;color:#8e8e8e;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">% of Net Income</p>
                      <p style="font-size:28px;font-weight:700;color:${housingColor};margin:0;font-family:'Playfair Display',Georgia,serif;">${pct(d.housingPercent)}</p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Purchase Details -->
          <tr>
            <td style="padding:0 40px 32px;">
              <h2 style="font-size:16px;font-weight:700;color:#222;margin:0 0 16px;border-bottom:2px solid #0b64c5;padding-bottom:8px;">Purchase Details</h2>
              <table width="100%" cellpadding="0" cellspacing="8">
                <tr><td style="color:#555;font-size:14px;padding:6px 0;">Purchase Price</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;">${fmt(d.purchasePrice)}</td></tr>
                <tr style="background:#f8f9fa;"><td style="color:#555;font-size:14px;padding:6px 8px;">Down Payment</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;padding:6px 8px;">${fmt(d.downPayment)} (${pct(d.downPaymentPercent)})</td></tr>
                <tr><td style="color:#555;font-size:14px;padding:6px 0;">CMHC Insurance</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;">${d.cmhcAmount === 0 ? "None (≥ 20% down)" : fmt(d.cmhcAmount)}</td></tr>
                <tr style="background:#f8f9fa;"><td style="color:#555;font-size:14px;padding:6px 8px;">Interest Rate</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;padding:6px 8px;">${pct(d.interestRate)}</td></tr>
                <tr><td style="color:#555;font-size:14px;padding:6px 0;">Amortization</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;">${d.amortization} years</td></tr>
                <tr style="background:#f8f9fa;"><td style="color:#555;font-size:14px;padding:6px 8px;">Monthly P+I</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;padding:6px 8px;">${fmt(d.monthlyPI)}</td></tr>
              </table>
            </td>
          </tr>

          <!-- Income & Qualification -->
          <tr>
            <td style="padding:0 40px 32px;">
              <h2 style="font-size:16px;font-weight:700;color:#222;margin:0 0 16px;border-bottom:2px solid #0b64c5;padding-bottom:8px;">Income & Qualification</h2>
              <table width="100%" cellpadding="0" cellspacing="8">
                <tr><td style="color:#555;font-size:14px;padding:6px 0;">Gross Household Income</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;">${fmt(d.grossHousehold)}/yr</td></tr>
                <tr style="background:#f8f9fa;"><td style="color:#555;font-size:14px;padding:6px 8px;">Net Monthly Income</td><td style="text-align:right;font-weight:600;color:#222;font-size:14px;padding:6px 8px;">${fmt(d.netMonthly)}/mo</td></tr>
                <tr><td style="color:#555;font-size:14px;padding:6px 0;">GDS Ratio (Max 39%)</td><td style="text-align:right;font-weight:600;font-size:14px;color:${gdsColor};">${pct(d.gds * 100)}</td></tr>
                <tr style="background:#f8f9fa;"><td style="color:#555;font-size:14px;padding:6px 8px;">TDS Ratio (Max 44%)</td><td style="text-align:right;font-weight:600;font-size:14px;padding:6px 8px;color:${tdsColor};">${pct(d.tds * 100)}</td></tr>
              </table>
            </td>
          </tr>

          <!-- Disclaimer -->
          <tr>
            <td style="padding:0 40px 32px;">
              <div style="background:#fff8e1;border-left:4px solid #f59e0b;border-radius:4px;padding:16px;">
                <p style="font-size:12px;color:#555;margin:0;line-height:1.6;">
                  <strong>Disclaimer:</strong> This is an estimate based on the information provided. Actual mortgage qualification depends on your lender's criteria, credit score, and other factors. Always consult a licensed mortgage professional before making any purchase decisions.
                </p>
              </div>
            </td>
          </tr>

          <!-- Agent Footer -->
          <tr>
            <td style="background:#f8f9fa;padding:28px 40px;border-top:1px solid #eee;">
              <p style="font-size:14px;font-weight:600;color:#222;margin:0 0 4px;">${agentName}</p>
              <p style="font-size:13px;color:#8e8e8e;margin:0 0 12px;">Chamberlain Real Estate Group &bull; Real Broker &bull; Calgary, AB</p>
              <p style="font-size:13px;color:#0b64c5;margin:0;">Have questions? Reply to this email to reach your agent directly.</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#222;padding:16px 40px;">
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

  await sgMail.send({
    to,
    from: { email: agentEmail, name: agentName },
    replyTo: agentEmail,
    subject: "Your Mortgage Scenario from Chamberlain Real Estate Group",
    html,
    text: `Your Mortgage Scenario from Chamberlain Real Estate Group\n\nPrepared by ${agentName}\n\nPurchase Price: ${fmt(d.purchasePrice)}\nDown Payment: ${fmt(d.downPayment)} (${pct(d.downPaymentPercent)})\nMonthly Cost: ${fmt(d.totalMonthlyCost)}\n\nHave questions? Reply to this email to reach your agent directly.`,
  });

  logger.info({ to, agent: agentEmail }, "Scenario email sent");
}
