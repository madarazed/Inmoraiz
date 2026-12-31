import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useAuth, getDefaultRouteForRole } from '@/contexts/AuthContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';

const GoogleMark = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

const SignupPage = () => {
  const navigate = useNavigate();
  const { signup, loginWithGoogle, getOAuthProviders } = useAuth();
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    passwordConfirm: '',
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleConfigured, setGoogleConfigured] = useState(true);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;
    getOAuthProviders().then((providers) => {
      if (!active) return;
      if (Array.isArray(providers) && providers.length > 0) {
        setGoogleConfigured(providers.some((p) => p.name === 'google'));
      } else {
        setGoogleConfigured(false);
      }
    });
    return () => {
      active = false;
    };
  }, [getOAuthProviders]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: '' });
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name) newErrors.name = t('signup.nameRequired');
    if (!formData.email) newErrors.email = t('signup.emailRequired');
    if (!formData.password) newErrors.password = t('signup.passwordRequired');
    if (formData.password.length < 8) newErrors.password = t('signup.passwordShort');
    if (formData.password !== formData.passwordConfirm) {
      newErrors.passwordConfirm = t('signup.passwordMismatch');
    }
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      await signup(
        formData.email,
        formData.password,
        formData.passwordConfirm,
        formData.name,
        formData.phone
      );
      toast.success(t('signup.success'));
      navigate('/dashboard');
    } catch (error) {
      toast.error(t('signup.error'));
      setErrors({ general: error.message || t('signup.error') });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (!googleConfigured) {
      toast.error(t('auth.googleNotConfigured'));
      return;
    }
    setGoogleLoading(true);
    try {
      const authData = await loginWithGoogle();
      toast.success(t('signup.success'));
      navigate(getDefaultRouteForRole(authData?.record?.role));
    } catch (error) {
      const msg =
        error?.message === 'ACCOUNT_SUSPENDED'
          ? t('login.suspended')
          : t('auth.googleError');
      toast.error(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t('signup.metaTitle')}</title>
        <meta name="description" content={t('signup.metaDesc')} />
      </Helmet>

      <div className="min-h-screen flex items-center justify-center bg-muted dark:bg-transparent py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full">
          <div className="bg-card rounded-2xl shadow-xl p-8 border border-border">
            <div className="text-center mb-6">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                  <UserPlus className="w-8 h-8 text-primary" />
                </div>
              </div>
              <h2 className="text-3xl font-bold text-foreground text-balance">{t('signup.title')}</h2>
              <p className="text-muted-foreground mt-2">{t('signup.subtitle')}</p>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleGoogleSignup}
              disabled={loading || googleLoading}
              className="w-full rounded-full gap-2.5 h-11 font-semibold border-border hover:bg-muted"
            >
              <GoogleMark />
              <span>{googleLoading ? t('auth.googleLoading') : t('auth.continueGoogle')}</span>
            </Button>
            <p className="text-xs text-center text-muted-foreground mt-2 mb-5">{t('auth.googleClientHint')}</p>

            <div className="mb-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{t('auth.orRegisterEmail')}</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {errors.general && (
                <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-lg text-sm">
                  {errors.general}
                </div>
              )}

              <div>
                <Label htmlFor="name">{t('signup.name')}</Label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  value={formData.name}
                  onChange={handleChange}
                  className="mt-1 text-foreground"
                  placeholder={t('signup.namePlaceholder')}
                />
                {errors.name && <p className="text-sm text-destructive mt-1">{errors.name}</p>}
              </div>

              <div>
                <Label htmlFor="email">{t('login.email')}</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="mt-1 text-foreground"
                  placeholder="maria@email.com"
                />
                {errors.email && <p className="text-sm text-destructive mt-1">{errors.email}</p>}
              </div>

              <div>
                <Label htmlFor="phone">{t('signup.phoneOptional')}</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  className="mt-1 text-foreground"
                  placeholder="+57 316 049 4262"
                />
              </div>

              <div>
                <Label htmlFor="password">{t('signup.password')}</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="mt-1 text-foreground"
                  placeholder="••••••••"
                />
                {errors.password && <p className="text-sm text-destructive mt-1">{errors.password}</p>}
              </div>

              <div>
                <Label htmlFor="passwordConfirm">{t('signup.confirmPassword')}</Label>
                <Input
                  id="passwordConfirm"
                  name="passwordConfirm"
                  type="password"
                  value={formData.passwordConfirm}
                  onChange={handleChange}
                  className="mt-1 text-foreground"
                  placeholder="••••••••"
                />
                {errors.passwordConfirm && <p className="text-sm text-destructive mt-1">{errors.passwordConfirm}</p>}
              </div>

              <Button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-full"
              >
                {loading ? t('signup.submitting') : t('signup.submit')}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                {t('signup.hasAccount')}{' '}
                <Link to="/login" className="text-primary font-medium hover:underline">
                  {t('signup.loginLink')}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default SignupPage;
