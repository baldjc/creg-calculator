import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowRight, ShieldCheck, Mail, Users, ChevronDown,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { checkEmail, requestCode, verifyCode, setToken, checkDisclaimers, acceptDisclaimers } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import cregWideLogoTransparent from '@/assets/creg-wide-logo-transparent.png';
import cregIcon from '@/assets/cg-logo-dark-icon.png';
import cregGHero from '@/assets/creg-g-hero.png';
import realBrokerLogoGrey from '@/assets/real-broker-logo-grey.png';

type Step = 'form' | 'code';
type FormMode = 'unknown' | 'new-lead' | 'returning' | 'team';
type UIMode = 'signup' | 'signin';

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

function fireAttractionReturningVisit(): void {
  const refCode = getCookie('_atref');
  const sessionId = sessionStorage.getItem('_atsid');
  if (!refCode || !sessionId) return;
  fetch('https://members.attractionbyvideo.com/api/tracking/returning-visit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ref_code: refCode,
      session_id: sessionId,
      member_id: 'a5248dc5-2e72-49f4-b562-ce3acaf0d954',
    }),
  }).catch(() => {});
}

export default function LandingPage() {
  const { setUser } = useAuth();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>('form');
  const [mode, setMode] = useState<FormMode>('unknown');
  const [uiMode, setUiMode] = useState<UIMode>('signup');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [error, setError] = useState('');
  const [resendMsg, setResendMsg] = useState('');

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [selfDeclare, setSelfDeclare] = useState(false);
  const [code, setCode] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [agents, setAgents] = useState<{ id: number; name: string }[]>([]);

  // Sign-in two-step state
  const [signinSubStep, setSigninSubStep] = useState<'email' | 'confirm'>('email');
  const [signinDisclaimerRequired, setSigninDisclaimerRequired] = useState<boolean | null>(null);
  const [signinConsent, setSigninConsent] = useState(false);
  const [signinSelfDeclare, setSigninSelfDeclare] = useState(false);

  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
    fetch(`${API_BASE}/fub/agents`)
      .then(r => r.json())
      .then((d: { agents?: { id: number; name: string }[] }) => {
        if (d.agents) setAgents(d.agents);
      })
      .catch(() => {});
  }, []);

  const emailRef = useRef<HTMLInputElement>(null);

  // ── Auth handlers (logic unchanged) ───────────────────────────────────────

  const handleEmailBlur = async () => {
    const val = email.trim();
    if (!val || !val.includes('@')) return;
    setIsCheckingEmail(true);
    try {
      const result = await checkEmail(val);
      if (result.isTeamMember) {
        setMode('team');
      } else if (result.exists) {
        setMode('returning');
      } else {
        setMode('new-lead');
      }
    } catch {
      setMode('new-lead');
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const isNewLead = mode === 'new-lead' || mode === 'unknown';

    // New-user validations
    if (isNewLead && !isSignIn && !consent) {
      setError('Please accept the consent checkbox to continue.');
      return;
    }
    if (isNewLead && !isSignIn && mode !== 'team' && !selfDeclare) {
      setError('This tool is exclusively for homebuyers and clients of Chamberlain Real Estate Group.');
      return;
    }

    setIsLoading(true);
    try {
      const parsedAgentId = selectedAgentId ? parseInt(selectedAgentId, 10) : null;
      const result = await requestCode({
        email: email.trim(),
        firstName: isNewLead ? firstName : undefined,
        lastName: isNewLead ? lastName : undefined,
        phone: isNewLead ? phone : undefined,
        selectedAgentFubUserId: isNewLead ? parsedAgentId : null,
      });
      if (!result.success) {
        setError(result.error ?? 'Something went wrong. Please try again.');
        return;
      }
      setStep('code');
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const isNewLead = mode === 'new-lead' || mode === 'unknown';
      const parsedAgentId = selectedAgentId ? parseInt(selectedAgentId, 10) : null;
      const result = await verifyCode({
        email: email.trim(),
        code: code.trim(),
        firstName: isNewLead ? firstName : undefined,
        lastName: isNewLead ? lastName : undefined,
        phone: isNewLead ? phone : undefined,
        selectedAgentFubUserId: isNewLead ? parsedAgentId : null,
      });
      if (!result.success || !result.token) {
        setError(result.error ?? 'Verification failed. Please try again.');
        return;
      }
      setToken(result.token);
      if (result.user) setUser(result.user);
      const isAgent = result.user?.userType === 'agent' || result.user?.userType === 'admin';
      if (isAgent) {
        setLocation('/dashboard');
      } else if (result.isNewUser) {
        // New sign-up: full page reload to /thank-you so the tracking script fires the lead event
        window.location.href = `${import.meta.env.BASE_URL}thank-you`;
      } else {
        // Returning user: notify Attraction if they arrived via a tracked link
        fireAttractionReturningVisit();
        setLocation('/calculator');
      }
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setResendMsg('');
    try {
      const isNewLead = mode === 'new-lead' || mode === 'unknown';
      const parsedAgentId = selectedAgentId ? parseInt(selectedAgentId, 10) : null;
      await requestCode({
        email: email.trim(),
        firstName: isNewLead ? firstName : undefined,
        lastName: isNewLead ? lastName : undefined,
        phone: isNewLead ? phone : undefined,
        selectedAgentFubUserId: isNewLead ? parsedAgentId : null,
      });
      setResendMsg('A new code has been sent to your email.');
    } catch {
      setError('Failed to resend code. Please try again.');
    }
  };

  const isSignIn = uiMode === 'signin';
  const showNamePhone = !isSignIn && (mode === 'new-lead' || mode === 'unknown');
  const showConsent = showNamePhone;
  const showSelfDeclare = showConsent && mode !== 'team';

  const resetSigninDisclaimers = () => {
    setSigninSubStep('email');
    setSigninDisclaimerRequired(null);
    setSigninConsent(false);
    setSigninSelfDeclare(false);
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const lower = email.trim().toLowerCase();
      const check = await checkEmail(lower);
      if (!check.exists && !check.isTeamMember) {
        setError("We couldn't find an account with this email. Please sign up as a new user.");
        return;
      }
      if (check.isTeamMember) {
        setSigninDisclaimerRequired(false);
      } else {
        const disc = await checkDisclaimers(lower);
        setSigninDisclaimerRequired(disc.hasDisclaimers ? false : true);
      }
      setSigninSubStep('confirm');
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendCode = async () => {
    setError('');
    setIsLoading(true);
    try {
      if (signinDisclaimerRequired === true) {
        await acceptDisclaimers(email.trim().toLowerCase());
      }
      const result = await requestCode({ email: email.trim() });
      if (!result.success) {
        setError(result.error ?? 'Something went wrong. Please try again.');
        return;
      }
      setStep('code');
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const switchToSignIn = () => {
    setUiMode('signin');
    setMode('returning');
    setFirstName('');
    setLastName('');
    setPhone('');
    setError('');
    setConsent(false);
    setSelfDeclare(false);
    resetSigninDisclaimers();
    setTimeout(() => emailRef.current?.focus(), 50);
  };

  const switchToSignUp = () => {
    setUiMode('signup');
    setMode('unknown');
    setEmail('');
    setError('');
    setSelectedAgentId('');
    resetSigninDisclaimers();
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen font-sans bg-[#222]">

      {/* ── Sticky Nav ── */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#222]">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
          <img src={cregWideLogoTransparent} alt="Chamberlain Real Estate Group" className="hidden sm:block h-9 w-auto" />
          <img src={cregIcon} alt="Chamberlain Real Estate Group" className="block sm:hidden h-9 w-9 object-contain rounded-sm" />
        </div>
      </header>

      {/* ── Above fold: Branding + Form ── */}
      <section className="min-h-[calc(100vh-4rem)] bg-[#222] flex items-center py-10 sm:py-16">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center">

          {/* Left: Branding */}
          <div className="text-white">
            <img src={cregGHero} alt="Chamberlain Real Estate Group" className="h-16 w-16 sm:h-20 sm:w-20 mb-6 block" />
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">
              Calgary's mortgage<br />
              <span className="text-[#05c3f9]">affordability calculator</span>
            </h1>
            <p className="mt-4 text-white/60 text-base leading-relaxed max-w-md">
              Built by Chamberlain Real Estate Group. Real Canadian math, 2025 tax tables, and a full budget breakdown — free forever.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                'Income → take-home → what you can afford',
                'CMHC insurance, closing costs & bridge financing',
                'Weekly Calgary market newsletter included',
                'Personalized guidance from a CREG agent',
              ].map(item => (
                <li key={item} className="flex items-center gap-3 text-sm text-white/80">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#05c3f9]/20 text-[#05c3f9]">
                    <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M2 6l3 3 5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <img src={realBrokerLogoGrey} alt="Real Broker" className="h-10 w-auto opacity-50 block" />
            </div>
          </div>

          {/* Right: Form card — order-first on mobile so the form lands at the very top */}
          <div className="order-first lg:order-none">
            <div className="rounded-3xl bg-white p-8 shadow-2xl sm:p-10">

                {step === 'form' ? (
                  <>
                    {/* Toggle */}
                    <div className="mb-7 flex rounded-xl border border-[#ccc] bg-[#f7f7f7] p-1">
                      <button
                        type="button"
                        onClick={switchToSignUp}
                        className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all ${
                          !isSignIn
                            ? 'bg-white text-[#222] shadow-sm'
                            : 'text-[#8e8e8e] hover:text-[#222]'
                        }`}
                      >
                        New User
                      </button>
                      <button
                        type="button"
                        onClick={switchToSignIn}
                        className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-all ${
                          isSignIn
                            ? 'bg-white text-[#222] shadow-sm'
                            : 'text-[#8e8e8e] hover:text-[#222]'
                        }`}
                      >
                        Sign In
                      </button>
                    </div>

                    {isSignIn ? (
                      <>
                        {/* ── Sign-in: Step 1 — Verify Email ── */}
                        <div className="mb-7">
                          <h3 className="font-display text-2xl font-bold text-[#222]">Welcome back</h3>
                          <p className="mt-1.5 text-sm text-[#8e8e8e]">
                            {signinSubStep === 'email' ? 'Enter your email to verify your account.' : 'Your email is verified — ready to send your code.'}
                          </p>
                        </div>

                        {signinSubStep === 'email' ? (
                          <form onSubmit={handleVerifyEmail} className="space-y-4">
                            <div className="space-y-1.5">
                              <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-[#8e8e8e]">Email Address</Label>
                              <Input
                                id="email"
                                ref={emailRef}
                                type="email"
                                required
                                className="h-11 rounded-xl border-[#ccc]"
                                placeholder="john@example.com"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                              />
                            </div>
                            {error && (
                              <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
                            )}
                            <button
                              type="submit"
                              disabled={isLoading || !email.trim().includes('@')}
                              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#222] px-4 py-3.5 text-base font-semibold text-white shadow-md transition-all hover:bg-black hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 disabled:opacity-60"
                            >
                              {isLoading
                                ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Verifying email...</>
                                : <>Verify Email <ArrowRight className="h-4 w-4" /></>
                              }
                            </button>
                          </form>
                        ) : (
                          /* ── Sign-in: Step 2 — Disclaimers + Send Code ── */
                          <div className="space-y-4">
                            <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
                              <ShieldCheck className="h-5 w-5 flex-shrink-0 text-[#3c8227]" />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-[#3c8227]">Email verified!</p>
                                <p className="truncate text-xs text-[#3c8227]/80">{email}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => { setSigninSubStep('email'); setError(''); resetSigninDisclaimers(); }}
                                className="flex-shrink-0 text-xs text-[#8e8e8e] underline transition-colors hover:text-[#222]"
                              >
                                Change
                              </button>
                            </div>

                            {signinDisclaimerRequired === true && (
                              <div className="space-y-3 rounded-xl border border-[#ddd] bg-[#f7f7f7] p-4">
                                <p className="text-xs font-semibold text-[#555]">Before we send your code, please confirm:</p>
                                <div className="flex items-start gap-3">
                                  <Checkbox
                                    id="signin-consent"
                                    checked={signinConsent}
                                    onCheckedChange={v => setSigninConsent(!!v)}
                                    className="mt-0.5 flex-shrink-0"
                                  />
                                  <label htmlFor="signin-consent" className="cursor-pointer text-xs leading-relaxed text-[#8e8e8e]">
                                    I consent to receiving our newsletter and my information being shared with my Chamberlain Real Estate Group agent to provide personalised real estate services. View our{' '}
                                    <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-[#05c3f9] hover:underline">Privacy Policy</a>.
                                  </label>
                                </div>
                                <div className="flex items-start gap-3">
                                  <Checkbox
                                    id="signin-self-declare"
                                    checked={signinSelfDeclare}
                                    onCheckedChange={v => setSigninSelfDeclare(!!v)}
                                    className="mt-0.5 flex-shrink-0"
                                  />
                                  <label htmlFor="signin-self-declare" className="cursor-pointer text-xs leading-relaxed text-[#8e8e8e]">
                                    I confirm I am not a licensed real estate agent or currently working with another brokerage.
                                  </label>
                                </div>
                              </div>
                            )}

                            {error && (
                              <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
                            )}

                            {(signinDisclaimerRequired === false || (signinDisclaimerRequired === true && signinConsent && signinSelfDeclare)) && (
                              <button
                                type="button"
                                onClick={handleSendCode}
                                disabled={isLoading}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#05c3f9] px-4 py-3.5 text-base font-semibold text-white shadow-md shadow-[#05c3f9]/20 transition-all hover:bg-[#04aedd] hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 disabled:opacity-60"
                              >
                                {isLoading
                                  ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Sending code...</>
                                  : <>Send Login Code <ArrowRight className="h-4 w-4" /></>
                                }
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {/* ── Sign-up header ── */}
                        <div className="mb-7">
                          {mode === 'team' ? (
                            <>
                              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#222]/10">
                                <Users className="h-5 w-5 text-[#222]" />
                              </div>
                              <h3 className="font-display text-2xl font-bold text-[#222]">Team Login</h3>
                              <p className="mt-1.5 text-sm text-[#8e8e8e]">CREG team member detected. We'll send a code to your inbox.</p>
                            </>
                          ) : mode === 'returning' ? (
                            <>
                              <h3 className="font-display text-2xl font-bold text-[#222]">Welcome back!</h3>
                              <p className="mt-1.5 text-sm text-[#8e8e8e]">We'll send a verification code to your email address.</p>
                            </>
                          ) : (
                            <>
                              <h3 className="font-display text-2xl font-bold text-[#222]">Get Instant Access</h3>
                              <p className="mt-1.5 text-sm text-[#8e8e8e]">Fill in your details and we'll send you a verification code.</p>
                            </>
                          )}
                        </div>

                        {/* ── Sign-up form ── */}
                        <form onSubmit={handleSignup} className="space-y-4">
                          {showNamePhone && (
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label htmlFor="firstName" className="text-xs font-semibold uppercase tracking-wide text-[#8e8e8e]">First Name</Label>
                                <Input
                                  id="firstName"
                                  required={showNamePhone}
                                  className="h-11 rounded-xl border-[#ccc]"
                                  placeholder="John"
                                  value={firstName}
                                  onChange={e => setFirstName(e.target.value)}
                                />
                              </div>
                              <div className="space-y-1.5">
                                <Label htmlFor="lastName" className="text-xs font-semibold uppercase tracking-wide text-[#8e8e8e]">Last Name</Label>
                                <Input
                                  id="lastName"
                                  required={showNamePhone}
                                  className="h-11 rounded-xl border-[#ccc]"
                                  placeholder="Doe"
                                  value={lastName}
                                  onChange={e => setLastName(e.target.value)}
                                />
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-[#8e8e8e]">Email Address</Label>
                            <div className="relative">
                              <Input
                                id="email"
                                ref={emailRef}
                                type="email"
                                required
                                className="h-11 rounded-xl border-[#ccc]"
                                placeholder="john@example.com"
                                value={email}
                                onChange={e => { setEmail(e.target.value); setMode('unknown'); }}
                                onBlur={handleEmailBlur}
                              />
                              {isCheckingEmail && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#05c3f9] border-t-transparent" />
                                </div>
                              )}
                            </div>
                            {mode === 'returning' && (
                              <p className="text-xs font-medium text-[#3c8227]">Welcome back! We'll send a code to this address.</p>
                            )}
                            {mode === 'team' && (
                              <p className="text-xs font-medium text-[#05c3f9]">CREG team member detected.</p>
                            )}
                          </div>

                          {showNamePhone && (
                            <div className="space-y-1.5">
                              <Label htmlFor="phone" className="text-xs font-semibold uppercase tracking-wide text-[#8e8e8e]">Cell Phone</Label>
                              <Input
                                id="phone"
                                type="tel"
                                required={showNamePhone}
                                className="h-11 rounded-xl border-[#ccc]"
                                placeholder="(403) 555-0123"
                                value={phone}
                                onChange={e => setPhone(e.target.value)}
                              />
                            </div>
                          )}

                          {showNamePhone && agents.length > 0 && (
                            <div className="space-y-1.5">
                              <Label htmlFor="agent-select" className="text-xs font-semibold uppercase tracking-wide text-[#8e8e8e]">Your Agent</Label>
                              <div className="relative">
                                <select
                                  id="agent-select"
                                  value={selectedAgentId}
                                  onChange={e => setSelectedAgentId(e.target.value)}
                                  className="h-11 w-full appearance-none rounded-xl border border-[#ccc] bg-white px-3 pr-10 text-sm font-normal text-[#222] focus:border-[#05c3f9] focus:outline-none focus:ring-2 focus:ring-[#05c3f9]/20"
                                >
                                  <option value="">Select your agent (optional)</option>
                                  {agents.map(a => (
                                    <option key={a.id} value={String(a.id)}>{a.name}</option>
                                  ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e8e8e]" />
                              </div>
                            </div>
                          )}

                          {showConsent && (
                            <div className="flex items-start gap-3 rounded-xl bg-[#f7f7f7] p-4">
                              <Checkbox
                                id="consent"
                                checked={consent}
                                onCheckedChange={v => setConsent(!!v)}
                                className="mt-0.5 flex-shrink-0"
                              />
                              <label htmlFor="consent" className="cursor-pointer text-xs leading-relaxed text-[#8e8e8e]">
                                By signing up, you consent to receiving our newsletter and your information being shared with your Chamberlain Real Estate Group agent to provide personalised real estate services. View our{' '}
                                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-[#05c3f9] hover:underline">Privacy Policy</a>.
                              </label>
                            </div>
                          )}

                          {showSelfDeclare && (
                            <div className="flex items-start gap-3 rounded-xl bg-[#f7f7f7] p-4">
                              <Checkbox
                                id="self-declare"
                                checked={selfDeclare}
                                onCheckedChange={v => setSelfDeclare(!!v)}
                                className="mt-0.5 flex-shrink-0"
                              />
                              <label htmlFor="self-declare" className="cursor-pointer text-xs leading-relaxed text-[#8e8e8e]">
                                I confirm I am not a licensed real estate agent or currently working with another brokerage.
                              </label>
                            </div>
                          )}

                          {error && (
                            <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
                          )}

                          <button
                            type="submit"
                            disabled={isLoading || isCheckingEmail}
                            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#222] px-4 py-3.5 text-base font-semibold text-white shadow-md transition-all hover:bg-black hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 disabled:opacity-60"
                          >
                            {isLoading
                              ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Sending code...</>
                              : <>Get Access <ArrowRight className="h-4 w-4" /></>
                            }
                          </button>
                        </form>
                      </>
                    )}
                  </>
                ) : (
                  <div className="text-center">
                    <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#05c3f9]/10">
                      <Mail className="h-8 w-8 text-[#05c3f9]" />
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#222]">Check your email</h3>
                    <p className="mt-2 text-sm text-[#8e8e8e]">
                      We've sent a 6-digit verification code to <strong className="text-[#222]">{email}</strong>.
                    </p>

                    <form onSubmit={handleVerify} className="mt-8 space-y-5">
                      <div>
                        <Label htmlFor="code" className="sr-only">Verification Code</Label>
                        <Input
                          id="code"
                          required
                          maxLength={6}
                          className="h-16 border-[#ccc] text-center text-3xl font-bold tracking-[0.4em] rounded-xl"
                          placeholder="000000"
                          value={code}
                          onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                          autoFocus
                        />
                      </div>

                      {error && (
                        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
                      )}
                      {resendMsg && (
                        <div className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm font-medium text-[#3c8227]">{resendMsg}</div>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading || code.length !== 6}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#05c3f9] px-4 py-3.5 text-base font-semibold text-primary shadow-md shadow-[#05c3f9]/20 transition-all hover:bg-[#05c3f9]/90 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 disabled:opacity-60"
                      >
                        {isLoading
                          ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Verifying...</>
                          : <><ShieldCheck className="h-5 w-5" /> Verify &amp; Continue</>
                        }
                      </button>

                      <div className="flex flex-col gap-2 pt-1">
                        <button type="button" onClick={handleResend} className="text-sm font-medium text-[#05c3f9] hover:text-[#05c3f9]/80 transition-colors">
                          Resend code
                        </button>
                        <button
                          type="button"
                          onClick={() => { setStep('form'); setCode(''); setError(''); resetSigninDisclaimers(); }}
                          className="text-sm text-[#8e8e8e] hover:text-[#222] transition-colors"
                        >
                          Use a different email
                        </button>
                      </div>
                    </form>
                  </div>
                )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Featured In ── */}
      <section className="bg-[#222] py-16 sm:py-20 border-t border-white/10">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-white sm:text-base leading-relaxed">
            Chamberlain Real Estate Group<br />has been featured in
          </h2>
          <div className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-8">
            {/* Calgary Herald — replace with real logo when available */}
            <div className="flex aspect-square items-center justify-center rounded-md bg-[#6ca8c9] p-4 shadow-lg">
              <div className="text-center">
                <div className="font-display text-base font-bold leading-tight text-white sm:text-lg">CALGARY</div>
                <div className="mx-auto my-1 h-[2px] w-8 bg-white" />
                <div className="font-display text-base font-bold leading-tight text-white sm:text-lg">HERALD</div>
              </div>
            </div>
            {/* Avenue Magazine */}
            <div className="flex aspect-square items-center justify-center rounded-md bg-white p-4 shadow-lg">
              <div className="text-center leading-tight text-[#222]">
                <div className="font-display text-xl font-bold sm:text-2xl">avenue</div>
                <div className="font-display text-xs italic sm:text-sm">magazine</div>
              </div>
            </div>
            {/* The Globe and Mail */}
            <div className="flex aspect-square items-center justify-center rounded-md bg-[#d91e18] p-4 shadow-lg">
              <div className="text-center font-display text-xs font-bold leading-tight text-white sm:text-sm">
                <div>THE</div>
                <div>GLOBE</div>
                <div>AND</div>
                <div>MAIL<span className="text-red-200">★</span></div>
              </div>
            </div>
            {/* Financial Post */}
            <div className="flex aspect-square items-center justify-center rounded-md bg-[#1a4d9c] p-4 shadow-lg">
              <div className="font-display text-5xl font-bold text-white sm:text-6xl">FP</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Our first job is always to be helping people ── */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">

          {/* Pull quote */}
          <p className="text-center font-display text-2xl italic text-[#222] sm:text-3xl leading-snug">
            "Our first job is always to be helping people"
          </p>

          {/* Byline: headshot + name.
              Swap in a real headshot by saving it to src/assets/jared-headshot.png
              and replacing the placeholder div below with <img src={jaredHeadshot} ... /> */}
          <div className="mt-10 flex items-center gap-4 sm:gap-5">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-[#222] text-white shadow-md sm:h-20 sm:w-20">
              <span className="font-display text-xl font-bold sm:text-2xl">JC</span>
            </div>
            <p className="font-display text-base italic text-[#222] sm:text-lg">
              Jared Chamberlain, Team Lead of Chamberlain Real Estate Group
            </p>
          </div>

          {/* Body copy */}
          <div className="mt-10 space-y-5 text-[15px] leading-relaxed text-[#333] sm:text-base">
            <p>
              Choosing whom you work with when buying or selling a home in Calgary is a significant factor in determining the success of your next move.
            </p>
            <p>
              When you choose to work with a Chamberlain Group Real Estate Agent with Real Broker here in Calgary, you will notice that it differs significantly from your past experiences. As your real estate agent and advisor, we genuinely put you and your needs first. Our mission as a brokerage is to impact the lives of others through real estate positively. It's not something we say, but we live it out.
            </p>
            <p className="font-semibold text-[#222]">
              Our first job is not to sell your home, find buyers, or make the best deal on your house.
            </p>
            <p className="font-semibold text-[#222]">
              Our first job is always to be helping people.
            </p>
            <p>
              Once we do that, everything else falls into place. Because our primary focus is helping you, we can sell your home, find the right buyers, and land great deals. But as long as we focus on solving your real estate problems first, we know we're on the right track.
            </p>
          </div>

          {/* Secondary CTA back to form */}
          <div className="mt-12 flex justify-center">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-2 rounded-xl bg-[#222] px-6 py-3.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-black hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0"
            >
              Get free access to the calculator <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-[#eee] bg-[#222] py-8">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs text-white/40">
            &copy; {new Date().getFullYear()} Chamberlain Real Estate Group. All rights reserved. · Real Broker · Calgary, AB
          </p>
        </div>
      </footer>

    </div>
  );
}
