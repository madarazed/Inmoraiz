import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { XCircle, Home, ArrowLeft } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';

const PaymentCancelPage = () => {
  const { t } = useLanguage();

  return (
    <>
      <Helmet>
        <title>{`${t('pay.cancelTitle')} - Inmoraiz`}</title>
        <meta name="description" content={t('pay.cancelMetaDesc')} />
      </Helmet>

      <div className="min-h-screen flex items-center justify-center bg-background dark:bg-transparent py-12 px-4">
        <div className="max-w-md w-full">
          <div className="bg-card rounded-2xl shadow-xl p-8 text-center">
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <XCircle className="w-12 h-12 text-red-600" />
            </div>

            <h1 className="text-3xl font-bold text-foreground mb-4 text-balance">{t('pay.cancelTitle')}</h1>
            
            <p className="text-muted-foreground mb-8">
              {t('pay.cancelText')}
            </p>

            <div className="space-y-3">
              <Link to="/publish" className="block">
                <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90 gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  {t('pay.tryAgain')}
                </Button>
              </Link>
              <Link to="/" className="block">
                <Button variant="outline" className="w-full gap-2">
                  <Home className="w-4 h-4" />
                  {t('pay.backHome')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default PaymentCancelPage;
