import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { Cloud, Lock, Mail, X } from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase/config';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace('Firebase: ', '')
          : 'Não foi possível autenticar. Verifica os teus dados.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/internal-error'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setError(
            redirectErr instanceof Error
              ? redirectErr.message.replace('Firebase: ', '')
              : 'Falha ao redirecionar para o Google.'
          );
        }
      } else if (code === 'auth/operation-not-allowed') {
        setError(
          'O fornecedor Google ainda não está ativado na Consola Firebase (Authentication → Sign-in method → Google → Ativar).'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `Este domínio (${window.location.hostname}) precisa de estar na lista de Domínios autorizados na Consola Firebase.`
        );
      } else {
        setError(
          err instanceof Error
            ? err.message.replace('Firebase: ', '')
            : 'Falha ao entrar com o Google.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label="Fechar"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Cloud className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Sincronização Firebase</h2>
            <p className="text-xs text-slate-500">
              Guarda o teu progresso, XP e vocabulário na nuvem
            </p>
          </div>
        </div>

        {!isFirebaseConfigured ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Modo Local Ativo</p>
              <p className="mt-1 text-amber-800">
                As credenciais do Firebase ainda não foram definidas no ficheiro{' '}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env</code>.
                Podes continuar a estudar normalmente — o teu progresso fica guardado neste navegador.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">Para ativar o Firebase:</p>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>Cria um projeto na Consola Firebase com Authentication e Firestore.</li>
                <li>
                  Copia <code className="font-mono">.env.example</code> para{' '}
                  <code className="font-mono">.env</code> e preenche as chaves{' '}
                  <code className="font-mono">VITE_FIREBASE_*</code>.
                </li>
                <li>Reinicia o servidor de desenvolvimento.</li>
              </ol>
            </div>
            <button
              onClick={onClose}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Continuar em Modo Local
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-lg py-1.5 transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`rounded-lg py-1.5 transition ${
                  mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Criar Conta
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="o-teu@email.com"
                    className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Palavra-passe
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-blue-700 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                {loading
                  ? 'A processar...'
                  : mode === 'login'
                  ? 'Entrar na Conta'
                  : 'Criar Conta Gratuita'}
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-slate-200" />
              <span className="mx-3 text-xs text-slate-400">ou</span>
              <div className="grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span>Continuar com Google</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
