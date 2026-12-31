import React from 'react';
import { Helmet } from 'react-helmet';
import { useLanguage } from '@/contexts/LanguageContext.jsx';

const TermsPage = () => {
  const { language, t } = useLanguage();

  return (
    <>
      <Helmet>
        <title>{t('terms.metaTitle')}</title>
      </Helmet>
      <div className="min-h-screen bg-background dark:bg-transparent py-14">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <article className="bg-card rounded-2xl border border-border shadow-sm p-8 md:p-10 space-y-6">
            <header>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-navy mb-2">
                {t('terms.title')}
              </h1>
              <p className="text-sm text-muted-foreground">{t('terms.updated')}</p>
            </header>

            {language === 'en' ? (
              <div className="space-y-5 text-foreground/85 leading-relaxed">
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">1. Use of the platform</h2>
                  <p>
                    Inmoraiz connects property owners, buyers, and renters in Colombia and the United States.
                    By using the site, you agree to provide accurate listing and contact information.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">2. Listing accuracy</h2>
                  <p>
                    Publishers are responsible for the truthfulness of photos, prices, availability, and location
                    coordinates shown for their properties.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">3. Transactions</h2>
                  <p>
                    Unless explicitly stated otherwise, real estate agreements and negotiations are carried out
                    directly between interested parties. Always verify legal documentation before transferring funds.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">4. Contact</h2>
                  <p>
                    Questions about these terms can be sent to{' '}
                    <a href="mailto:info@inmoraiz.com" className="text-brand-blue font-semibold hover:underline">
                      info@inmoraiz.com
                    </a>.
                  </p>
                </section>
              </div>
            ) : language === 'it' ? (
              <div className="space-y-5 text-foreground/85 leading-relaxed">
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">1. Uso della piattaforma</h2>
                  <p>
                    Inmoraiz mette in contatto proprietari, acquirenti e inquilini in Colombia e negli Stati Uniti.
                    Utilizzando il sito accetti di fornire informazioni veritiere e aggiornate.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">2. Accuratezza degli annunci</h2>
                  <p>
                    Chi pubblica un immobile è responsabile della veridicità di foto, prezzi, disponibilità e
                    posizione indicata nella scheda.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">3. Trattative e accordi</h2>
                  <p>
                    Salvo diversa indicazione esplicita, le trattative immobiliari avvengono direttamente tra le parti.
                    Verifica sempre la documentazione legale prima di effettuare pagamenti o firmare contratti.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">4. Contatti</h2>
                  <p>
                    Per domande su questi termini puoi scrivere a{' '}
                    <a href="mailto:info@inmoraiz.com" className="text-brand-blue font-semibold hover:underline">
                      info@inmoraiz.com
                    </a>.
                  </p>
                </section>
              </div>
            ) : (
              <div className="space-y-5 text-foreground/85 leading-relaxed">
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">1. Uso de la plataforma</h2>
                  <p>
                    Inmoraiz conecta a propietarios, compradores y arrendatarios en Colombia y Estados Unidos.
                    Al usar el sitio aceptas proporcionar información real y actualizada.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">2. Veracidad de las publicaciones</h2>
                  <p>
                    Cada usuario que publica un inmueble es responsable de la veracidad de las fotos, precios,
                    disponibilidad y ubicación mostrada.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">3. Negociaciones y acuerdos</h2>
                  <p>
                    Salvo indicación expresa, las negociaciones inmobiliarias se realizan directamente entre las partes.
                    Recomendamos verificar siempre la documentación legal antes de realizar cualquier pago o firma.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">4. Contacto</h2>
                  <p>
                    Si tienes dudas sobre estos términos, escríbenos a{' '}
                    <a href="mailto:info@inmoraiz.com" className="text-brand-blue font-semibold hover:underline">
                      info@inmoraiz.com
                    </a>.
                  </p>
                </section>
              </div>
            )}
          </article>
        </div>
      </div>
    </>
  );
};

export default TermsPage;
