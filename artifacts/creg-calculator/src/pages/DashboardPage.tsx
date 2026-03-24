import { useState, useCallback, useEffect, useRef } from 'react';
import { Search, X, User, Mail, Phone, Save, Send, CheckCheck, History, ChevronRight, AlertCircle, Home as HomeIcon, Calculator, ExternalLink } from 'lucide-react';
import { getToken } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Layout } from '@/components/Layout';
import { useCalculatorState } from '@/hooks/useCalculatorState';
import { CalculatorSections } from '@/components/CalculatorSections';
import { formatCurrency } from '@/lib/formatters';
import { cn } from '@/lib/utils';

type Mode = 'full' | 'mortgage';

const TABS: { id: Mode; label: string; icon: React.ReactNode; description: string }[] = [
  { id: 'full', label: 'Affordability Calculator', icon: <HomeIcon className="h-5 w-5" />, description: 'Income, budget, living costs & mortgage' },
  { id: 'mortgage', label: 'Mortgage Calculator', icon: <Calculator className="h-5 w-5" />, description: 'Purchase price, down payment, rates & amortization' },
];

interface FubContact {
  id: number;
  name: string;
  email: string;
  phone: string;
  assignedTo?: string;
  lender?: string;
}

interface SavedCalculation {
  id: number;
  createdAt: string;
  clientEmail: string | null;
  calculationData: {
    purchasePrice?: number;
    downPayment?: number;
    totalMonthlyCost?: number;
    netMonthly?: number;
  };
}

function authHeaders() {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function mortgageOnlyData(data: ReturnType<ReturnType<typeof useCalculatorState>['getCalculationData']>) {
  return {
    ...data,
    grossHousehold: 0,
    income1: 0,
    income2: 0,
    netMonthly: 0,
    effectiveTaxRate: undefined,
    hasIncome2: false,
    gds: 0,
    tds: 0,
    housingPercent: 0,
    budget: undefined,
    needsItems: [],
    wantsItems: [],
    savingsItems: [],
  };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const cs = useCalculatorState();

  const [mode, setMode] = useState<Mode>('full');

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FubContact[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<FubContact | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isEmailing, setIsEmailing] = useState(false);
  const [isBoth, setIsBoth] = useState(false);
  const [emailPrompt, setEmailPrompt] = useState('');
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>([]);
  const [fubError, setFubError] = useState<string | null>(null);

  useEffect(() => {
    fetchHistory();
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/calculations', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setSavedCalculations((data.calculations ?? []).slice().reverse());
      }
    } catch {}
  }, []);

  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setSearchResults([]); setFubError(null); return; }
    setIsSearching(true);
    setFubError(null);
    try {
      const res = await fetch(`/api/fub/search?q=${encodeURIComponent(q)}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.contacts ?? []);
        setDropdownOpen(true);
      } else {
        const errData = await res.json().catch(() => ({}));
        setFubError(errData.error ?? `FUB search failed (${res.status}). Check your API key or try again.`);
        setSearchResults([]);
      }
    } catch {
      setFubError('Could not reach Follow Up Boss. Please check your connection and try again.');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => doSearch(query), 300);
    return () => clearTimeout(timer);
  }, [query, doSearch]);

  const selectClient = (c: FubContact) => {
    setSelectedClient(c);
    setQuery(c.name || c.email);
    setDropdownOpen(false);
  };

  const clearClient = () => {
    setSelectedClient(null);
    setQuery('');
    setSearchResults([]);
  };

  const getCalcData = useCallback(() => {
    const data = cs.getCalculationData();
    return mode === 'mortgage' ? mortgageOnlyData(data) : data;
  }, [cs, mode]);

  const saveNote = useCallback(async (): Promise<number | null> => {
    const res = await fetch('/api/calculations', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        calculationData: getCalcData(),
        clientEmail: selectedClient?.email ?? undefined,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return data.calculationId as number;
    }
    return null;
  }, [getCalcData, selectedClient]);

  const sendEmail = useCallback(async (calcId: number, toEmail: string, ccEmail?: string) => {
    const res = await fetch('/api/calculations/email', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ calculationId: calcId, clientEmail: toEmail, ccEmail }),
    });
    return res.ok;
  }, []);

  const handleSaveNote = useCallback(async () => {
    setIsSavingNote(true);
    try {
      const id = await saveNote();
      if (id) {
        toast({ title: 'Saved to FUB', description: 'Calculation note pushed to Follow Up Boss.' });
        fetchHistory();
      } else {
        toast({ title: 'Error', description: 'Could not save. Please try again.', variant: 'destructive' });
      }
    } finally { setIsSavingNote(false); }
  }, [saveNote, toast, fetchHistory]);

  const handleEmail = useCallback(async () => {
    const toEmail = selectedClient?.email || emailPrompt;
    if (!toEmail) { setShowEmailInput(true); return; }
    setIsEmailing(true);
    try {
      const id = await saveNote();
      if (!id) throw new Error('save failed');
      const ok = await sendEmail(id, toEmail, selectedClient?.assignedTo || undefined);
      if (ok) {
        toast({ title: 'Email sent!', description: `Scenario emailed to ${toEmail}.` });
        fetchHistory();
      } else {
        toast({ title: 'Email failed', description: 'Could not send. Check SendGrid config.', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Something went wrong.', variant: 'destructive' });
    } finally { setIsEmailing(false); }
  }, [selectedClient, emailPrompt, saveNote, sendEmail, toast, fetchHistory]);

  const handleBoth = useCallback(async () => {
    const toEmail = selectedClient?.email || emailPrompt;
    if (!toEmail) { setShowEmailInput(true); return; }
    setIsBoth(true);
    try {
      const id = await saveNote();
      if (!id) throw new Error('save failed');
      const ok = await sendEmail(id, toEmail, selectedClient?.assignedTo || undefined);
      toast({
        title: ok ? 'Saved & emailed!' : 'Saved (email failed)',
        description: ok ? `Note pushed to FUB. Email sent to ${toEmail}.` : 'FUB note saved. Email delivery failed.',
        variant: ok ? 'default' : 'destructive',
      });
      fetchHistory();
    } catch {
      toast({ title: 'Error', description: 'Something went wrong.', variant: 'destructive' });
    } finally { setIsBoth(false); }
  }, [selectedClient, emailPrompt, saveNote, sendEmail, toast, fetchHistory]);

  const loadHistoryRow = (row: SavedCalculation) => {
    const d = row.calculationData as {
      purchasePrice?: number;
      downPayment?: number;
      interestRate?: number;
      amortization?: number;
      totalMonthlyCost?: number;
      netMonthly?: number;
    };
    if (d.purchasePrice) cs.setters.setPurchasePrice(d.purchasePrice);
    if (d.downPayment) cs.setters.setDownPayment(d.downPayment);
    if (d.interestRate) cs.setters.setInterestRate(d.interestRate);
    if (d.amortization) cs.setters.setAmortization(d.amortization);
    if (d.netMonthly) {
      cs.setters.setManualNet(d.netMonthly);
      cs.setters.setOverrideNet(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast({ title: 'Scenario loaded', description: 'Calculator pre-filled from saved data.' });
  };

  const emailLabel = mode === 'mortgage' ? 'Mortgage Summary' : 'Affordability Report';

  const clientBanner = selectedClient ? (
    <div className="rounded-2xl border-2 border-accent bg-accent/5 p-5 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground font-bold text-lg">
          {(selectedClient.name || selectedClient.email).charAt(0).toUpperCase()}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold text-primary text-lg">{selectedClient.name || '(No Name)'}</p>
            <a
              href={`https://app.followupboss.com/2/people/view/${selectedClient.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs font-medium text-accent hover:text-accent/80 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View in FUB
            </a>
          </div>
          <p className="text-sm text-muted-foreground">
            {selectedClient.email}{selectedClient.phone && ` · ${selectedClient.phone}`}
          </p>
          <p className="text-xs mt-0.5">
            {selectedClient.lender
              ? <span className="text-muted-foreground">Lender: <span className="font-medium text-primary">{selectedClient.lender}</span></span>
              : <span style={{ color: '#8e8e8e' }}>No lender assigned</span>
            }
          </p>
        </div>
      </div>
      <button onClick={clearClient} className="text-muted-foreground hover:text-destructive transition-colors ml-4">
        <X className="h-5 w-5" />
      </button>
    </div>
  ) : null;

  const agentActionBar = (
    <div className="flex flex-wrap gap-3 justify-center">
      {selectedClient ? (
        <>
          <button onClick={handleSaveNote} disabled={isSavingNote} className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90 transition-all disabled:opacity-70">
            {isSavingNote ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-4 w-4" />}
            Save Note to FUB
          </button>
          <button onClick={handleEmail} disabled={isEmailing} className="flex items-center gap-2 rounded-xl bg-accent px-6 py-3 font-semibold text-white hover:bg-accent/90 transition-all disabled:opacity-70">
            {isEmailing ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Mail className="h-4 w-4" />}
            Email {emailLabel} to {selectedClient.name || 'Client'}
          </button>
          <button onClick={handleBoth} disabled={isBoth} className="flex items-center gap-2 rounded-xl border-2 border-primary bg-white px-6 py-3 font-semibold text-primary hover:bg-muted transition-all disabled:opacity-70">
            {isBoth ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" /> : <CheckCheck className="h-4 w-4" />}
            Save Note + Email {emailLabel}
          </button>
        </>
      ) : (
        <>
          <button onClick={handleSaveNote} disabled={isSavingNote} className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90 transition-all disabled:opacity-70">
            {isSavingNote ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-4 w-4" />}
            Save
          </button>
          <button
            onClick={() => { if (!showEmailInput) { setShowEmailInput(true); } else { handleEmail(); } }}
            disabled={isEmailing}
            className="flex items-center gap-2 rounded-xl bg-accent px-6 py-3 font-semibold text-white hover:bg-accent/90 transition-all disabled:opacity-70"
          >
            {isEmailing ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Send className="h-4 w-4" />}
            Email {emailLabel} to...
          </button>
        </>
      )}

      {showEmailInput && !selectedClient && (
        <div className="w-full flex gap-2 mt-2">
          <input
            type="email"
            value={emailPrompt}
            onChange={e => setEmailPrompt(e.target.value)}
            placeholder="client@email.com"
            className="flex-1 rounded-xl border border-border px-4 py-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/10"
          />
          <button onClick={handleEmail} className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent/90 transition-all">
            Send
          </button>
          <button onClick={() => { setShowEmailInput(false); setEmailPrompt(''); }} className="rounded-xl border border-border px-4 py-3 text-sm text-muted-foreground hover:bg-muted transition-all">
            Cancel
          </button>
        </div>
      )}
    </div>
  );

  return (
    <Layout>
      <div className="bg-muted py-8 pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">

          {/* =========================================================== */}
          {/* MODE TABS                                                    */}
          {/* =========================================================== */}
          <div>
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
              {mode === 'mortgage' && <span className="ml-2 font-medium text-accent">· Emails will send a Mortgage Summary only</span>}
              {mode === 'full' && <span className="ml-2 font-medium text-accent">· Emails will send the full Affordability Report</span>}
            </p>
          </div>

          {/* =========================================================== */}
          {/* CLIENT SELECTOR                                              */}
          {/* =========================================================== */}
          <section>
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-primary">CREG Follow Up Boss Client Selector</h2>
                  <p className="text-sm text-muted">Search below to find the name of the lead in Follow Up Boss</p>
                </div>
              </div>
              {selectedClient && (
                <button onClick={clearClient} className="flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 text-sm text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-all">
                  <X className="h-3.5 w-3.5" /> Quick Calc (no client)
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm" ref={searchRef}>
              {!selectedClient ? (
                <div className="relative">
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        placeholder="Search by name, email, or phone..."
                        className="w-full rounded-xl border border-border pl-11 pr-4 py-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/10"
                      />
                      {isSearching && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                      )}
                    </div>
                    <button
                      onClick={clearClient}
                      className="rounded-xl border border-border bg-muted px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-white transition-all"
                    >
                      Quick Calc
                    </button>
                  </div>

                  {dropdownOpen && searchResults.length > 0 && (
                    <div className="absolute z-50 mt-2 w-full rounded-xl border border-border bg-white shadow-xl overflow-hidden">
                      {searchResults.map(c => (
                        <button
                          key={c.id}
                          onClick={() => selectClient(c)}
                          className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-muted/60 transition-colors border-b border-border last:border-0"
                        >
                          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent font-bold">
                            {(c.name || c.email).charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-primary truncate">{c.name || '(No Name)'}</p>
                            <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                              {c.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{c.email}</span>}
                              {c.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span>}
                            </div>
                          </div>
                          <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  {!isSearching && query.trim().length >= 2 && searchResults.length === 0 && !fubError && dropdownOpen && (
                    <div className="absolute z-50 mt-2 w-full rounded-xl border border-border bg-white shadow-xl px-5 py-4 text-sm text-muted-foreground">
                      No clients found in Follow Up Boss
                    </div>
                  )}

                  {fubError && (
                    <div className="absolute z-50 mt-2 w-full rounded-xl border border-[#dc3545]/30 bg-[#dc3545]/5 px-5 py-4 text-sm text-[#dc3545] flex items-start gap-2 shadow-xl">
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <span>{fubError}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground font-bold text-lg">
                      {(selectedClient.name || selectedClient.email).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-primary">{selectedClient.name || '(No Name)'}</p>
                        <a
                          href={`https://app.followupboss.com/2/people/view/${selectedClient.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs font-medium text-accent hover:text-accent/80 transition-colors"
                        >
                          <ExternalLink className="h-3 w-3" />
                          View in FUB
                        </a>
                      </div>
                      <div className="flex gap-3 text-sm text-muted-foreground">
                        {selectedClient.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{selectedClient.email}</span>}
                        {selectedClient.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{selectedClient.phone}</span>}
                      </div>
                      <p className="text-xs mt-0.5">
                        {selectedClient.lender
                          ? <span className="text-muted-foreground">Lender: <span className="font-medium text-primary">{selectedClient.lender}</span></span>
                          : <span style={{ color: '#8e8e8e' }}>No lender assigned</span>
                        }
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success flex-shrink-0">Selected</span>
                </div>
              )}
            </div>
          </section>

          {/* =========================================================== */}
          {/* CALCULATOR                                                   */}
          {/* =========================================================== */}
          <CalculatorSections cs={cs} actionSlot={agentActionBar} clientBanner={clientBanner} mode={mode} />

          {/* =========================================================== */}
          {/* CLIENT HISTORY                                               */}
          {/* =========================================================== */}
          <section>
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white">
                <History className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold text-primary">
                Saved Calculations {user?.userType === 'admin' ? '— All Clients' : '— My Clients'}
              </h2>
            </div>

            <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
              {savedCalculations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                  <History className="h-10 w-10 mb-3 opacity-30" />
                  <p className="font-medium">No saved calculations yet</p>
                  <p className="text-sm mt-1">Save a scenario above to see it here</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted text-muted-foreground text-xs uppercase">
                      <tr>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Client Email</th>
                        <th className="px-6 py-4">Purchase Price</th>
                        <th className="px-6 py-4">Down Payment</th>
                        <th className="px-6 py-4">Monthly Cost</th>
                        <th className="px-6 py-4 text-right">Load</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {savedCalculations.map(row => {
                        const d = row.calculationData;
                        return (
                          <tr
                            key={row.id}
                            className={cn(
                              "hover:bg-muted/50 transition-colors",
                              selectedClient?.email && row.clientEmail === selectedClient.email && "bg-accent/5"
                            )}
                          >
                            <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">
                              {new Date(row.createdAt).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </td>
                            <td className="px-6 py-4">
                              {row.clientEmail ? (
                                <span className="flex items-center gap-1.5">
                                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                                  {row.clientEmail}
                                </span>
                              ) : (
                                <span className="text-muted-foreground italic">Quick Calc</span>
                              )}
                            </td>
                            <td className="px-6 py-4 font-medium text-primary">{formatCurrency(d.purchasePrice ?? 0)}</td>
                            <td className="px-6 py-4">{formatCurrency(d.downPayment ?? 0)}</td>
                            <td className="px-6 py-4 font-semibold">{formatCurrency(d.totalMonthlyCost ?? 0)}</td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => loadHistoryRow(row)}
                                className="rounded-lg bg-muted border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:bg-white hover:border-accent transition-all"
                              >
                                Load
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

        </div>
      </div>
    </Layout>
  );
}
