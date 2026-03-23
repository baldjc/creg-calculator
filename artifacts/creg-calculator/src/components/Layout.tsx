import { Link, useLocation } from 'wouter';
import { Building2, LogOut } from 'lucide-react';
import { logout } from '@/lib/auth';

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const isCalculator = location === '/calculator';

  const handleSignOut = async (e: React.MouseEvent) => {
    e.preventDefault();
    await logout();
    setLocation('/');
  };

  return (
    <div className="min-h-screen bg-muted font-sans flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-primary shadow-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2 text-primary-foreground transition-opacity hover:opacity-80">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-accent text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight">CREG</span>
          </Link>
          
          <div className="flex items-center gap-6">
            <span className="hidden text-sm font-medium text-white/70 sm:inline-block">
              Real Broker
            </span>
            {isCalculator && (
              <button onClick={handleSignOut} className="flex items-center gap-2 text-sm text-white/80 hover:text-white transition-colors">
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Chamberlain Real Estate Group. All rights reserved.
          </p>
          <p className="mt-2 text-xs text-muted-foreground/70">
            Powered by Chamberlain Real Estate Group
          </p>
        </div>
      </footer>
    </div>
  );
}
