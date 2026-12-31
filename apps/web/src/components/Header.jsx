import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, User, LogOut, LogIn, Globe, Plus, Instagram, Shield, Sun, Moon, Briefcase } from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon.jsx';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { buildWhatsAppLink, INSTAGRAM_URL } from '@/lib/paymentsConfig.js';
import BrandLogo from '@/components/BrandLogo.jsx';
import { Button } from '@/components/ui/button';

const LanguageSwitcher = ({ language, setLanguage, idPrefix = 'desktop', useLightSurface = false, className = '' }) => (
  <div
    className={`relative flex items-center gap-0.5 rounded-full border p-1 ${
      useLightSurface
        ? 'bg-white/95 backdrop-blur-md border-slate-200/90 shadow-md'
        : 'bg-[#0f1b2e]/85 backdrop-blur-md border-cyan-300/25 shadow-md'
    } ${className}`}
    role="group"
    aria-label="Language / Idioma"
  >
    <Globe className={`w-3.5 h-3.5 ml-1.5 mr-1 shrink-0 ${useLightSurface ? 'text-[#0878CE]' : 'text-cyan-300'}`} />
    {['es', 'en', 'it'].map((code) => {
      const active = language === code;
      return (
        <button
          key={code}
          type="button"
          onClick={() => setLanguage(code)}
          className={`relative z-10 px-2.5 py-1 rounded-full text-xs font-bold uppercase transition-colors ${active
              ? useLightSurface
                ? 'text-white'
                : 'text-slate-950'
              : useLightSurface
                ? 'text-[#073B70]/75 hover:text-[#073B70]'
                : 'text-slate-100 hover:text-white'
            }`}
          aria-pressed={active}
        >
          {active && (
            <motion.span
              layoutId={`header-lang-pill-${idPrefix}`}
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              className={`absolute inset-0 rounded-full shadow-sm -z-10 ${useLightSurface
                  ? 'bg-gradient-to-r from-[#073B70] to-[#0878CE]'
                  : 'bg-gradient-to-r from-cyan-400 to-amber-300'
                }`}
            />
          )}
          {code.toUpperCase()}
        </button>
      );
    })}
  </div>
);

const ThemeToggleButton = ({ isLight, toggleTheme, useLightSurface, t, showLabel = false }) => (
  <motion.button
    type="button"
    onClick={toggleTheme}
    whileHover={{ scale: 1.05 }}
    whileTap={{ scale: 0.92 }}
    aria-label={isLight ? t('nav.themeDark') : t('nav.themeLight')}
    title={isLight ? t('nav.themeDark') : t('nav.themeLight')}
    className={`inline-flex items-center justify-center gap-1.5 rounded-full border transition-all ${
      showLabel ? 'px-3.5 py-1.5 text-xs font-bold' : 'w-9 h-9'
    } ${
      useLightSurface
        ? 'bg-white/95 backdrop-blur-md border-slate-200/90 text-[#073B70] hover:bg-slate-100 shadow-md'
        : 'bg-[#0f1b2e]/85 backdrop-blur-md border-cyan-300/25 text-amber-300 hover:bg-[#162640] hover:border-cyan-300/50 shadow-md'
    }`}
  >
    {isLight ? (
      <Moon className={`w-4 h-4 ${useLightSurface ? 'text-[#073B70]' : 'text-cyan-300'}`} />
    ) : (
      <Sun className="w-4 h-4 text-amber-300" />
    )}
    {showLabel && <span>{isLight ? t('nav.themeDark') : t('nav.themeLight')}</span>}
  </motion.button>
);

const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, currentUser, logout, isAdmin, isSeller } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { isLight, toggleTheme } = useTheme();
  const useLightSurface = isLight;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.buy'), path: '/catalog?listing=venta' },
    { name: t('nav.rent'), path: '/catalog?listing=arriendo' },
    ...(isAuthenticated
      ? [
          { name: t('nav.myProperties'), path: '/dashboard?tab=properties' },
          { name: t('nav.myReservations'), path: '/dashboard?tab=reservations' },
        ]
      : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileMenuOpen(false);
  };

  const isActive = (path) => {
    const [pathname, search] = path.split('?');
    if (search) {
      return location.pathname === pathname && location.search === `?${search}`;
    }
    return location.pathname === pathname && !location.search;
  };

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${scrolled ? 'pt-3 px-3 sm:px-6 pointer-events-none' : 'pt-0 px-0'
          }`}
      >
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className={`mx-auto pointer-events-auto transition-colors duration-300 ${
            scrolled
              ? useLightSurface
                ? 'max-w-5xl rounded-full bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_14px_38px_-12px_rgba(7,59,112,0.18)] px-4 sm:px-5'
                : 'max-w-5xl rounded-full bg-[#0c1627]/90 backdrop-blur-md border border-cyan-300/30 shadow-[0_16px_44px_-12px_rgba(34,211,238,0.28)] px-4 sm:px-5'
              : 'max-w-full bg-transparent border-0 shadow-none px-4 sm:px-8'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-3 transition-[height] duration-300 ${
              scrolled ? 'h-[58px]' : 'h-[72px] max-w-[1600px] mx-auto'
            }`}
          >
            <Link
              to="/"
              className={`flex items-center gap-2 shrink-0 group transition-all duration-200 hover:scale-[1.03] ${
                !scrolled
                  ? useLightSurface
                    ? 'px-3 py-1 rounded-full bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-md'
                    : 'px-3 py-1 rounded-full bg-[#0f1b2e]/85 backdrop-blur-md border border-cyan-300/25 shadow-md'
                  : ''
              }`}
              aria-label="Inmoraiz"
            >
              <BrandLogo variant={useLightSurface ? 'light' : 'dark'} size={scrolled ? 30 : 34} />
            </Link>

            <nav
              className={`hidden lg:flex items-center gap-1 rounded-full p-1 transition-colors ${
                useLightSurface
                  ? scrolled
                    ? 'bg-slate-100/90 border border-slate-200/90'
                    : 'bg-white/95 border border-slate-200/90 backdrop-blur-md shadow-md'
                  : scrolled
                    ? 'bg-white/[0.06] border border-cyan-300/20'
                    : 'bg-[#0f1b2e]/85 border border-cyan-300/25 backdrop-blur-md shadow-md'
              }`}
              aria-label="Principal"
            >
              {navLinks.map((link) => {
                const active = isActive(link.path);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`relative z-10 px-3.5 py-1.5 rounded-full text-sm font-semibold transition-colors duration-200 ${active
                        ? useLightSurface
                          ? 'text-white'
                          : 'text-cyan-200'
                        : useLightSurface
                          ? 'text-[#073B70]/80 hover:text-[#073B70]'
                          : 'text-slate-100 hover:text-white'
                      }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="header-nav-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className={`absolute inset-0 rounded-full -z-10 ${useLightSurface
                            ? 'bg-gradient-to-r from-[#073B70] to-[#0878CE] shadow-sm'
                            : 'bg-cyan-400/20 border border-cyan-300/45 shadow-[0_0_18px_rgba(34,211,238,0.28)]'
                          }`}
                      />
                    )}
                    {link.name}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden lg:flex items-center gap-2">
              <ThemeToggleButton
                isLight={isLight}
                toggleTheme={toggleTheme}
                useLightSurface={useLightSurface}
                t={t}
              />
              <LanguageSwitcher
                language={language}
                setLanguage={setLanguage}
                idPrefix="desktop"
                useLightSurface={useLightSurface}
              />
              <Link to="/publish">
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Button
                    size="sm"
                    className={`group relative overflow-hidden rounded-full font-extrabold gap-1.5 px-4 h-9 hover:brightness-110 ${useLightSurface
                        ? 'bg-[#27A719] hover:bg-[#17780E] text-white shadow-sm'
                        : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-300 text-slate-950 shadow-[0_6px_22px_-6px_rgba(34,211,238,0.6)]'
                      }`}
                  >
                    <span
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent group-hover:translate-x-full transition-transform duration-700"
                      aria-hidden="true"
                    />
                    <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
                    <span>{t('nav.publishShort')}</span>
                  </Button>
                </motion.div>
              </Link>
              {!isAuthenticated ? (
                <Link to="/login">
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`rounded-full font-semibold h-9 px-4 gap-1.5 transition-all duration-200 ${useLightSurface
                          ? 'border-slate-200/90 bg-white/95 text-[#073B70] hover:bg-slate-100 shadow-md'
                          : 'border-cyan-300/25 bg-[#0f1b2e]/85 backdrop-blur-md text-white hover:bg-[#162640] hover:border-cyan-300/55 shadow-md'
                        }`}
                    >
                      <LogIn className={`w-3.5 h-3.5 ${useLightSurface ? 'text-[#0878CE]' : 'text-cyan-300'}`} />
                      {t('nav.login')}
                    </Button>
                  </motion.div>
                </Link>
              ) : (
                <>
                  {isAdmin && (
                    <Link to="/admin">
                      <Button
                        variant="outline"
                        size="sm"
                        className={`rounded-full font-semibold h-9 gap-1.5 transition-all ${useLightSurface
                            ? 'border-amber-500/40 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-amber-400/35 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
                          }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {t('nav.admin')}
                      </Button>
                    </Link>
                  )}
                  {isSeller && (
                    <Link to="/seller">
                      <Button
                        variant="outline"
                        size="sm"
                        className={`rounded-full font-semibold h-9 gap-1.5 transition-all ${useLightSurface
                            ? 'border-cyan-500/40 bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                            : 'border-cyan-400/35 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400/20'
                          }`}
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        {t('nav.sellerPanel')}
                      </Button>
                    </Link>
                  )}
                  <Link to="/dashboard">
                    <Button
                      variant="outline"
                      size="sm"
                      className={`rounded-full h-9 gap-1.5 max-w-[160px] ${useLightSurface
                          ? 'border-slate-300 bg-white text-[#073B70] hover:bg-slate-100'
                          : 'border-white/20 bg-white/[0.05] text-white hover:border-cyan-400/40'
                        }`}
                    >
                      <User className={`w-4 h-4 shrink-0 ${useLightSurface ? 'text-[#0878CE]' : 'text-cyan-400'}`} />
                      <span className="truncate">{currentUser?.name || currentUser?.email}</span>
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleLogout}
                    aria-label={t('nav.logout')}
                    title={t('nav.logout')}
                    className={`rounded-full h-9 w-9 transition-colors ${useLightSurface
                        ? 'text-slate-600 hover:bg-red-50 hover:text-red-600'
                        : 'text-slate-300 hover:bg-red-500/15 hover:text-red-400'
                      }`}
                  >
                    <LogOut className="w-4 h-4" />
                  </Button>
                </>
              )}
            </div>

            <div className="lg:hidden flex items-center gap-2">
              <ThemeToggleButton
                isLight={isLight}
                toggleTheme={toggleTheme}
                useLightSurface={useLightSurface}
                t={t}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className={`p-2 rounded-full border transition-colors ${
                  useLightSurface
                    ? 'border-slate-200/90 bg-white/95 backdrop-blur-md shadow-md hover:bg-slate-100 text-[#073B70]'
                    : 'border-cyan-300/25 bg-[#0f1b2e]/85 backdrop-blur-md shadow-md hover:bg-[#162640] text-white'
                }`}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </motion.div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className={`lg:hidden mt-2 mx-auto max-w-5xl rounded-2xl border backdrop-blur-xl shadow-2xl pointer-events-auto ${isLight
                  ? 'border-slate-200 bg-white/95 text-[#073B70]'
                  : 'border-white/15 bg-black/95 text-white'
                }`}
            >
              <nav className="px-4 py-4 space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block px-4 py-3 rounded-xl text-base font-semibold transition-colors ${isActive(link.path)
                        ? isLight
                          ? 'bg-sky-50 text-[#073B70] border border-sky-200'
                          : 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/25'
                        : isLight
                          ? 'text-slate-700 hover:bg-slate-100'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                  >
                    {link.name}
                  </Link>
                ))}
                <div className={`pt-4 mt-2 border-t space-y-2.5 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
                  <div className="flex items-center justify-between px-2 pb-1">
                    <span className={`text-sm font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {t('nav.theme')}
                    </span>
                    <ThemeToggleButton
                      isLight={isLight}
                      toggleTheme={toggleTheme}
                      useLightSurface={isLight}
                      t={t}
                      showLabel
                    />
                  </div>
                  <div className="flex items-center justify-between px-2 pb-1">
                    <span className={`text-sm font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {t('nav.language')}
                    </span>
                    <LanguageSwitcher
                      language={language}
                      setLanguage={setLanguage}
                      idPrefix="mobile"
                      useLightSurface={isLight}
                    />
                  </div>
                  <Link to="/publish" onClick={() => setMobileMenuOpen(false)} className="block">
                    <Button
                      className={`w-full rounded-full gap-2 font-extrabold ${isLight
                          ? 'bg-[#27A719] hover:bg-[#17780E] text-white'
                          : 'bg-gradient-to-r from-cyan-400 to-amber-300 text-slate-950'
                        }`}
                    >
                      <Plus className="w-4 h-4" />
                      {t('nav.publish')}
                    </Button>
                  </Link>
                  {!isAuthenticated ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                        <Button
                          variant="outline"
                          className={`w-full rounded-full ${isLight ? 'border-slate-300 text-[#073B70]' : 'border-white/20 text-white'}`}
                        >
                          {t('nav.login')}
                        </Button>
                      </Link>
                      <Link to="/signup" onClick={() => setMobileMenuOpen(false)}>
                        <Button
                          className={`w-full rounded-full ${isLight ? 'bg-[#073B70] text-white hover:bg-[#04223F]' : 'bg-white/10 text-white hover:bg-white/20'
                            }`}
                        >
                          {t('nav.signup')}
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <>
                      {isAdmin && (
                        <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="block">
                          <Button
                            variant="outline"
                            className={`w-full rounded-full ${isLight ? 'border-amber-500/40 text-amber-800' : 'border-amber-400/35 text-amber-300'
                              }`}
                          >
                            {t('nav.admin')}
                          </Button>
                        </Link>
                      )}
                      {isSeller && (
                        <Link to="/seller" onClick={() => setMobileMenuOpen(false)} className="block">
                          <Button
                            variant="outline"
                            className={`w-full rounded-full ${isLight ? 'border-cyan-500/40 text-cyan-800' : 'border-cyan-400/35 text-cyan-300'
                              }`}
                          >
                            {t('nav.sellerPanel')}
                          </Button>
                        </Link>
                      )}
                      <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="block">
                        <Button
                          variant="outline"
                          className={`w-full rounded-full gap-2 ${isLight ? 'border-slate-300 text-[#073B70]' : 'border-white/20 text-white'}`}
                        >
                          <User className={`w-4 h-4 ${isLight ? 'text-[#0878CE]' : 'text-cyan-400'}`} />
                          {currentUser?.name || currentUser?.email}
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        className={`w-full rounded-full gap-2 ${isLight ? 'border-slate-300 text-slate-700' : 'border-white/20 text-slate-200'
                          }`}
                        onClick={handleLogout}
                      >
                        <LogOut className="w-4 h-4" />
                        {t('nav.logout')}
                      </Button>
                    </>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <div className="ir-social-float fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-40 flex flex-col items-center gap-2 sm:gap-2.5 transition-[bottom] duration-300 ease-out">
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-lg ring-1 ring-white/30 hover:shadow-xl hover:scale-110 transition-all duration-300"
          aria-label={t('nav.instagram')}
          title={t('nav.instagram')}
        >
          <Instagram className="w-5 h-5 sm:w-6 sm:h-6" />
        </a>
        <a
          href={buildWhatsAppLink(t('nav.whatsappGreeting'))}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-[#25D366] hover:bg-[#20bd5a] text-white w-11 h-11 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shadow-lg ring-1 ring-white/30 hover:shadow-xl hover:scale-110 transition-all duration-300"
          aria-label={t('nav.whatsapp')}
          title={t('nav.whatsapp')}
        >
          <WhatsAppIcon className="w-6 h-6 sm:w-7 sm:h-7" />
        </a>
      </div>
    </>
  );
};

export default Header;
