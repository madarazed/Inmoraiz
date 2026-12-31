import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { CheckCircle, AlertCircle, Home } from 'lucide-react';
import apiServerClient from '@/lib/apiServerClient.js';
import { PAYMENTS_ENABLED } from '@/lib/paymentsConfig.js';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';

const PaymentSuccessPage = () => {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(Boolean(PAYMENTS_ENABLED && sessionId));

  useEffect(() => {
    if (!PAYMENTS_ENABLED || !sessionId) {
      setLoading(false);
      return;
    }

    let active = true;
    const fetchPayment = async () => {
      try {
        const response = await apiServerClient.fetch(`/stripe/session/${encodeURIComponent(sessionId)}`);
        if (!response.ok) {
          if (active) setError(true);
          return;
        }
        const data = await response.json();
        if (active && data && typeof data.amountTotal === 'number') {
          setPayment(data);
        } else if (active) {
          setError(true);
        }
      } catch (err) {
        console.error('Error fetching payment:', err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPayment();
    return () => {
      active = false;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-14 h-14 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">{t('pay.verifying')}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>{`${PAYMENTS_ENABLED ? t('pay.successTitle') : t('pay.disabledTitle')} - Inmoraiz`}</title>
        <meta name="description" content={t('pay.successMetaDesc')} />
      </Helmet>

      <div className="min-h-screen flex items-center justify-center bg-background dark:bg-transparent py-12 px-4">
        <div className="max-w-md w-full">
          <div className="bg-card rounded-2xl border border-border shadow-xl p-8 text-center">
            {!PAYMENTS_ENABLED ? (
              <>
                <div className="w-16 h-16 bg-accent rounded-full flex items-center justify-center mx-auto mb-5">
                  <CheckCircle className="w-9 h-9 text-primary" />
                </div>
                <h1 className="font-display text-2xl font-extrabold text-navy mb-3">{t('pay.disabledTitle')}</h1>
                <p className="text-muted-foreground mb-7">{t('pay.disabledText')}</p>
              </>
            ) : error ? (
              <>
                <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-5">
                  <AlertCircle className="w-9 h-9 text-amber-600" />
                </div>
                <h1 className="font-display text-2xl font-extrabold text-navy mb-3">{t('pay.errorTitle')}</h1>
                <p className="text-muted-foreground mb-7">{t('pay.errorText')}</p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
                  <CheckCircle className="w-9 h-9 text-green-600" />
                </div>
                <h1 className="font-display text-2xl font-extrabold text-navy mb-3">{t('pay.successTitle')}</h1>
                {payment ? (
                  <div className="space-y-4 mb-7">
                    <p className="text-muted-foreground">{t('pay.propertyPublished')}</p>
                    <div className="bg-muted rounded-xl p-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('pay.status')}</span>
                        <span className="font-semibold text-foreground capitalize">{payment.status}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('pay.amount')}</span>
                        <span className="font-semibold text-foreground">
                          ${(payment.amountTotal / 100).toFixed(2)} {(payment.currency || 'usd').toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground mb-7">{t('pay.processed')}</p>
                )}
              </>
            )}

            <div className="space-y-3">
              <Link to="/dashboard" className="block">
                <Button className="w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90">
                  {t('pay.viewMyProperties')}
                </Button>
              </Link>
              <Link to="/" className="block">
                <Button variant="outline" className="w-full rounded-full gap-2">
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

export default PaymentSuccessPage;
