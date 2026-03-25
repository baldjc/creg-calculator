import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import LandingPage from "@/pages/LandingPage";
import CalculatorPage from "@/pages/CalculatorPage";
import DashboardPage from "@/pages/DashboardPage";
import PrivacyPage from "@/pages/PrivacyPage";
import ThankYouPage from "@/pages/ThankYouPage";
import NotFound from "@/pages/not-found";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";

const queryClient = new QueryClient();

function ProtectedRoute({ children, allowedTypes }: { children: React.ReactNode; allowedTypes?: string[] }) {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (loading) return;
    if (!user) { setLocation("/"); return; }
    if (allowedTypes && !allowedTypes.includes(user.userType)) {
      setLocation(user.userType === "lead" ? "/calculator" : "/dashboard");
    }
  }, [user, loading, allowedTypes, setLocation]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;
  if (allowedTypes && !allowedTypes.includes(user.userType)) return null;
  return <>{children}</>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (loading) return;
    if (user?.userType === "agent" || user?.userType === "admin") {
      setLocation("/dashboard");
    }
  }, [user, loading, setLocation]);

  return <LandingPage />;
}

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [location]);
  return null;
}

function Router() {
  return (
    <>
    <ScrollToTop />
    <Switch>
      <Route path="/" component={RootRedirect} />
      <Route path="/calculator">
        <ProtectedRoute>
          <CalculatorPage />
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard">
        <ProtectedRoute allowedTypes={["agent", "admin"]}>
          <DashboardPage />
        </ProtectedRoute>
      </Route>
      <Route path="/thank-you" component={ThankYouPage} />
      <Route path="/privacy" component={PrivacyPage} />
      <Route component={NotFound} />
    </Switch>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
