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
