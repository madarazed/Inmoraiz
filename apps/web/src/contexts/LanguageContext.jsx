import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations } from '@/i18n/translations.js';

const LanguageContext = createContext(null);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

const STORAGE_KEY = 'inmoraiz-language';
const SUPPORTED_LANGS = new Set(['es', 'en', 'it']);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return SUPPORTED_LANGS.has(saved) ? saved : 'es';
    } catch {
      return 'es';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // storage unavailable, preference simply won't persist
    }
    document.documentElement.lang = language;
  }, [language]);

  const t = (key, vars) => {
    let str = translations[language]?.[key] ?? translations.es[key] ?? key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        str = str.replace(`{${k}}`, v);
      });
    }
    return str;
  };

  const locale = language === 'en' ? 'en-US' : language === 'it' ? 'it-IT' : 'es-CO';

  const value = { language, setLanguage, t, locale };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
