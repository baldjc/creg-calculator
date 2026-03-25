import { useEffect } from 'react';
import { useLocation } from 'wouter';
import cregGLogo from '@/assets/creg-g-logo.png';

export default function ThankYouPage() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => {
      setLocation('/calculator');
    }, 2000);
    return () => clearTimeout(timer);
  }, [setLocation]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#222] px-4 text-center">
      <img src={cregGLogo} alt="CREG" className="mb-8 h-14 w-14 block" />
      <h1 className="font-display text-3xl font-bold text-white">You're all set!</h1>
      <p className="mt-3 text-[#8e8e8e]">Loading your calculator…</p>
      <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#05c3f9] animate-[grow_2s_linear_forwards]" />
      </div>
      <style>{`@keyframes grow { from { width: 0% } to { width: 100% } }`}</style>
    </div>
  );
}
