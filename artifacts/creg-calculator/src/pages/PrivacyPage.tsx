import { Link } from 'wouter';
import { Building2, ArrowLeft } from 'lucide-react';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white font-sans">
      <header className="border-b border-gray-200 bg-[#222]">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-[#0b64c5]">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">CREG</span>
          </div>
          <Link href="/" className="flex items-center gap-2 text-sm font-medium text-white/70 hover:text-white transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 border-b border-gray-200 pb-8">
          <h1 className="font-display text-4xl font-bold text-[#222]">Privacy Policy</h1>
          <p className="mt-3 text-sm text-[#8e8e8e]">
            Last updated: {new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <strong>Note:</strong> This is a draft privacy policy for planning purposes. Chamberlain Real Estate Group recommends having a qualified lawyer review this document before relying on it for compliance purposes.
          </div>
        </div>

        <div className="prose max-w-none space-y-10 text-[#444] leading-relaxed">

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">1. Who We Are</h2>
            <p>
              This privacy policy applies to the CREG Affordability Calculator operated by <strong>Chamberlain Real Estate Group</strong>, a real estate team licensed under Real Broker in Calgary, Alberta, Canada.
            </p>
            <p className="mt-3">
              If you have any questions about this policy or how we handle your information, please contact us at <a href="mailto:jared@chamberlaingroup.ca" className="text-[#0b64c5] hover:underline">jared@chamberlaingroup.ca</a>.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">2. What Information We Collect</h2>
            <p>When you use the CREG Affordability Calculator, we may collect the following personal information:</p>
            <ul className="mt-3 space-y-2 list-disc list-inside">
              <li><strong>Contact information:</strong> Your first name, last name, email address, and cell phone number, provided when you sign up.</li>
              <li><strong>Calculator inputs:</strong> Mortgage details such as purchase price, down payment, interest rate, amortization period, income, and budget figures you enter into the calculator.</li>
              <li><strong>Saved scenarios:</strong> If you choose to save a calculation scenario, we store that calculation data linked to your account.</li>
              <li><strong>Usage information:</strong> Basic technical data such as session tokens used to authenticate your account.</li>
            </ul>
            <p className="mt-3">
              We do not collect payment information, credit scores, or Social Insurance Numbers.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">3. How We Use Your Information</h2>
            <p>We use your personal information for the following purposes:</p>
            <ul className="mt-3 space-y-2 list-disc list-inside">
              <li>To create and manage your account and authenticate your identity via verification codes sent to your email.</li>
              <li>To allow you to use the CREG Affordability Calculator and save mortgage scenarios.</li>
              <li>To send you our weekly Calgary real estate newsletter (which you consented to upon sign-up).</li>
              <li>To provide personalised real estate services through a Chamberlain Real Estate Group agent assigned to your account.</li>
              <li>To send you email summaries of your calculator scenarios, when requested.</li>
              <li>To improve the calculator and our services.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">4. Who We Share Your Information With</h2>
            <p>Your personal information may be shared with:</p>
            <ul className="mt-3 space-y-2 list-disc list-inside">
              <li>
                <strong>Your assigned Chamberlain Real Estate Group agent:</strong> Your contact details and saved calculation scenarios are shared with the agent assigned to your account, so they can provide you with personalised real estate advice. This is done through our CRM system (Follow Up Boss).
              </li>
              <li>
                <strong>Service providers:</strong> We use third-party services to operate the calculator, including:
                <ul className="mt-2 ml-4 space-y-1 list-disc list-inside text-sm">
                  <li>SendGrid (by Twilio) — for sending verification codes and scenario emails</li>
                  <li>Follow Up Boss — our CRM platform for agent-client relationship management</li>
                </ul>
              </li>
              <li>
                <strong>Legal requirements:</strong> We may disclose your information if required by law, regulation, or legal process.
              </li>
            </ul>
            <p className="mt-3">
              We do not sell, rent, or trade your personal information to third parties for their own marketing purposes.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">5. Data Storage and Security</h2>
            <p>
              Your data is stored on secure servers. We use industry-standard measures to protect your information from unauthorized access, disclosure, alteration, or destruction. Access to your data is restricted to team members who need it to provide services to you.
            </p>
            <p className="mt-3">
              Verification codes expire within 10 minutes of issuance. Session tokens for leads expire after 30 days.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">6. Your Rights (PIPEDA / Alberta PIPA)</h2>
            <p>Under Canada's <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA) and Alberta's <em>Personal Information Protection Act</em> (PIPA), you have the right to:</p>
            <ul className="mt-3 space-y-2 list-disc list-inside">
              <li><strong>Access:</strong> Request a copy of the personal information we hold about you.</li>
              <li><strong>Correction:</strong> Request that we correct inaccurate or incomplete information.</li>
              <li><strong>Withdrawal of consent:</strong> Withdraw your consent to the collection, use, or disclosure of your personal information at any time, subject to legal or contractual restrictions.</li>
              <li><strong>Deletion:</strong> Request that we delete your personal information from our records.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">7. How to Opt Out or Delete Your Data</h2>
            <p>
              You may opt out of our newsletter or request deletion of your account and personal data at any time by emailing:
            </p>
            <div className="mt-4 rounded-xl border border-[#ccc] bg-[#f7f7f7] px-6 py-4">
              <p className="font-semibold text-[#222]">Jared Chamberlain — Chamberlain Real Estate Group</p>
              <a href="mailto:jared@chamberlaingroup.ca" className="text-[#0b64c5] hover:underline text-sm">jared@chamberlaingroup.ca</a>
            </div>
            <p className="mt-4 text-sm text-[#8e8e8e]">
              We will respond to your request within 30 days. Please note that some information may be retained as required by law or for legitimate business purposes (e.g., transaction records).
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold text-[#222] mb-4">8. Changes to This Policy</h2>
            <p>
              We may update this privacy policy from time to time. The most current version will always be available at this URL. We will notify you of significant changes by email where appropriate.
            </p>
          </section>

        </div>

        <div className="mt-12 border-t border-gray-200 pt-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2 rounded-xl bg-[#222] px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-black">
            <ArrowLeft className="h-4 w-4" />
            Return to Home
          </Link>
        </div>
      </main>

      <footer className="border-t border-gray-200 bg-[#f7f7f7] py-8">
        <div className="mx-auto max-w-4xl px-4 text-center text-xs text-[#8e8e8e]">
          &copy; {new Date().getFullYear()} Chamberlain Real Estate Group · Real Broker · Calgary, AB
        </div>
      </footer>
    </div>
  );
}
