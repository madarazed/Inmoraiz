import React, { useEffect, useState } from 'react';
import { Route, Routes, BrowserRouter as Router, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Lenis from 'lenis';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext.jsx';
import { LanguageProvider } from '@/contexts/LanguageContext.jsx';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext.jsx';
import ScrollToTop from '@/components/ScrollToTop.jsx';
import ProtectedRoute from '@/components/ProtectedRoute.jsx';
import Preloader from '@/components/Preloader.jsx';
import SpaceBackdrop from '@/components/SpaceBackdrop.jsx';
import Header from '@/components/Header.jsx';
import Footer from '@/components/Footer.jsx';
import HomePage from '@/pages/HomePage.jsx';
import LoginPage from '@/pages/LoginPage.jsx';
import SignupPage from '@/pages/SignupPage.jsx';
import PropertyCatalogPage from '@/pages/PropertyCatalogPage.jsx';
import PropertyDetailPage from '@/pages/PropertyDetailPage.jsx';
import PublishPropertyPage from '@/pages/PublishPropertyPage.jsx';
import UserDashboardPage from '@/pages/UserDashboardPage.jsx';
import SellerDashboardPage from '@/pages/SellerDashboardPage.jsx';
import AdminDashboardPage from '@/pages/AdminDashboardPage.jsx';
import PaymentSuccessPage from '@/pages/PaymentSuccessPage.jsx';
import PaymentCancelPage from '@/pages/PaymentCancelPage.jsx';
import PrivacyPage from '@/pages/PrivacyPage.jsx';
import TermsPage from '@/pages/TermsPage.jsx';
import NotFoundPage from '@/pages/NotFoundPage.jsx';

const AppShell = ({ preloaderActive }) => {
  const location = useLocation();
  const { isLight } = useTheme();
  const isHome = location.pathname === '/';

  return (
    <div
      className={`relative flex flex-col min-h-screen text-foreground transition-colors duration-300 ${
        isLight && !isHome ? 'bg-background' : 'bg-transparent'
      }`}
    >
      <SpaceBackdrop hidden={isLight && !isHome} />
      <Header />
      <main className={`relative z-10 flex-1 ${isHome ? '' : 'pt-[74px]'}`}>
        <Routes>
          <Route path="/" element={<HomePage preloaderActive={preloaderActive} />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/catalog" element={<PropertyCatalogPage />} />
          <Route path="/property/:id" element={<PropertyDetailPage />} />
          <Route
            path="/publish"
            element={
              <ProtectedRoute>
                <PublishPropertyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/edit/:id"
            element={
              <ProtectedRoute>
                <PublishPropertyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <UserDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller"
            element={
              <ProtectedRoute allowedRoles={['seller', 'admin', 'superadmin']}>
                <SellerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="/success" element={<PaymentSuccessPage />} />
          <Route path="/cancel" element={<PaymentCancelPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
};

function App() {
  const [showPreloader, setShowPreloader] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowPreloader(false);
    }, 850);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  return (
    <Router>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <ScrollToTop />
            <AnimatePresence mode="wait">
              {showPreloader && <Preloader onDismiss={() => setShowPreloader(false)} />}
            </AnimatePresence>
            <AppShell preloaderActive={showPreloader} />
            <Toaster />
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
