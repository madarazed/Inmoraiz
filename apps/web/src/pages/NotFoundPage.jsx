import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { Compass, Home, Search } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';

const NotFoundPage = () => {
  const { t } = useLanguage();

  return (
    <>
      <Helmet>
        <title>{t('notFound.metaTitle')}</title>
      </Helmet>
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-card rounded-3xl border border-border shadow-sm p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-accent text-primary flex items-center justify-center mx-auto mb-5">
            <Compass className="w-8 h-8" />
          </div>
          <p className="font-display text-5xl font-extrabold text-brand-blue/30 mb-2">404</p>
          <h1 className="font-display text-2xl font-extrabold text-navy mb-3">{t('notFound.title')}</h1>
          <p className="text-muted-foreground mb-7 text-sm leading-relaxed">{t('notFound.text')}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/">
              <Button className="w-full sm:w-auto rounded-full bg-primary text-white gap-2">
                <Home className="w-4 h-4" />
                {t('notFound.goHome')}
              </Button>
            </Link>
            <Link to="/catalog">
              <Button variant="outline" className="w-full sm:w-auto rounded-full gap-2">
                <Search className="w-4 h-4" />
                {t('notFound.goCatalog')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};

export default NotFoundPage;
