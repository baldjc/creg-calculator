import { useState, useCallback } from 'react';
import { Save, Check, Calculator, Home as HomeIcon, Send, Mail } from 'lucide-react';
import { getToken } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { Layout } from '@/components/Layout';
import { useCalculatorState } from '@/hooks/useCalculatorState';
import { CalculatorSections } from '@/components/CalculatorSections';
import { YouTubeSection } from '@/components/YouTubeSection';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Mode = 'full' | 'mortgage';

const TABS: { id: Mode; label: string; icon: React.ReactNode; description: string }[] = [
  {
    id: 'full',
    label: 'Affordability Calculator',
    icon: <HomeIcon className="h-5 w-5" />,
    description: 'Income → Budget → Mortgage',
  },
  {
    id: 'mortgage',
    label: 'Mortgage Calculator',
    icon: <Calculator className="h-5 w-5" />,
    description: 'Quick mortgage analysis',
  },
];

export default function CalculatorPage() {
  const { user } = useAuth();
  const isAgent = user?.userType === 'agent' || user?.userType === 'admin';
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [mode, setMode] = useState<Mode>('full');

  const [shareOpen, setShareOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [isSending, setIsSending] = useState(false);

  const cs = useCalculatorState();

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      const token = getToken();
      const res = await fetch('/api/calculations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ calculationData: cs.getCalculationData() }),
      });
      if (res.ok) {
        setSavedOnce(true);
        if (isAgent) {
          toast({
            title: 'Scenario saved!',
            description: 'The calculation has been saved and pushed to Follow Up Boss.',
          });
        } else {
          toast({
            title: 'Saved! A copy has been sent to your email.',
            description: 'Your scenario has been saved and emailed to you for reference.',
          });
        }
      } else {
        toast({ title: 'Save failed', description: 'Please try again.', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Save failed', description: 'Please check your connection and try again.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  }, [cs, toast, isAgent]);

  const handleShare = useCallback(async () => {
    if (!recipientEmail.trim()) return;
    setIsSending(true);
    try {
      const token = getToken();
      const res = await fetch('/api/calculations/share', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          recipientEmail: recipientEmail.trim(),
          calculationData: cs.getCalculationData(),
        }),
      });
      if (res.ok) {
        setShareOpen(false);
        setRecipientEmail('');
        toast({
          title: 'Email sent!',
          description: `Your scenario has been emailed to ${recipientEmail.trim()} with a link to get their own free access.`,
        });
      } else {
        const data = await res.json();
        toast({ title: 'Could not send email', description: data.error ?? 'Please try again.', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Could not send email', description: 'Please check your connection and try again.', variant: 'destructive' });
    } finally {
      setIsSending(false);
    }
  }, [recipientEmail, cs, toast]);

  const actionSlot = (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <button
        onClick={handleSave}
        disabled={isSaving}
        className="flex items-center gap-3 rounded-2xl bg-primary px-8 py-4 text-base font-semibold text-white shadow-xl shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-2xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
      >
        {isSaving ? (
          <><div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />Saving...</>
        ) : savedOnce ? (
          <><Check className="h-5 w-5 text-green-300" />Saved — Save Again</>
        ) : (
          <><Save className="h-5 w-5" />Save Scenario</>
        )}
      </button>

      <button
        onClick={() => setShareOpen(true)}
        className="flex items-center gap-3 rounded-2xl bg-accent px-8 py-4 text-base font-semibold text-primary shadow-xl shadow-accent/20 transition-all hover:bg-accent/90 hover:shadow-2xl hover:-translate-y-0.5 active:translate-y-0"
      >
        <Send className="h-5 w-5" />
        Email to...
      </button>
    </div>
  );

  return (
    <Layout>
      <div className="bg-muted py-8 pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

          {/* Mode Tabs */}
          <div className="mb-8">
            <div className="flex w-full rounded-2xl border border-border bg-white shadow-sm p-1.5 gap-1">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMode(tab.id)}
                  className={cn(
                    'flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition-all',
                    mode === tab.id
                      ? 'bg-accent text-accent-foreground shadow-md'
                      : 'text-muted-foreground hover:text-primary hover:bg-muted/60'
                  )}
                >
                  {tab.icon}
                  <span className="hidden sm:block">{tab.label}</span>
                  <span className="sm:hidden">{tab.id === 'full' ? 'Affordability' : 'Mortgage'}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 ml-1 text-xs text-muted-foreground">
              {TABS.find((t) => t.id === mode)?.description}
            </p>
          </div>

          {/* Welcome section — leads/clients only */}
          {!isAgent && (
            <div className="mb-6" style={{ maxWidth: '700px', margin: '0 auto 1.5rem', textAlign: 'center' }}>
              <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: '28px', fontWeight: 700, color: '#222', marginBottom: '10px', lineHeight: 1.25 }}>
                Welcome to Your Affordability Calculator
              </h1>
              <p style={{ fontFamily: "'Poppins', Arial, sans-serif", fontSize: '15px', color: '#707070', lineHeight: 1.65 }}>
                Use the Affordability Calculator tab for the full experience — income, budget, and mortgage all together. Or switch to the Mortgage Calculator tab if you just need a quick mortgage estimate. Everything updates in real-time as you go. Save your scenario at any time and a copy will be sent to your email.
              </p>
            </div>
          )}

          {/* Calculator Sections */}
          <div className="space-y-12" style={!isAgent ? { paddingTop: '24px' } : undefined}>
            <CalculatorSections cs={cs} actionSlot={actionSlot} mode={mode} />
          </div>

        </div>
      </div>

      {/* YouTube Section — leads only */}
      <div className="bg-white border-t border-border">
        <YouTubeSection />
      </div>

      {/* Share Dialog */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-primary flex items-center gap-2">
              <Mail className="h-5 w-5 text-accent" />
              Email Scenario
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              Enter the email address of the person you'd like to share this scenario with. They'll receive a full breakdown and a link to get their own free access.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div>
              <Label htmlFor="share-email" className="text-sm font-semibold text-primary">Recipient Email</Label>
              <Input
                id="share-email"
                type="email"
                placeholder="friend@example.com"
                value={recipientEmail}
                onChange={e => setRecipientEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !isSending && handleShare()}
                className="mt-1.5 h-11 rounded-xl focus:border-accent focus:ring-accent/10"
              />
            </div>

            <div className="rounded-lg bg-muted/60 border border-border px-4 py-3 text-xs text-muted-foreground space-y-1">
              <p className="font-semibold text-primary text-sm">What they'll receive:</p>
              <p>• Full mortgage scenario breakdown (purchase price, down payment, monthly costs)</p>
              {cs.getCalculationData().grossHousehold > 0 && <p>• GDS/TDS qualification ratios</p>}
              <p>• A link to get their own free access to the calculator</p>
              <p>• Sent from <span className="font-medium">noreply@chamberlaingroup.ca</span></p>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => { setShareOpen(false); setRecipientEmail(''); }}
                className="flex-1 rounded-xl border border-border py-2.5 text-sm font-medium text-muted-foreground hover:text-primary hover:border-primary transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleShare}
                disabled={isSending || !recipientEmail.trim()}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-semibold text-primary shadow-md shadow-accent/20 hover:bg-accent/90 transition-all disabled:opacity-60"
              >
                {isSending ? (
                  <><div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />Sending...</>
                ) : (
                  <><Send className="h-4 w-4" />Send Email</>
                )}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
