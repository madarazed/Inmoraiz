import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Twitter, Mail, Phone, MapPin } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { buildWhatsAppLink, INSTAGRAM_URL } from '@/lib/paymentsConfig.js';
import BrandLogo from '@/components/BrandLogo.jsx';

const Footer = () => {
  const { t } = useLanguage();
  const { isLight } = useTheme();
  const year = new Date().getFullYear();

  return (
    <footer
      className={`relative z-10 border-t transition-colors duration-300 ${
        isLight
          ? 'bg-[#04223F] text-white/85 border-white/10'
          : 'bg-[#05070c]/65 backdrop-blur-md text-slate-300 border-white/10'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <Link to="/" className="inline-block mb-4">
              <BrandLogo variant="dark" size={34} />
            </Link>
            <p className="text-sm font-semibold text-amber-300 mb-2">{t('brand.slogan')}</p>
            <p className="text-sm leading-relaxed text-white/70">
              {t('footer.description')}
            </p>
          </div>

          <div>
            <h3 className="font-display font-bold text-white mb-4">{t('footer.quickLinks')}</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-brand-lime transition-colors">{t('nav.home')}</Link></li>
              <li><Link to="/catalog" className="hover:text-brand-lime transition-colors">{t('nav.catalog')}</Link></li>
              <li><Link to="/catalog?listing=venta" className="hover:text-brand-lime transition-colors">{t('nav.buy')}</Link></li>
              <li><Link to="/catalog?listing=arriendo" className="hover:text-brand-lime transition-colors">{t('nav.rent')}</Link></li>
              <li><Link to="/publish" className="hover:text-brand-lime transition-colors">{t('nav.publish')}</Link></li>
              <li><Link to="/dashboard" className="hover:text-brand-lime transition-colors">{t('footer.myAccount')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display font-bold text-white mb-4">{t('footer.contact')}</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-brand-lime shrink-0" />
                <a
                  href={buildWhatsAppLink(t('nav.whatsappGreeting'))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  +57 316 049 4262
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-brand-lime shrink-0" />
                <a href="mailto:info@inmoraiz.com" className="hover:text-white transition-colors">
                  info@inmoraiz.com
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-brand-lime shrink-0" />
                <span>{t('footer.location')}</span>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display font-bold text-white mb-4">{t('footer.followUs')}</h3>
            <div className="flex gap-3">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-primary hover:text-white transition-all duration-200"
              >
                <Facebook className="w-5 h-5" />
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-primary hover:text-white transition-all duration-200"
              >
                <Instagram className="w-5 h-5" />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Twitter"
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-primary hover:text-white transition-all duration-200"
              >
                <Twitter className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 mt-10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-white/60">
          <div className="space-y-1 text-center md:text-left">
            <p>© {year} Inmoraiz. {t('footer.rightsShort')}</p>
            <p>{t('footer.mapAttribution')}</p>
          </div>
          <div className="flex gap-6 text-sm">
            <Link to="/privacy" className="hover:text-brand-lime transition-colors">{t('footer.privacy')}</Link>
            <Link to="/terms" className="hover:text-brand-lime transition-colors">{t('footer.terms')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
