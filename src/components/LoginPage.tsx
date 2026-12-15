import { useState, type FormEvent } from 'react';
import { ExternalLink, Eye, EyeOff, Globe, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import type { BackofficeUser } from '../types/order';
import { BotanicalMottoCard, EmbaliaBrandMark } from './EmbaliaLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useI18n } from '../i18n/I18nContext';

interface LoginPageProps {
  needsInitialSetup: boolean;
  onAuthenticated: (token: string, user: BackofficeUser) => void;
}

export function LoginPage({
  needsInitialSetup,
  onAuthenticated,
}: LoginPageProps) {
  const { t } = useI18n();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Veuillez saisir votre email et votre mot de passe.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.headers.get('content-type')?.includes('application/json')) {
        setErrorMessage(
          `L'API Embalia a répondu avec une erreur (HTTP ${res.status}). Vérifiez le déploiement Vercel et la variable DATABASE_URL.`,
        );
        return;
      }
      const data = (await res.json()) as {
        token?: string;
        user?: BackofficeUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setErrorMessage(data.error ?? 'Identifiant ou mot de passe incorrect.');
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setErrorMessage('Erreur de connexion au serveur Embalia.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInitialSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('Veuillez saisir votre nom complet (minimum 2 caractères).');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Veuillez saisir une adresse email valide.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup-admin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password }),
      });
      if (!res.headers.get('content-type')?.includes('application/json')) {
        setErrorMessage(
          `L'API Embalia a répondu avec une erreur (HTTP ${res.status}). Vérifiez le déploiement Vercel et la variable DATABASE_URL.`,
        );
        return;
      }
      const data = (await res.json()) as {
        token?: string;
        user?: BackofficeUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setErrorMessage(
          data.error ?? "Impossible de créer le compte administrateur.",
        );
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setErrorMessage('Erreur de connexion au serveur Embalia.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] p-4 sm:p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#EAE2D6] bg-white shadow-sm md:grid-cols-[320px_1fr]">
        {/* Panneau gauche Embalia */}
        <div className="flex flex-col justify-between border-b border-[#E7DEC9] bg-[#F3EDE4] p-8 md:border-b-0 md:border-e">
          <div className="pt-2">
            <EmbaliaBrandMark />
            <p className="mt-6 text-center text-sm leading-relaxed text-[#5C5145]">
              Espace Backoffice de gestion des commandes, suivi de production et
              administration des utilisateurs.
            </p>
            <div className="mt-5 flex justify-center">
              <a
                href="https://embalia.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#DFD2BD] bg-white/80 px-4 py-2 text-xs font-semibold text-[#8A6229] transition-colors hover:bg-white hover:text-[#6E4D1E]"
              >
                <Globe className="h-3.5 w-3.5 text-[#9E7234]" />
                <span>Voir le site web</span>
                <ExternalLink className="h-3 w-3 text-[#9E7234]" />
              </a>
            </div>
          </div>

          <div className="mt-8 hidden md:block">
            <BotanicalMottoCard />
          </div>
        </div>

        {/* Panneau droit Authentification */}
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <div className="mb-4 flex justify-end">
            <LanguageSwitcher />
          </div>
          {needsInitialSetup ? (
            <>
              <div className="mb-6">
                <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-[#9E7234]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Première configuration</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-[#231E19]">
                  {t('auth.setupTitle')}
                </h1>
                <p className="mt-1 text-sm text-[#6E6256]">
                  {t('auth.setupSubtitle')}
                </p>
              </div>

              <form
                onSubmit={handleInitialSetupSubmit}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="setup-fullname"
                    className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#3C332B]"
                  >
                    <User className="h-3.5 w-3.5 text-[#7D6E5D]" />
                    <span>Nom complet</span>
                  </label>
                  <input
                    id="setup-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex : Said Essaoudi"
                    required
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-email"
                    className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#3C332B]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#7D6E5D]" />
                    <span>Email / Identifiant</span>
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@embalia.ma"
                    required
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="setup-password"
                      className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#3C332B]"
                    >
                      <Lock className="h-3.5 w-3.5 text-[#7D6E5D]" />
                      <span>Mot de passe</span>
                    </label>
                    <div className="relative">
                      <input
                        id="setup-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 caractères"
                        required
                        className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2.5 pl-3.5 pr-10 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={
                          showPassword
                            ? 'Masquer le mot de passe'
                            : 'Afficher le mot de passe'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7D6E5D] hover:text-[#231E19]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="setup-confirm"
                      className="mb-1.5 block text-xs font-semibold text-[#3C332B]"
                    >
                      Confirmer
                    </label>
                    <input
                      id="setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Répéter le mot de passe"
                      required
                      className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E8B4AE] bg-[#FDF2F0] px-3.5 py-2.5 text-xs font-medium text-[#A93529]"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-[#A57A3B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#8E672F] disabled:opacity-65 cursor-pointer"
                >
                  {isSubmitting
                    ? 'Configuration en cours...'
                    : "Activer l'espace Embalia"}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-bold tracking-tight text-[#231E19]">
                  Connexion Backoffice
                </h1>
                <p className="mt-1 text-sm text-[#6E6256]">
                  Connectez-vous avec votre email et votre mot de passe pour
                  accéder à la gestion des commandes.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#3C332B]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#7D6E5D]" />
                    <span>Email / Identifiant</span>
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="exemple@embalia.ma"
                    required
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#3C332B]"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#7D6E5D]" />
                    <span>Mot de passe</span>
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Votre mot de passe"
                      required
                      className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2.5 pl-3.5 pr-10 text-sm text-[#231E19] placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword
                          ? 'Masquer le mot de passe'
                          : 'Afficher le mot de passe'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7D6E5D] hover:text-[#231E19]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E8B4AE] bg-[#FDF2F0] px-3.5 py-2.5 text-xs font-medium text-[#A93529]"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-[#A57A3B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#8E672F] disabled:opacity-65 cursor-pointer"
                >
                  {isSubmitting ? 'Connexion...' : 'Se connecter'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
