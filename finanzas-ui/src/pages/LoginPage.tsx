import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { LogIn, Loader2, DollarSign, Fingerprint } from 'lucide-react';
import { ErrorMessage } from '../components/common/Feedback';
import {
  cancelPasskeyCeremony,
  isPasskeyCancellation,
  passkeyAutofillSupported,
  passkeyErrorMessage,
  passkeysSupported,
} from '../utils/webauthn';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const { login, loginWithPasskey, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const redirectTo = from && from.startsWith('/') && !from.startsWith('//') ? from : '/';
  const canUsePasskeys = passkeysSupported();

  // Autocompletado de passkeys: el navegador las ofrece al enfocar el campo de usuario
  useEffect(() => {
    let active = true;
    void (async () => {
      if (!(await passkeyAutofillSupported()) || !active) return;
      try {
        await loginWithPasskey(true);
        if (active) navigate(redirectTo, { replace: true });
      } catch (e) {
        if (active && !isPasskeyCancellation(e)) {
          setError(passkeyErrorMessage(e, 'No se pudo iniciar sesión con la passkey.'));
        }
      }
    })();
    return () => {
      active = false;
      cancelPasskeyCeremony();
    };
    // Solo al montar la página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePasskeyLogin = async () => {
    setError('');
    setPasskeyLoading(true);
    try {
      await loginWithPasskey(false);
      navigate(redirectTo, { replace: true });
    } catch (e) {
      if (!isPasskeyCancellation(e)) {
        setError(passkeyErrorMessage(e, 'No se pudo iniciar sesión con la passkey.'));
      }
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (username.trim().length < 3) {
      setError('El nombre de usuario debe tener al menos 3 caracteres.');
      return;
    }

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    try {
      await login({ username: username.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (e: any) {
      console.error(e);
      const serverMsg = typeof e.response?.data === 'string'
        ? e.response.data
        : e.response?.data?.message || e.message || 'Usuario o contraseña incorrectos.';
      setError(serverMsg);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0b0f19] text-slate-100 p-4 relative overflow-hidden selection:bg-emerald-500/30 selection:text-emerald-100">
      {/* ELEGANT GLASS ORBS (Green & Cyan) */}
      <div className="floating-orb-green" />
      <div className="floating-orb-cyan" />

      <div className="max-w-md w-full glass-card border border-emerald-500/30 rounded-2xl p-8 shadow-2xl relative z-10 backdrop-blur-3xl bg-[#0f172a]/90">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-cyan-500 text-white rounded-2xl flex items-center justify-center mb-3 shadow-lg">
            <DollarSign className="w-9 h-9 stroke-[3]" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            Money<span className="text-emerald-400">Vault</span>
          </h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
            Control Financiero Inteligente
          </p>
        </div>

        {error && <div className="mb-4"><ErrorMessage title="Error de inicio de sesión" message={error} /></div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
              Usuario *
            </label>
            <input
              type="text"
              minLength={3}
              maxLength={50}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="glass-input w-full px-4 py-3 rounded-xl text-sm transition-all focus:outline-none focus:border-emerald-500 placeholder-slate-500 font-semibold"
              placeholder="Tu nombre de usuario"
              autoComplete="username webauthn"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
              Contraseña *
            </label>
            <input
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="glass-input w-full px-4 py-3 rounded-xl text-sm transition-all focus:outline-none focus:border-emerald-500 placeholder-slate-500 font-semibold"
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || passkeyLoading}
            className="w-full btn-emerald py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 mt-6 disabled:opacity-50 text-sm"
          >
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn size={20} />}
            {isLoading ? 'Iniciando sesión...' : 'Entrar a MoneyVault'}
          </button>

          {canUsePasskeys && (
            <>
              <div className="flex items-center gap-3 pt-1">
                <div className="h-px flex-1 bg-slate-800" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">o</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>
              <button
                type="button"
                onClick={() => void handlePasskeyLogin()}
                disabled={isLoading || passkeyLoading}
                className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 hover:text-cyan-200 active:scale-[0.98] transition-all duration-200 disabled:opacity-50"
              >
                {passkeyLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Fingerprint className="w-5 h-5" />}
                {passkeyLoading ? 'Esperando tu passkey...' : 'Entrar con passkey'}
              </button>
            </>
          )}

          <p className="mt-6 text-center text-xs text-slate-400 font-medium">
            ¿Tienes un código de invitación?{' '}
            <Link to="/register" className="text-emerald-400 hover:text-emerald-300 font-bold underline">
              Crea tu cuenta
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
