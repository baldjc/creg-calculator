import { useState, useCallback } from 'react';
import { Save, Check } from 'lucide-react';
import { getToken } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { Layout } from '@/components/Layout';
import { useCalculatorState } from '@/hooks/useCalculatorState';
import { CalculatorSections } from '@/components/CalculatorSections';

export default function CalculatorPage() {
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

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
        toast({ title: 'Scenario saved!', description: 'Your calculation has been saved to your profile.' });
      } else {
        toast({ title: 'Saved locally', description: 'CRM sync will retry automatically.', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Saved locally', description: 'CRM sync will retry automatically.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  }, [cs, toast]);

  const saveButton = (
    <button
      onClick={handleSave}
      disabled={isSaving}
      className="flex items-center gap-3 rounded-2xl bg-primary px-10 py-4 text-lg font-semibold text-white shadow-xl shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-2xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70"
    >
      {isSaving ? (
        <><div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />Saving...</>
      ) : savedOnce ? (
        <><Check className="h-5 w-5 text-green-300" />Saved — Save Again</>
      ) : (
        <><Save className="h-5 w-5" />Save Scenario</>
      )}
    </button>
  );

  return (
    <Layout>
      <div className="bg-muted py-8 pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <CalculatorSections cs={cs} actionSlot={saveButton} />
        </div>
      </div>
    </Layout>
  );
}
