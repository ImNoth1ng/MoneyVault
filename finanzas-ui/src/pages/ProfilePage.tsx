import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Fingerprint,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { profileService } from '../services/profileService';
import { useAuthStore } from '../store/authStore';
import { ChangePasswordModal } from '../components/features/ChangePasswordModal';
import { formatDateTime } from '../utils/formatters';
import { passkeyErrorMessage, passkeysSupported, isPasskeyCancellation } from '../utils/webauthn';
import { Passkey } from '../types';

const inputClass =
  'w-full px-3.5 py-2.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition';

const apiError = (error: unknown, fallback: string) => passkeyErrorMessage(error, fallback);

/** Nombre sugerido para la passkey según el dispositivo. */
const guessDeviceName = () => {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Macintosh|Mac OS X/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Linux/.test(ua)) return 'Linux';
  return 'Mi dispositivo';
};

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { patchUser, logout } = useAuthStore();

  const profileQuery = useQuery({ queryKey: ['profile'], queryFn: profileService.get });
  const passkeysQuery = useQuery({ queryKey: ['passkeys'], queryFn: profileService.listPasskeys });
  const profile = profileQuery.data;

  const [displayName, setDisplayName] = useState<string | null>(null);
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [passkeyMsg, setPasskeyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const nameValue = displayName ?? profile?.displayName ?? '';

  const updateName = useMutation({
    mutationFn: (name: string) => profileService.updateDisplayName(name),
    onSuccess: (p) => {
      queryClient.setQueryData(['profile'], p);
      patchUser({ displayName: p.displayName || p.username, firstName: p.displayName || p.username });
      setDisplayName(null);
      setNameMsg({ ok: true, text: 'Nombre actualizado.' });
    },
    onError: (e) => setNameMsg({ ok: false, text: apiError(e, 'No se pudo guardar el nombre.') }),
  });

  const deletePasskey = useMutation({
    mutationFn: (id: number) => profileService.deletePasskey(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passkeys'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setPasskeyMsg({ ok: true, text: 'Passkey eliminada. Bórrala también del gestor de tu dispositivo si ya no la usarás.' });
    },
    onError: (e) => setPasskeyMsg({ ok: false, text: apiError(e, 'No se pudo eliminar la passkey.') }),
  });

  if (profileQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return <p className="text-rose-400 text-sm font-semibold">No se pudo cargar tu perfil.</p>;
  }

  const initials = (profile.displayName || profile.username).substring(0, 2).toUpperCase();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight">Mi Perfil</h1>
        <p className="text-sm text-slate-400 font-medium">Tus datos, la seguridad de tu acceso y tu cuenta.</p>
      </div>

      {/* Resumen */}
      <div className="glass-card rounded-2xl p-5 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white flex items-center justify-center text-lg font-black shadow-md shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-lg font-black text-white truncate">{profile.displayName || profile.username}</p>
            {profile.admin && (
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Administrador
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 font-semibold">
            @{profile.username} · {profile.email}
          </p>
        </div>
        <div className="text-[11px] text-slate-400 font-semibold sm:text-right space-y-0.5">
          <p>Miembro desde {formatDateTime(profile.createdAt)}</p>
          {profile.lastLoginAt && <p>Último acceso {formatDateTime(profile.lastLoginAt)}</p>}
        </div>
      </div>

      {/* Nombre */}
      <section className="glass-card rounded-2xl p-5 border border-slate-800">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <UserIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-white">Nombre para mostrar</h2>
            <p className="text-[11px] text-slate-400 font-medium">
              Se muestra en el menú. Para entrar sigues usando tu usuario <span className="font-bold">@{profile.username}</span>.
            </p>
          </div>
        </div>
        <form
          className="flex flex-col sm:flex-row gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            setNameMsg(null);
            updateName.mutate(nameValue);
          }}
        >
          <input
            className={inputClass}
            value={nameValue}
            maxLength={80}
            placeholder={profile.username}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <button
            type="submit"
            disabled={updateName.isPending || displayName === null}
            className="btn-emerald px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all duration-200 shrink-0"
          >
            {updateName.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Guardar
          </button>
        </form>
        {nameMsg && (
          <p className={`text-[11px] font-bold mt-2 ${nameMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{nameMsg.text}</p>
        )}
      </section>

      {/* Contraseña */}
      <section className="glass-card rounded-2xl p-5 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-white">Contraseña</h2>
            <p className="text-[11px] text-slate-400 font-medium">
              Al cambiarla se cierra la sesión en tus otros dispositivos.
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsPasswordOpen(true)}
          className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-slate-300 border border-slate-800 hover:text-white hover:border-emerald-500/40 active:scale-[0.98] transition-all duration-200"
        >
          Cambiar contraseña
        </button>
      </section>

      {/* Passkeys */}
      <section className="glass-card rounded-2xl p-5 border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white">Passkeys</h2>
              <p className="text-[11px] text-slate-400 font-medium">
                Entra con tu huella, rostro o PIN del dispositivo. Son resistentes al phishing y no se pueden filtrar como una contraseña.
              </p>
            </div>
          </div>
          {passkeysSupported() ? (
            <button
              onClick={() => {
                setPasskeyMsg(null);
                setIsAddOpen(true);
              }}
              className="btn-cyan px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 active:scale-[0.98] transition-all duration-200 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Agregar passkey
            </button>
          ) : (
            <span className="text-[11px] text-amber-400 font-bold">Este navegador no soporta passkeys.</span>
          )}
        </div>

        {passkeyMsg && (
          <p className={`text-[11px] font-bold mb-3 ${passkeyMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{passkeyMsg.text}</p>
        )}

        {passkeysQuery.isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
        ) : (passkeysQuery.data ?? []).length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-400 font-medium">
            Aún no tienes passkeys. Agrega una para entrar sin escribir tu contraseña.
          </div>
        ) : (
          <ul className="space-y-2">
            {(passkeysQuery.data ?? []).map((p) => (
              <PasskeyRow
                key={p.id}
                passkey={p}
                deleting={deletePasskey.isPending && deletePasskey.variables === p.id}
                onDelete={() => {
                  if (window.confirm(`¿Eliminar la passkey "${p.name}"? Ya no podrás entrar con ella.`)) {
                    deletePasskey.mutate(p.id);
                  }
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Zona de peligro */}
      <section className="rounded-2xl p-5 border border-rose-500/30 bg-rose-500/5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-white">Eliminar mi cuenta</h2>
            <p className="text-[11px] text-slate-400 font-medium">
              Borra tu usuario, cuentas, movimientos, deudores, snapshots y passkeys. No se puede deshacer.
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsDeleteOpen(true)}
          className="px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 active:scale-[0.98] transition-all duration-200"
        >
          Eliminar cuenta
        </button>
      </section>

      <ChangePasswordModal isOpen={isPasswordOpen} onClose={() => setIsPasswordOpen(false)} />

      {isAddOpen && (
        <AddPasskeyModal
          onClose={() => setIsAddOpen(false)}
          onAdded={(p) => {
            setIsAddOpen(false);
            queryClient.invalidateQueries({ queryKey: ['passkeys'] });
            queryClient.invalidateQueries({ queryKey: ['profile'] });
            setPasskeyMsg({ ok: true, text: `Passkey "${p.name}" agregada. Ya puedes usarla para entrar.` });
          }}
        />
      )}

      {isDeleteOpen && (
        <DeleteAccountModal
          username={profile.username}
          onClose={() => setIsDeleteOpen(false)}
          onDeleted={() => {
            logout();
            queryClient.clear();
            navigate('/login', { replace: true });
          }}
        />
      )}
    </div>
  );
}

function PasskeyRow({ passkey, deleting, onDelete }: { passkey: Passkey; deleting: boolean; onDelete: () => void }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(passkey.name);
  const rename = useMutation({
    mutationFn: () => profileService.renamePasskey(passkey.id, name.trim()),
    onSuccess: () => {
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ['passkeys'] });
    },
  });

  return (
    <li className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Fingerprint className="w-4 h-4 text-cyan-400 shrink-0" />
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) rename.mutate();
              }}
            >
              <input
                autoFocus
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
              <button type="submit" className="p-1.5 text-emerald-400 hover:bg-slate-800 rounded-lg" title="Guardar">
                {rename.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setName(passkey.name);
                }}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
                title="Cancelar"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-white truncate">{passkey.name}</p>
              {passkey.synced && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  <Cloud className="w-3 h-3" /> Sincronizada
                </span>
              )}
            </div>
          )}
          <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
            Creada {formatDateTime(passkey.createdAt)} ·{' '}
            {passkey.lastUsedAt ? `Último uso ${formatDateTime(passkey.lastUsedAt)}` : 'Sin usar aún'}
          </p>
        </div>
      </div>
      {!editing && (
        <div className="flex gap-1.5 self-end sm:self-auto">
          <button
            onClick={() => setEditing(true)}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title="Renombrar"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={onDelete}
            disabled={deleting}
            className="p-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition disabled:opacity-50"
            title="Eliminar"
          >
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          </button>
        </div>
      )}
    </li>
  );
}

function ModalShell({ title, icon, onClose, children }: { title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[99999] bg-[#0b0f19]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0f172a] border border-slate-800 rounded-3xl p-6 shadow-2xl max-w-md w-full">
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-800">
          <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2.5">
            {icon}
            <span>{title}</span>
          </h2>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AddPasskeyModal({ onClose, onAdded }: { onClose: () => void; onAdded: (p: Passkey) => void }) {
  const [name, setName] = useState(guessDeviceName());
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      onAdded(await profileService.addPasskey(password, name.trim() || 'Passkey'));
    } catch (err) {
      setError(
        isPasskeyCancellation(err)
          ? 'Se canceló la creación de la passkey.'
          : passkeyErrorMessage(err, 'No se pudo crear la passkey.')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Agregar passkey"
      onClose={onClose}
      icon={
        <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
          <Fingerprint className="w-5 h-5" />
        </div>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="text-xs text-slate-400 font-medium">
          Tu dispositivo te pedirá huella, rostro o PIN. La clave privada nunca sale de él; MoneyVault solo guarda la clave pública.
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">Nombre para reconocerla</label>
          <input className={inputClass} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">Confirma tu contraseña actual</label>
          <input
            type="password"
            className={inputClass}
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && (
          <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">{error}</p>
        )}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-slate-300 border border-slate-800 hover:text-white active:scale-[0.98] transition-all duration-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy || !password}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all duration-200"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {busy ? 'Esperando al dispositivo...' : 'Crear passkey'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function DeleteAccountModal({ username, onClose, onDeleted }: { username: string; onClose: () => void; onDeleted: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: () => profileService.deleteAccount(password, confirm.trim()),
    onSuccess: onDeleted,
    onError: (e) => setError(apiError(e, 'No se pudo eliminar la cuenta.')),
  });

  return (
    <ModalShell
      title="Eliminar mi cuenta"
      onClose={onClose}
      icon={
        <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
          <AlertTriangle className="w-5 h-5" />
        </div>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          remove.mutate();
        }}
      >
        <p className="text-xs text-rose-300 font-semibold">
          Se borrarán tus cuentas, movimientos, deudores, snapshots y passkeys. Lo que registraste en cuentas compartidas de otras
          personas queda a nombre de su dueño. Esta acción no se puede deshacer.
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">
            Escribe <span className="font-mono text-rose-300">{username}</span> para confirmar
          </label>
          <input className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" required />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">Contraseña actual</label>
          <input
            type="password"
            className={inputClass}
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && (
          <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">{error}</p>
        )}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-slate-300 border border-slate-800 hover:text-white active:scale-[0.98] transition-all duration-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={remove.isPending || confirm.trim() !== username || !password}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-600 to-pink-600 text-white flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all duration-200"
          >
            {remove.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Eliminar para siempre
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
