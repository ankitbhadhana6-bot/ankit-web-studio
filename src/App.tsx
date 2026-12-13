/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { ContactSection } from './components/ContactSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { PortfolioSection } from './components/PortfolioSection';
import { PricingSection } from './components/PricingSection';
import { ServicesSection } from './components/ServicesSection';
import { TestimonialsAndFAQ } from './components/TestimonialsAndFAQ';
import { WhatsAppFloat } from './components/WhatsAppFloat';
import { WhyChooseAndProcess } from './components/WhyChooseAndProcess';
import type { BudgetBracket } from './config/agencyConfig';
import { useAgencyData } from './hooks/useAgencyData';
import { auth, BOOTSTRAPPED_ADMIN_EMAILS, db, googleProvider } from './lib/firebase';

type AppRoute = 'home' | 'admin-login' | 'admin-dashboard';

const SERVER_SESSION_STORAGE_KEY = 'aws_admin_server_session';

function resolveRoute(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path === '/admin/dashboard' || hash === '#/admin/dashboard') {
    return 'admin-dashboard';
  }
  if (path === '/admin' || hash === '#/admin') {
    return 'admin-login';
  }
  return 'home';
}

function loadStoredServerToken(): { token: string; email: string } | null {
  try {
    const raw =
      localStorage.getItem(SERVER_SESSION_STORAGE_KEY) ||
      sessionStorage.getItem(SERVER_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; email?: string };
    if (parsed.token && parsed.email) {
      return { token: parsed.token, email: parsed.email };
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const { services, portfolio, pricing, websiteContent, refreshCatalog } =
    useAgencyData();

  const [route, setRoute] = useState<AppRoute>(() => resolveRoute());
  const [authReady, setAuthReady] = useState(false);
  const [serverSessionReady, setServerSessionReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [serverSession, setServerSession] = useState<{
    token: string;
    email: string;
  } | null>(null);

  const [preselectedWebsiteType, setPreselectedWebsiteType] = useState<
    string | undefined
  >(undefined);
  const [preselectedBudget, setPreselectedBudget] = useState<
    BudgetBracket | undefined
  >(undefined);

  useEffect(() => {
    const onLocationChange = () => setRoute(resolveRoute());
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  // Rehydrate & verify stored server session token on page refresh
  useEffect(() => {
    const stored = loadStoredServerToken();
    if (!stored) {
      setServerSessionReady(true);
      return;
    }
    fetch('/api/admin/session', {
      headers: { Authorization: `Bearer ${stored.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; email?: string } | null) => {
        if (data?.authenticated && data.email) {
          setServerSession({ token: stored.token, email: data.email });
        } else {
          localStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
          sessionStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
        }
      })
      .catch(() => undefined)
      .finally(() => setServerSessionReady(true));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }
      try {
        const emailLower = (user.email || '').toLowerCase();
        if (
          user.emailVerified &&
          BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower)
        ) {
          setIsFirebaseAdmin(true);
        } else if (user.emailVerified) {
          const snap = await getDoc(doc(db, 'admins', user.uid));
          setIsFirebaseAdmin(snap.exists());
        } else {
          setIsFirebaseAdmin(false);
        }
      } catch {
        setIsFirebaseAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const navigateTo = useCallback((nextRoute: AppRoute) => {
    const targetPath =
      nextRoute === 'admin-dashboard'
        ? '/admin/dashboard'
        : nextRoute === 'admin-login'
          ? '/admin'
          : '/';
    window.history.pushState({}, '', targetPath);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    if (typeof document === 'undefined') return;
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleRequestQuote = useCallback(
    (websiteType: string, budget?: BudgetBracket) => {
      setPreselectedWebsiteType(websiteType);
      if (budget) {
        setPreselectedBudget(budget);
      }
      scrollToSection('contact');
    },
    [scrollToSection]
  );

  const sessionFullyReady = authReady && serverSessionReady;
  const isAuthenticatedAdmin =
    isFirebaseAdmin || Boolean(serverSession?.token);

  // Automatic redirect protection on /admin and /admin/dashboard
  useEffect(() => {
    if (!sessionFullyReady) return;
    if (route === 'admin-dashboard' && !isAuthenticatedAdmin) {
      navigateTo('admin-login');
    } else if (route === 'admin-login' && isAuthenticatedAdmin) {
      navigateTo('admin-dashboard');
    }
  }, [isAuthenticatedAdmin, navigateTo, route, sessionFullyReady]);

  const handleServerSessionToken = useCallback(
    (token: string, email: string, rememberMe: boolean) => {
      setServerSession({ token, email });
      try {
        localStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
        sessionStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
        const payload = JSON.stringify({ token, email });
        if (rememberMe) {
          localStorage.setItem(SERVER_SESSION_STORAGE_KEY, payload);
        } else {
          sessionStorage.setItem(SERVER_SESSION_STORAGE_KEY, payload);
        }
      } catch {
        // Ignore storage error
      }
    },
    []
  );

  const handleConnectFirebaseGoogle = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const emailLower = (cred.user.email || '').toLowerCase();
      let authorized =
        cred.user.emailVerified &&
        BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower);
      if (!authorized && cred.user.emailVerified) {
        const snap = await getDoc(doc(db, 'admins', cred.user.uid));
        authorized = snap.exists();
      }
      if (!authorized) {
        await signOut(auth);
        return {
          ok: false,
          error: 'Selected Google account is not an authorized administrator.',
        };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google authentication failed.',
      };
    }
  }, []);

  const handleLogout = useCallback(async () => {
    setServerSession(null);
    try {
      localStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SERVER_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    if (firebaseUser) {
      await signOut(auth);
    }
    navigateTo('admin-login');
  }, [firebaseUser, navigateTo]);

  if (route === 'admin-login') {
    return (
      <ErrorBoundary>
        <AdminLogin
          onSuccessRedirect={() => navigateTo('admin-dashboard')}
          onBackToSite={() => navigateTo('home')}
          onServerSessionToken={handleServerSessionToken}
        />
      </ErrorBoundary>
    );
  }

  if (route === 'admin-dashboard') {
    if (!sessionFullyReady) {
      return (
        <div className="min-h-screen bg-[#05070C] text-[#F8FAFC] flex items-center justify-center">
          <p className="text-sm text-[#94A3B8]">Verifying admin session...</p>
        </div>
      );
    }
    if (!isAuthenticatedAdmin) {
      return null;
    }
    return (
      <ErrorBoundary>
        <AdminDashboard
          adminEmail={
            firebaseUser?.email ||
            serverSession?.email ||
            'Admin'
          }
          hasFirebaseSession={isFirebaseAdmin}
          serverSessionToken={serverSession?.token || null}
          onConnectFirebaseGoogle={handleConnectFirebaseGoogle}
          services={services}
          portfolio={portfolio}
          pricing={pricing}
          websiteContent={websiteContent}
          onRefreshPublicCatalog={refreshCatalog}
          onBackToSite={() => navigateTo('home')}
          onLogout={handleLogout}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#05070C] text-[#F8FAFC]">
        <Navbar
          onNavigateSection={scrollToSection}
          onOpenAdmin={() => navigateTo('admin-login')}
        />
        <main>
          <HeroSection
            websiteContent={websiteContent}
            onStartProject={() => scrollToSection('contact')}
            onExploreWork={() => scrollToSection('portfolio')}
          />
          <AboutSection websiteContent={websiteContent} />
          <ServicesSection
            services={services}
            whatsappNumber={websiteContent.whatsappNumber}
            onRequestQuote={(serviceTitle) => handleRequestQuote(serviceTitle)}
          />
          <PortfolioSection
            projects={portfolio}
            onStartSimilar={(websiteType) => handleRequestQuote(websiteType)}
          />
          <PricingSection
            packages={pricing}
            whatsappNumber={websiteContent.whatsappNumber}
            onSelectPackage={(pkgName, budget) =>
              handleRequestQuote(pkgName, budget)
            }
          />
          <WhyChooseAndProcess />
          <TestimonialsAndFAQ
            testimonials={websiteContent.testimonials}
            faqs={websiteContent.faqs}
            onStartProject={() => scrollToSection('contact')}
          />
          <ContactSection
            services={services}
            websiteContent={websiteContent}
            preselectedWebsiteType={preselectedWebsiteType}
            preselectedBudget={preselectedBudget}
          />
        </main>
        <Footer
          services={services}
          websiteContent={websiteContent}
          onNavigateSection={scrollToSection}
          onOpenAdmin={() => navigateTo('admin-login')}
        />
        <WhatsAppFloat whatsappNumber={websiteContent.whatsappNumber} />
      </div>
    </ErrorBoundary>
  );
}
