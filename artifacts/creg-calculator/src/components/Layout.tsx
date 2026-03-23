import { Link, useLocation } from 'wouter';
import { LogOut } from 'lucide-react';
import { logout } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import cregLogo from '@/assets/creg-navbar-logo.png';
import cregIcon from '@/assets/cg-logo-dark-icon.png';

export function Layout({ children }: { children: React.ReactNode }) {
  const [, setLocation] = useLocation();
  const { user, setUser } = useAuth();
  const isAgent = user?.userType === 'agent' || user?.userType === 'admin';

  const handleSignOut = async (e: React.MouseEvent) => {
    e.preventDefault();
    await logout();
    setUser(null);
    setLocation('/');
  };

  return (
    <div className="min-h-screen bg-muted font-sans flex flex-col">
      <header className="sticky top-0 w-full border-b border-white/10 bg-primary" style={{ zIndex: 1000, boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href={isAgent ? '/dashboard' : '/'} className="flex items-center transition-opacity hover:opacity-80">
            <img src={cregLogo} alt="Chamberlain Real Estate Group" className="hidden sm:block h-9 w-auto" />
            <img src={cregIcon} alt="Chamberlain Real Estate Group" className="block sm:hidden h-9 w-9 object-contain" />
          </Link>

          <div className="flex items-center gap-3">
            {user && (
              <>
                {isAgent && (
                  <span className="hidden text-sm font-medium text-white/70 sm:inline-block">
                    {user.firstName ? `${user.firstName} ${user.lastName ?? ''}`.trim() : user.email}
                  </span>
                )}
                <button onClick={handleSignOut} className="flex items-center gap-2 text-sm text-white/80 hover:text-white transition-colors">
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            )}

            {!user && (
              <span className="hidden text-sm font-medium text-white/70 sm:inline-block">
                Real Broker
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {children}
      </main>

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
