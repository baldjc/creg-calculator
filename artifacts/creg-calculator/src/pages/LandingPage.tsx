import { useState } from 'react';
import { useLocation } from 'wouter';
import { ArrowRight, ShieldCheck, Mail } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

export default function LandingPage() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(false);

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
      setStep(2);
    }, 800);
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setLocation('/calculator');
    }, 800);
  };

  return (
    <Layout>
      <div className="relative flex-1 bg-white">
        {/* Background Decorative Elements */}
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
                  {step === 1 ? (
                    <div>
                      <div className="mb-8">
                        <h2 className="font-display text-2xl font-bold text-primary">Get Instant Access</h2>
                        <p className="mt-2 text-sm text-muted-foreground">Join thousands of Calgarians making smarter real estate decisions.</p>
                      </div>

                      <form onSubmit={handleSignup} className="space-y-5">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="firstName">First Name</Label>
                            <Input id="firstName" required className="h-12 rounded-xl" placeholder="John" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="lastName">Last Name</Label>
                            <Input id="lastName" required className="h-12 rounded-xl" placeholder="Doe" />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="email">Email Address</Label>
                          <Input id="email" type="email" required className="h-12 rounded-xl" placeholder="john@example.com" />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="phone">Cell Phone</Label>
                          <Input id="phone" type="tel" required className="h-12 rounded-xl" placeholder="(403) 555-0123" />
                        </div>

                        <div className="flex items-start space-x-3 pt-2">
                          <Checkbox id="consent" required className="mt-1" />
                          <div className="grid gap-1.5 leading-none">
                            <label
                              htmlFor="consent"
                              className="text-sm leading-snug text-muted-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                              By signing up, you consent to receiving our newsletter and your information being shared with your Chamberlain Real Estate Group agent to provide personalised real estate services.
                            </label>
                            <a href="#" className="text-xs font-medium text-accent hover:underline">
                              View our Privacy Policy
                            </a>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-4 text-base font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
                        >
                          {isLoading ? "Processing..." : "Get Access"}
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
                        We've sent a 6-digit verification code to your email. Enter it below to access the calculator.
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
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-4 text-base font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:bg-accent/90 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
                        >
                          {isLoading ? "Verifying..." : "Verify & Continue"}
                          {!isLoading && <ShieldCheck className="h-5 w-5" />}
                        </button>
                        
                        <button type="button" onClick={() => setStep(1)} className="text-sm font-medium text-muted-foreground hover:text-primary">
                          Entered the wrong email?
                        </button>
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
