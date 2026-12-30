import React from 'react';
import { motion } from 'framer-motion';
import BrandLogo from '@/components/BrandLogo.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';

const wordsContainerVariants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.04,
    },
  },
};

const wordVariants = {
  initial: {
    opacity: 0,
    y: 16,
    filter: 'blur(10px)',
  },
  animate: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      type: 'spring',
      stiffness: 280,
      damping: 22,
    },
  },
};

const Preloader = ({ onDismiss }) => {
  const { isLight } = useTheme();
  const { t } = useLanguage();
  const welcomeLabel = t('preloader.welcome');
  const words = welcomeLabel.split(' ').filter(Boolean);

  return (
    <motion.div
      key="inmoraiz-preloader"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onClick={onDismiss}
      className={`fixed inset-0 z-50 flex items-center justify-center px-6 select-none overflow-hidden cursor-pointer ${
        isLight ? 'bg-[#FFFFFF] text-[#073B70]' : 'bg-[#000000] text-white'
      }`}
      role="status"
      aria-label={welcomeLabel}
    >
      {/* Aura luminosa central */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0.25 }}
        animate={{ scale: [0.8, 1.14, 1], opacity: [0.25, 0.85, 0.55] }}
        exit={{ scale: 1.18, opacity: 0 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className={`pointer-events-none absolute w-[360px] sm:w-[520px] h-[360px] sm:h-[520px] blur-3xl rounded-full ${
          isLight ? 'bg-sky-400/20' : 'bg-cyan-500/15'
        }`}
        aria-hidden="true"
      />

      {/* Logo grande + Tipografía palabra por palabra */}
      <motion.div
        exit={{ opacity: 0, scale: 1.05, filter: 'blur(8px)' }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex flex-col items-center text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 16, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
          className={`mb-6 p-3.5 sm:p-4 rounded-3xl border ${
            isLight
              ? 'border-slate-200 bg-slate-50 shadow-[0_14px_40px_rgba(7,59,112,0.12)]'
              : 'border-white/15 bg-white/[0.04] shadow-[0_0_48px_rgba(34,211,238,0.22)]'
          }`}
        >
          <BrandLogo variant={isLight ? 'light' : 'dark'} showWordmark={false} size={96} />
        </motion.div>

        <motion.h1
          variants={wordsContainerVariants}
          initial="initial"
          animate="animate"
          className={`font-display flex flex-wrap items-center justify-center gap-x-2.5 sm:gap-x-3.5 text-3xl sm:text-5xl font-extrabold tracking-tight ${
            isLight ? 'text-[#073B70]' : 'text-white'
          }`}
        >
          {words.map((word, idx) => {
            const isBrand = idx === words.length - 1;
            return (
              <motion.span
                key={`${word}-${idx}`}
                variants={wordVariants}
                className={
                  isBrand
                    ? isLight
                      ? 'bg-gradient-to-r from-[#0878CE] to-[#27A719] bg-clip-text text-transparent'
                      : 'bg-gradient-to-r from-cyan-400 via-sky-300 to-cyan-200 bg-clip-text text-transparent'
                    : isLight
                    ? 'text-[#073B70]'
                    : 'text-white'
                }
              >
                {word}
              </motion.span>
            );
          })}
        </motion.h1>
      </motion.div>
    </motion.div>
  );
};

export default Preloader;
