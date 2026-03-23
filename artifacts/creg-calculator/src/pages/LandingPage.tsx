import { useState, useRef } from 'react';
import { useLocation } from 'wouter';
import { ArrowRight, ShieldCheck, Mail, Users } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { checkEmail, requestCode, verifyCode, setToken } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';

type Step = 'form' | 'code';
type FormMode = 'unknown' | 'new-lead' | 'returning' | 'team';
type UIMode = 'signup' | 'signin';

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
  const [code, setCode] = useState('');

  const emailRef = useRef<HTMLInputElement>(null);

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
    if (isNewLead && !consent) {
      setError('Please accept the consent checkbox to continue.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await requestCode({
        email: email.trim(),
        firstName: isNewLead ? firstName : undefined,
        lastName: isNewLead ? lastName : undefined,
        phone: isNewLead ? phone : undefined,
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
      const result = await verifyCode({
        email: email.trim(),
        code: code.trim(),
        firstName: isNewLead ? firstName : undefined,
        lastName: isNewLead ? lastName : undefined,
        phone: isNewLead ? phone : undefined,
      });
      if (!result.success || !result.token) {
        setError(result.error ?? 'Verification failed. Please try again.');
        return;
      }
      setToken(result.token);
      if (result.user) setUser(result.user);
      const isAgent = result.user?.userType === 'agent' || result.user?.userType === 'admin';
      setLocation(isAgent ? '/dashboard' : '/calculator');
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
      await requestCode({
        email: email.trim(),
        firstName: isNewLead ? firstName : undefined,
        lastName: isNewLead ? lastName : undefined,
        phone: isNewLead ? phone : undefined,
      });
      setResendMsg('A new code has been sent to your email.');
    } catch {
      setError('Failed to resend code. Please try again.');
    }
  };

  const isSignIn = uiMode === 'signin';
  const showNamePhone = !isSignIn && (mode === 'new-lead' || mode === 'unknown');
  const showConsent = showNamePhone;

  const switchToSignIn = () => {
    setUiMode('signin');
    setMode('returning');
    setFirstName('');
    setLastName('');
    setPhone('');
    setError('');
    setConsent(false);
    setTimeout(() => emailRef.current?.focus(), 50);
  };

  const switchToSignUp = () => {
    setUiMode('signup');
    setMode('unknown');
    setEmail('');
    setError('');
  };

  return (
    <Layout>
      <div className="relative flex-1 bg-white">
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-accent/5 blur-3xl" />
          <div className="absolute top-40 -left-20 h-72 w-72 rounded-full bg-primary/5 blur-3xl" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-8 items-center">

            {/* Left: Text & Image */}
            <div className="flex flex-col justify-center">
              <span className="mb-4 inline-flex w-fit items-center rounded-full bg-accent/10 px-3 py-1 text-sm font-medium text-accent">
                Exclusive Access
              </span>
              <h1 className="font-display text-4xl font-extrabold leading-tight text-primary sm:text-5xl lg:text-6xl">
                Sign up for our weekly newsletter and get access to our affordability calculator
              </h1>
              <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
                Plan your home purchase with confidence — powered by Chamberlain Real Estate Group.
              </p>

              <div className="mt-10 max-w-md overflow-hidden rounded-2xl border border-border bg-muted/50 shadow-lg">
                <img
                  src={`${import.meta.env.BASE_URL}images/hero-house.png`}
                  alt="Luxury modern home illustration"
                  className="w-full h-auto object-cover opacity-90"
                />
              </div>
            </div>

            {/* Right: Forms */}
            <div className="flex justify-center lg:justify-end">
              <div className="w-full max-w-lg rounded-3xl border border-border bg-white p-8 shadow-2xl shadow-primary/5 sm:p-10">

                {step === 'form' ? (
                  <div>
                    {/* Sign In / Sign Up Toggle */}
                    <div className="mb-8 flex rounded-2xl border border-border bg-muted p-1">
                      <button
                        type="button"
                        onClick={switchToSignUp}
                        className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                          !isSignIn
                            ? 'bg-white text-primary shadow-sm'
                            : 'text-muted-foreground hover:text-primary'
                        }`}
                      >
                        New User
                      </button>
                      <button
                        type="button"
                        onClick={switchToSignIn}
                        className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                          isSignIn
                            ? 'bg-white text-primary shadow-sm'
                            : 'text-muted-foreground hover:text-primary'
                        }`}
                      >
                        Sign In
                      </button>
                    </div>

                    <div className="mb-8">
                      {isSignIn ? (
                        <>
                          <h2 className="font-display text-2xl font-bold text-primary">Welcome back</h2>
                          <p className="mt-2 text-sm text-muted-foreground">Enter your email and we'll send you a login code.</p>
                        </>
                      ) : mode === 'team' ? (
                        <>
                          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                            <Users className="h-6 w-6 text-primary" />
                          </div>
                          <h2 className="font-display text-2xl font-bold text-primary">Team Login</h2>
                          <p className="mt-2 text-sm text-muted-foreground">Enter your @chamberlaingroup.ca email to receive a login code.</p>
                        </>
                      ) : mode === 'returning' ? (
                        <>
                          <h2 className="font-display text-2xl font-bold text-primary">Welcome back!</h2>
                          <p className="mt-2 text-sm text-muted-foreground">We'll send a verification code to your email address.</p>
                        </>
                      ) : (
                        <>
                          <h2 className="font-display text-2xl font-bold text-primary">Get Instant Access</h2>
                          <p className="mt-2 text-sm text-muted-foreground">Join thousands of Calgarians making smarter real estate decisions.</p>
                        </>
                      )}
                    </div>

                    <form onSubmit={handleSignup} className="space-y-5">
                      {/* Name fields — only for new leads */}
                      {showNamePhone && (
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="firstName">First Name</Label>
                            <Input
                              id="firstName"
                              required={showNamePhone}
                              className="h-12 rounded-xl"
                              placeholder="John"
                              value={firstName}
                              onChange={e => setFirstName(e.target.value)}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="lastName">Last Name</Label>
                            <Input
                              id="lastName"
                              required={showNamePhone}
                              className="h-12 rounded-xl"
                              placeholder="Doe"
                              value={lastName}
                              onChange={e => setLastName(e.target.value)}
                            />
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="email">Email Address</Label>
                        <div className="relative">
                          <Input
                            id="email"
                            ref={emailRef}
                            type="email"
                            required
                            className="h-12 rounded-xl"
                            placeholder="john@example.com"
                            value={email}
                            onChange={e => { setEmail(e.target.value); setMode('unknown'); }}
                            onBlur={handleEmailBlur}
                          />
                          {isCheckingEmail && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2">
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                            </div>
                          )}
                        </div>
                        {mode === 'returning' && (
                          <p className="text-xs text-green-600 font-medium">Welcome back! We'll send a code to this address.</p>
                        )}
                        {mode === 'team' && (
                          <p className="text-xs text-accent font-medium">CREG team member detected.</p>
                        )}
                      </div>

                      {/* Phone — only for new leads */}
                      {showNamePhone && (
                        <div className="space-y-2">
                          <Label htmlFor="phone">Cell Phone</Label>
                          <Input
                            id="phone"
                            type="tel"
                            required={showNamePhone}
                            className="h-12 rounded-xl"
                            placeholder="(403) 555-0123"
                            value={phone}
                            onChange={e => setPhone(e.target.value)}
                          />
                        </div>
                      )}

                      {/* Consent — only for new leads */}
                      {showConsent && (
                        <div className="flex items-start space-x-3 pt-2">
                          <Checkbox
                            id="consent"
                            checked={consent}
                            onCheckedChange={v => setConsent(!!v)}
                            className="mt-1"
                          />
                          <div className="grid gap-1.5 leading-none">
                            <label
                              htmlFor="consent"
                              className="text-sm leading-snug text-muted-foreground cursor-pointer"
                            >
                              By signing up, you consent to receiving our newsletter and your information being shared with your Chamberlain Real Estate Group agent to provide personalised real estate services.
                            </label>
                            <a href="#" className="text-xs font-medium text-accent hover:underline">
                              View our Privacy Policy
                            </a>
                          </div>
                        </div>
                      )}

                      {error && (
                        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 font-medium">{error}</p>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading || isCheckingEmail}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-4 text-base font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
                      >
                        {isLoading ? "Sending code..." : isSignIn ? "Send Login Code" : "Get Access"}
                        {!isLoading && <ArrowRight className="h-5 w-5" />}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="text-center">
                    <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-accent/10 text-accent">
                      <Mail className="h-8 w-8" />
                    </div>
                    <h2 className="font-display text-2xl font-bold text-primary">Check your email</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                      We've sent a 6-digit verification code to <strong>{email}</strong>.
                    </p>

                    <form onSubmit={handleVerify} className="mt-8 space-y-6">
                      <div className="space-y-2 text-left">
                        <Label htmlFor="code" className="sr-only">Verification Code</Label>
                        <Input
                          id="code"
                          required
                          maxLength={6}
                          className="h-16 text-center text-2xl tracking-widest rounded-xl"
                          placeholder="000000"
                          value={code}
                          onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                          autoFocus
                        />
                      </div>

                      {error && (
                        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 font-medium">{error}</p>
                      )}
                      {resendMsg && (
                        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 font-medium">{resendMsg}</p>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading || code.length !== 6}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-4 text-base font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:bg-accent/90 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
                      >
                        {isLoading ? "Verifying..." : "Verify & Continue"}
                        {!isLoading && <ShieldCheck className="h-5 w-5" />}
                      </button>

                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={handleResend}
                          className="text-sm font-medium text-accent hover:text-accent/80"
                        >
                          Resend code
                        </button>
                        <button
                          type="button"
                          onClick={() => { setStep('form'); setCode(''); setError(''); }}
                          className="text-sm font-medium text-muted-foreground hover:text-primary"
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
      </div>
    </Layout>
  );
}
