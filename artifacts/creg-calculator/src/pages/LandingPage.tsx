import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowRight, ShieldCheck, Mail, Users,
  Calculator, TrendingUp, Wallet, ChevronDown,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { checkEmail, requestCode, verifyCode, setToken, checkDisclaimers, acceptDisclaimers } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import cregWideLogoTransparent from '@/assets/creg-wide-logo-transparent.png';
import cregIcon from '@/assets/cg-logo-dark-icon.png';
import cregGLogo from '@/assets/creg-g-logo.png';
import cregGHero from '@/assets/creg-g-hero.png';
import cregLockupWide from '@/assets/creg-lockup-wide.png';
import realBrokerLogoGrey from '@/assets/real-broker-logo-grey.png';
import calculatorMockup from '@/assets/calculator-mockup.png';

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
  const formRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => emailRef.current?.focus(), 600);
  };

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
    <div className="min-h-screen font-sans">

      {/* ── Sticky Nav ── */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#222]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <img src={cregWideLogoTransparent} alt="Chamberlain Real Estate Group" className="hidden sm:block h-9 w-auto" />
          <img src={cregIcon} alt="Chamberlain Real Estate Group" className="block sm:hidden h-9 w-9 object-contain rounded-sm" />
          <button
            onClick={scrollToForm}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-white/20"
          >
            Get Access / Log In
          </button>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-[#222] pb-10 pt-4 sm:pb-32 sm:pt-14">
        {/* Subtle decorative gradients */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-[#05c3f9]/10 blur-[100px]" />
          <div className="absolute -right-20 bottom-0 h-[400px] w-[400px] rounded-full bg-[#05c3f9]/8 blur-[80px]" />
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 60px, rgba(255,255,255,1) 60px, rgba(255,255,255,1) 61px), repeating-linear-gradient(90deg, transparent, transparent 60px, rgba(255,255,255,1) 60px, rgba(255,255,255,1) 61px)' }}
          />
        </div>

        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="lp-fade-up flex justify-center mb-4 sm:mb-10">
            <img src={cregGHero} alt="Chamberlain Real Estate Group" className="h-16 w-16 sm:h-28 sm:w-28 block" />
          </div>
          <div className="lp-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#05c3f9]/40 bg-[#05c3f9]/10 px-4 py-1.5 text-sm font-medium text-[#05c3f9]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#05c3f9]" />
              Exclusive Access — Calgary Real Estate
            </span>
          </div>

          <h1 className="lp-fade-up-1 mt-4 sm:mt-8 font-display text-3xl sm:text-5xl lg:text-6xl font-bold leading-tight text-white lg:leading-tight">
            Sign up for our weekly newsletter<br />
            <span className="text-white/70">and get access to our</span>{' '}
            <span className="text-[#05c3f9]">affordability calculator</span>
          </h1>

          <p className="lp-fade-up-2 mx-auto mt-3 sm:mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-white/60">
            Plan your home purchase with confidence — powered by Chamberlain Real Estate Group.
            Canadian math, 2025 tax tables, and a full budget planner built right in.
          </p>

          <div className="lp-fade-up-3 mt-6 sm:mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <button
              onClick={scrollToForm}
              className="group flex items-center gap-2 rounded-xl bg-[#05c3f9] px-8 py-4 text-base font-semibold text-primary shadow-lg shadow-[#05c3f9]/30 transition-all hover:bg-[#05c3f9]/90 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#05c3f9]/40 active:translate-y-0"
            >
              Get Free Access
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          {/* Scroll hint */}
          <div className="lp-fade-in-slow mt-8 sm:mt-16 flex flex-col items-center gap-2 text-white/30">
            <span className="text-xs uppercase tracking-widest">Scroll to learn more</span>
            <ChevronDown className="h-4 w-4 animate-bounce" />
          </div>
        </div>
      </section>

      {/* ── Value Props ── */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-14 text-center">
            <h2 className="font-display text-3xl font-bold text-[#222] sm:text-4xl">
              Everything you need to plan your purchase
            </h2>
            <p className="mt-4 text-[#8e8e8e]">
              Built specifically for the Calgary market — accurate, detailed, and free.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            {[
              {
                icon: <Calculator className="h-7 w-7 text-[#05c3f9]" />,
                title: 'Mortgage Calculations',
                desc: 'Enter a home price and see your monthly payment, CMHC insurance, and whether you qualify — all done automatically.',
                bg: 'bg-[#05c3f9]/5',
                border: 'border-[#05c3f9]/15',
              },
              {
                icon: <TrendingUp className="h-7 w-7 text-[#3c8227]" />,
                title: 'Your Income in the Math',
                desc: 'Add your salary (and a co-applicant\'s) and we use your real take-home pay to show what you can actually afford.',
                bg: 'bg-[#3c8227]/5',
                border: 'border-[#3c8227]/15',
              },
              {
                icon: <Wallet className="h-7 w-7 text-[#222]" />,
                title: 'Budget Planning',
                desc: 'See how your housing costs fit into your monthly budget — broken down into needs, wants, and savings so nothing gets missed.',
                bg: 'bg-[#222]/5',
                border: 'border-[#222]/10',
              },
            ].map((card) => (
              <div
                key={card.title}
                className={`group rounded-2xl border ${card.border} ${card.bg} p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg`}
              >
                <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-white shadow-sm">
                  {card.icon}
                </div>
                <h3 className="mb-3 font-display text-xl font-bold text-[#222]">{card.title}</h3>
                <p className="text-sm leading-relaxed text-[#8e8e8e]">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Signup Form ── */}
      <section ref={formRef} className="bg-[#f7f7f7] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 lg:items-start">

            {/* Left: Pitch */}
            <div className="flex flex-col justify-center pt-4">
              <h2 className="font-display text-3xl font-bold text-[#222] sm:text-4xl leading-tight">
                Get instant access —<br />
                <span className="text-[#05c3f9]">completely free</span>
              </h2>
              <p className="mt-5 text-[#8e8e8e] leading-relaxed">
                Join Calgarians using our calculator to make smarter homebuying decisions. Sign up for our weekly real estate newsletter and unlock the full tool immediately.
              </p>

              <ul className="mt-8 space-y-3">
                {[
                  'Instant access — no waiting period',
                  'Weekly Calgary market updates',
                  'Personalized guidance from a CREG agent',
                  'Save and revisit multiple scenarios',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm text-[#222]">
                    <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-[#3c8227]/15 text-[#3c8227]">
                      <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M2 6l3 3 5-5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    {item}
                  </li>
                ))}
              </ul>

              {/* Calculator device mockup */}
              <div className="relative select-none mx-auto max-w-[300px] sm:max-w-[400px]" style={{ marginTop: '24px' }}>
                {/* Ambient glow */}
                <div style={{
                  position: 'absolute',
                  inset: '-24px',
                  background: 'radial-gradient(ellipse at 50% 60%, rgba(5,195,249,0.22) 0%, rgba(5,195,249,0.07) 45%, transparent 70%)',
                  borderRadius: '32px',
                  pointerEvents: 'none',
                  zIndex: 0,
                }} />

                {/* Device frame with 3-D tilt */}
                <div style={{
                  position: 'relative',
                  zIndex: 1,
                  transform: 'perspective(1100px) rotateY(-5deg) rotateX(2deg)',
                  transformOrigin: 'center center',
                  borderRadius: '14px',
                  padding: '10px 10px 10px 10px',
                  background: 'linear-gradient(145deg, #2a2a2a, #111)',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.08)',
                  willChange: 'transform',
                }}>
                  {/* Thin inner bezel highlight */}
                  <div style={{
                    borderRadius: '6px',
                    overflow: 'hidden',
                    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
                  }}>
                    <img
                      src={calculatorMockup}
                      alt="CREG Affordability Calculator"
                      style={{
                        width: '100%',
                        display: 'block',
                        borderRadius: '6px',
                        maxHeight: '390px',
                        objectFit: 'cover',
                        objectPosition: 'top',
                      }}
                    />
                  </div>

                  {/* Bottom bar simulating laptop chin */}
                  <div style={{
                    marginTop: '8px',
                    height: '6px',
                    borderRadius: '0 0 4px 4px',
                    background: 'linear-gradient(to bottom, #333, #222)',
                  }} />
                </div>
              </div>
            </div>

            {/* Right: Form card */}
            <div>
              <div className="rounded-3xl border border-[#ccc] bg-white p-8 shadow-xl shadow-black/5 sm:p-10">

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
        </div>
      </section>

      {/* ── Trust Section ── */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <p className="mb-8 text-xs font-semibold uppercase tracking-widest text-[#8e8e8e]">Trusted by Calgary homebuyers</p>
          <div className="flex flex-wrap items-center justify-center gap-10">
            <div className="flex items-center gap-3">
              <img src={cregGLogo} alt="CREG" className="h-10 w-10 block" />
              <div className="text-left">
                <p className="text-sm font-bold text-[#222]">Chamberlain Real Estate Group</p>
                <p className="text-xs text-[#8e8e8e]">Calgary, Alberta</p>
              </div>
            </div>
            <div className="h-8 w-px bg-[#ccc] hidden sm:block" />
            <img src={realBrokerLogoGrey} alt="Real Broker" className="h-14 w-auto block" />
            <div className="h-8 w-px bg-[#ccc] hidden sm:block" />
            <div className="text-left">
              <p className="text-2xl font-bold text-[#222]">100%</p>
              <p className="text-xs text-[#8e8e8e]">Free — always</p>
            </div>
            <div className="h-8 w-px bg-[#ccc] hidden sm:block" />
            <div className="text-left">
              <p className="text-2xl font-bold text-[#222]">2025</p>
              <p className="text-xs text-[#8e8e8e]">Tax tables built in</p>
            </div>
          </div>

          <div className="mt-12 rounded-2xl border border-[#ccc] bg-[#f7f7f7] px-8 py-6">
            <p className="text-sm leading-relaxed text-[#8e8e8e]">
              <span className="font-semibold text-[#222]">"Plan your home purchase with confidence."</span>{' '}
              Powered by Chamberlain Real Estate Group — Calgary's trusted real estate team.
              Our calculator uses real Canadian mortgage math and current tax tables.
            </p>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/10 bg-[#222] py-10">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs text-white/40">
            &copy; {new Date().getFullYear()} Chamberlain Real Estate Group. All rights reserved. · Real Broker · Calgary, AB
          </p>
        </div>
      </footer>

    </div>
  );
}
