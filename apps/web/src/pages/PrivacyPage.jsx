import React from 'react';
import { Helmet } from 'react-helmet';
import { useLanguage } from '@/contexts/LanguageContext.jsx';

const PrivacyPage = () => {
  const { language, t } = useLanguage();

  return (
    <>
      <Helmet>
        <title>{t('privacy.metaTitle')}</title>
      </Helmet>
      <div className="min-h-screen bg-background dark:bg-transparent py-14">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <article className="bg-card rounded-2xl border border-border shadow-sm p-8 md:p-10 space-y-6">
            <header>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-navy mb-2">
                {t('privacy.title')}
              </h1>
              <p className="text-sm text-muted-foreground">{t('privacy.updated')}</p>
            </header>

            {language === 'en' ? (
              <div className="space-y-5 text-foreground/85 leading-relaxed">
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">1. Information we collect</h2>
                  <p>
                    We collect the information you provide when creating an account, listing a property, or
                    requesting a property visit (such as your name, email address, phone number, and property details).
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">2. How we use your data</h2>
                  <p>
                    Your data is used exclusively to operate the Inmoraiz platform, display published listings,
                    coordinate visit requests, and communicate with you regarding your account.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">3. Third-party services</h2>
                  <p>
                    Inmoraiz uses map tiles from OpenStreetMap / Esri to display locations and may redirect you
                    to WhatsApp when you choose to contact an advisor directly.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">4. Contact</h2>
                  <p>
                    You may request updates or deletion of your personal data by emailing{' '}
                    <a href="mailto:info@inmoraiz.com" className="text-brand-blue font-semibold hover:underline">
                      info@inmoraiz.com
                    </a>.
                  </p>
                </section>
              </div>
            ) : language === 'it' ? (
              <div className="space-y-5 text-foreground/85 leading-relaxed">
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">1. Informazioni raccolte</h2>
                  <p>
                    Raccogliamo i dati che fornisci durante la creazione dell&apos;account, la pubblicazione di un immobile
                    o la richiesta di una visita (nome, indirizzo email, numero di telefono e dettagli della proprietà).
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">2. Utilizzo dei dati</h2>
                  <p>
                    I tuoi dati vengono utilizzati esclusivamente per far funzionare la piattaforma Inmoraiz, mostrare
                    gli annunci pubblicati, coordinare le visite e comunicare con te riguardo al tuo account.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">3. Servizi di terze parti</h2>
                  <p>
                    Inmoraiz utilizza mappe di OpenStreetMap / Esri per mostrare le posizioni e può collegarti a WhatsApp
                    quando scegli di contattare direttamente un consulente.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">4. Contatti</h2>
                  <p>
                    Puoi richiedere l&apos;aggiornamento o la cancellazione dei tuoi dati personali scrivendo a{' '}
                    <a href="mailto:info@inmoraiz.com" className="text-brand-blue font-semibold hover:underline">
                      info@inmoraiz.com
                    </a>.
                  </p>
                </section>
              </div>
            ) : (
              <div className="space-y-5 text-foreground/85 leading-relaxed">
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">1. Información que recopilamos</h2>
                  <p>
                    Recopilamos los datos que proporcionas al crear tu cuenta, publicar un inmueble o solicitar una
                    visita (nombre, correo electrónico, teléfono y características de la propiedad).
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">2. Uso de los datos</h2>
                  <p>
                    Utilizamos tu información exclusivamente para operar Inmoraiz, mostrar las publicaciones activas,
                    gestionar solicitudes de visita y comunicarnos contigo sobre tu cuenta.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">3. Servicios de terceros</h2>
                  <p>
                    Inmoraiz utiliza mapas de OpenStreetMap / Esri para mostrar ubicaciones y enlaza a WhatsApp
                    cuando decides contactar directamente a un asesor.
                  </p>
                </section>
                <section>
                  <h2 className="font-display text-xl font-bold text-navy mb-2">4. Contacto</h2>
                  <p>
                    Puedes solicitar la actualización o eliminación de tus datos personales escribiendo a{' '}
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

export default PrivacyPage;
