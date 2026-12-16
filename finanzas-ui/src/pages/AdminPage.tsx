import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  ShieldOff,
  Ticket,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import { useAuthStore } from '../store/authStore';
import { formatDateTime } from '../utils/formatters';
import { passkeyErrorMessage } from '../utils/webauthn';
import { PasswordResetResult, RegistrationCode, RegistrationCodeStatus, UserProfile } from '../types';

const apiError = (e: unknown, fallback: string) => passkeyErrorMessage(e, fallback);

const CHIP_ACTIVE: Record<'emerald' | 'cyan', string> = {
  emerald: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50',
  cyan: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50',
};
const chip = (active: boolean, color: 'emerald' | 'cyan') =>
  active ? CHIP_ACTIVE[color] : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white';

const STATUS_LABEL: Record<RegistrationCodeStatus, { text: string; cls: string }> = {
  PENDING: { text: 'Vigente', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  USED: { text: 'Usado', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  EXPIRED: { text: 'Expirado', cls: 'bg-slate-800 text-slate-400 border-slate-700' },
  REVOKED: { text: 'Revocado', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export default function AdminPage() {
  const [tab, setTab] = useState<'users' | 'codes'>('users');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight">Administración</h1>
          <p className="text-sm text-slate-400 font-medium">
            Usuarios, recuperación de acceso y códigos de invitación para registrarse.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTab('users')} className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition ${chip(tab === 'users', 'emerald')}`}>
            <Users className="w-3.5 h-3.5" /> Usuarios
          </button>
          <button onClick={() => setTab('codes')} className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition ${chip(tab === 'codes', 'cyan')}`}>
            <Ticket className="w-3.5 h-3.5" /> Códigos de invitación
          </button>
        </div>
      </div>

      {tab === 'users' ? <UsersTab /> : <CodesTab />}
    </div>
  );
}

// ==================== Usuarios ====================

function UsersTab() {
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const usersQuery = useQuery({ queryKey: ['admin-users'], queryFn: adminService.listUsers });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [reset, setReset] = useState<PasswordResetResult | null>(null);
  const [passkeysOf, setPasskeysOf] = useState<UserProfile | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin-users'] });
  const onError = (e: unknown) => setMsg({ ok: false, text: apiError(e, 'No se pudo completar la acción.') });

  const resetPassword = useMutation({
    mutationFn: (u: UserProfile) => adminService.resetPassword(u.id),
    onSuccess: (r) => {
      setReset(r);
      refresh();
    },
    onError,
  });
  const setEnabled = useMutation({
    mutationFn: (u: UserProfile) => adminService.setEnabled(u.id, !u.enabled),
    onSuccess: (u) => {
      setMsg({ ok: true, text: u.enabled ? `@${u.username} desbloqueado.` : `@${u.username} bloqueado; sus sesiones se cerraron.` });
      refresh();
    },
    onError,
  });
  const setAdmin = useMutation({
    mutationFn: (u: UserProfile) => adminService.setAdmin(u.id, !u.admin),
    onSuccess: (u) => {
      setMsg({ ok: true, text: u.admin ? `@${u.username} ahora es administrador.` : `@${u.username} ya no es administrador.` });
      refresh();
    },
    onError,
  });
  const deleteUser = useMutation({
    mutationFn: (u: UserProfile) => adminService.deleteUser(u.id),
    onSuccess: () => {
      setMsg({ ok: true, text: 'Usuario eliminado con todos sus datos.' });
      refresh();
    },
    onError,
  });

  if (usersQuery.isLoading) return <Loader2 className="w-6 h-6 animate-spin text-slate-400" />;
  const users = usersQuery.data ?? [];

  return (
    <div className="space-y-3">
      {msg && (
        <p className={`p-3 rounded-xl text-xs font-semibold border ${msg.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
          {msg.text}
        </p>
      )}

      {users.map((u) => {
        const isMe = String(u.id) === me?.id;
        return (
          <div key={u.id} className="glass-card rounded-2xl p-4 border border-slate-800 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black uppercase shrink-0 ${u.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-500'}`}>
                {(u.displayName || u.username).substring(0, 2)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-sm font-black text-white truncate">{u.displayName || u.username}</p>
                  <span className="text-[11px] text-slate-400 font-semibold">@{u.username}</span>
                  {isMe && <Badge cls="bg-slate-800 text-slate-300 border-slate-700">Tú</Badge>}
                  {u.admin && <Badge cls="bg-amber-500/15 text-amber-300 border-amber-500/30">Admin</Badge>}
                  {!u.enabled && <Badge cls="bg-rose-500/15 text-rose-300 border-rose-500/30">Bloqueado</Badge>}
                  {u.mustChangePassword && <Badge cls="bg-amber-500/15 text-amber-300 border-amber-500/30">Contraseña temporal</Badge>}
                </div>
                <p className="text-[11px] text-slate-400 font-medium truncate">
                  {u.email} · {u.passkeyCount} passkey{u.passkeyCount === 1 ? '' : 's'} · Alta {formatDateTime(u.createdAt)}
                  {u.lastLoginAt ? ` · Último acceso ${formatDateTime(u.lastLoginAt)}` : ' · Sin accesos'}
                </p>
              </div>
            </div>

            {isMe ? (
              <p className="text-[11px] text-slate-500 font-semibold">Gestiona tu cuenta desde Mi Perfil</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                <Action
                  icon={<KeyRound className="w-3.5 h-3.5" />}
                  label="Restablecer contraseña"
                  color="emerald"
                  busy={resetPassword.isPending && resetPassword.variables?.id === u.id}
                  onClick={() => {
                    if (window.confirm(`¿Generar una contraseña temporal para @${u.username}? Se cerrarán sus sesiones.`)) {
                      setMsg(null);
                      resetPassword.mutate(u);
                    }
                  }}
                />
                <Action
                  icon={<Fingerprint className="w-3.5 h-3.5" />}
                  label="Passkeys"
                  color="cyan"
                  onClick={() => setPasskeysOf(u)}
                />
                <Action
                  icon={u.enabled ? <Ban className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  label={u.enabled ? 'Bloquear' : 'Desbloquear'}
                  color="amber"
                  busy={setEnabled.isPending && setEnabled.variables?.id === u.id}
                  onClick={() => {
                    if (!u.enabled || window.confirm(`¿Bloquear a @${u.username}? No podrá entrar y se cerrarán sus sesiones.`)) {
                      setMsg(null);
                      setEnabled.mutate(u);
                    }
                  }}
                />
                <Action
                  icon={u.admin ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  label={u.admin ? 'Quitar admin' : 'Hacer admin'}
                  color="amber"
                  busy={setAdmin.isPending && setAdmin.variables?.id === u.id}
                  onClick={() => {
                    if (window.confirm(u.admin ? `¿Quitar el rol de administrador a @${u.username}?` : `¿Dar acceso de administrador a @${u.username}?`)) {
                      setMsg(null);
                      setAdmin.mutate(u);
                    }
                  }}
                />
                <Action
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  label="Eliminar"
                  color="rose"
                  busy={deleteUser.isPending && deleteUser.variables?.id === u.id}
                  onClick={() => {
                    const typed = window.prompt(
                      `Se eliminará @${u.username} con todas sus cuentas, movimientos y datos. Escribe su usuario para confirmar:`
                    );
                    if (typed !== null) {
                      if (typed.trim() === u.username) {
                        setMsg(null);
                        deleteUser.mutate(u);
                      } else {
                        setMsg({ ok: false, text: 'El usuario no coincide; no se eliminó nada.' });
                      }
                    }
                  }}
                />
              </div>
            )}
          </div>
        );
      })}

      {reset && <TemporaryPasswordModal result={reset} onClose={() => setReset(null)} />}
      {passkeysOf && <UserPasskeysModal user={passkeysOf} onClose={() => { setPasskeysOf(null); refresh(); }} />}
    </div>
  );
}

function Badge({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider border ${cls}`}>{children}</span>;
}

const ACTION_COLORS: Record<string, string> = {
  emerald: 'hover:text-emerald-300 hover:border-emerald-500/40 [&>svg]:text-emerald-400',
  cyan: 'hover:text-cyan-300 hover:border-cyan-500/40 [&>svg]:text-cyan-400',
  amber: 'hover:text-amber-300 hover:border-amber-500/40 [&>svg]:text-amber-400',
  rose: 'hover:text-rose-300 hover:border-rose-500/40 [&>svg]:text-rose-400',
};

function Action({ icon, label, color, busy, onClick }: { icon: React.ReactNode; label: string; color: string; busy?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-300 border border-slate-800 flex items-center gap-1.5 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 ${ACTION_COLORS[color]}`}
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : icon}
      {label}
    </button>
  );
}

function Modal({ title, icon, onClose, children }: { title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[99999] bg-[#0b0f19]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0f172a] border border-slate-800 rounded-3xl p-6 shadow-2xl max-w-lg w-full">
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

function SecretBox({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-900 border border-slate-700/80">
      <code className="flex-1 font-mono font-black text-base text-emerald-300 tracking-wider break-all select-all">{value}</code>
      <button
        onClick={async () => setCopied(await copy(value))}
        className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition shrink-0"
        title="Copiar"
      >
        {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
      </button>
    </div>
  );
}

function TemporaryPasswordModal({ result, onClose }: { result: PasswordResetResult; onClose: () => void }) {
  return (
    <Modal
      title="Contraseña temporal"
      onClose={onClose}
      icon={<div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"><KeyRound className="w-5 h-5" /></div>}
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-400 font-medium">
          Entrégale esta contraseña a <span className="font-bold text-white">@{result.username}</span> por un medio seguro.
          Al entrar tendrá que elegir una nueva. Sus sesiones abiertas ya se cerraron.
        </p>
        <SecretBox value={result.temporaryPassword} />
        <p className="text-[11px] text-amber-400 font-bold">Solo se muestra esta vez.</p>
        <button onClick={onClose} className="w-full btn-emerald py-2.5 rounded-xl text-sm font-bold active:scale-[0.98] transition-all duration-200">
          Listo
        </button>
      </div>
    </Modal>
  );
}

function UserPasskeysModal({ user, onClose }: { user: UserProfile; onClose: () => void }) {
  const queryClient = useQueryClient();
  const key = ['admin-passkeys', user.id];
  const passkeys = useQuery({ queryKey: key, queryFn: () => adminService.listPasskeys(user.id) });
  const [error, setError] = useState<string | null>(null);
  const removeOne = useMutation({
    mutationFn: (id: number) => adminService.deletePasskey(user.id, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
    onError: (e) => setError(apiError(e, 'No se pudo eliminar la passkey.')),
  });
  const removeAll = useMutation({
    mutationFn: () => adminService.deleteAllPasskeys(user.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
    onError: (e) => setError(apiError(e, 'No se pudieron eliminar las passkeys.')),
  });
  const list = passkeys.data ?? [];

  return (
    <Modal
      title={`Passkeys de @${user.username}`}
      onClose={onClose}
      icon={<div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400"><Fingerprint className="w-5 h-5" /></div>}
    >
      <div className="space-y-3">
        <p className="text-xs text-slate-400 font-medium">
          Si perdió su dispositivo, elimina la passkey para que nadie pueda usarla. Podrá entrar con su contraseña y registrar una nueva.
        </p>
        {error && <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">{error}</p>}
        {passkeys.isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
        ) : list.length === 0 ? (
          <p className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-400 font-medium">No tiene passkeys registradas.</p>
        ) : (
          <ul className="space-y-2 max-h-72 overflow-y-auto">
            {list.map((p) => (
              <li key={p.id} className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-3">
                <Fingerprint className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white truncate">{p.name}</p>
                  <p className="text-[10px] text-slate-400 font-semibold">
                    Creada {formatDateTime(p.createdAt)} · {p.lastUsedAt ? `Último uso ${formatDateTime(p.lastUsedAt)}` : 'Sin usar'}
                  </p>
                </div>
                <button
                  onClick={() => window.confirm(`¿Eliminar la passkey "${p.name}"?`) && removeOne.mutate(p.id)}
                  disabled={removeOne.isPending}
                  className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg transition disabled:opacity-50"
                  title="Eliminar"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {list.length > 1 && (
          <button
            onClick={() => window.confirm(`¿Eliminar las ${list.length} passkeys de @${user.username}?`) && removeAll.mutate()}
            disabled={removeAll.isPending}
            className="w-full py-2.5 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all duration-200 disabled:opacity-50"
          >
            {removeAll.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Eliminar todas
          </button>
        )}
      </div>
    </Modal>
  );
}

// ==================== Códigos de invitación ====================

function CodesTab() {
  const queryClient = useQueryClient();
  const codesQuery = useQuery({ queryKey: ['admin-codes'], queryFn: adminService.listCodes });
  const [note, setNote] = useState('');
  const [days, setDays] = useState(7);
  const [created, setCreated] = useState<RegistrationCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const create = useMutation({
    mutationFn: () => adminService.createCode(note.trim(), days),
    onSuccess: (c) => {
      setCreated(c);
      setNote('');
      setLinkCopied(false);
      queryClient.invalidateQueries({ queryKey: ['admin-codes'] });
    },
    onError: (e) => setError(apiError(e, 'No se pudo generar el código.')),
  });
  const revoke = useMutation({
    mutationFn: (id: number) => adminService.revokeCode(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-codes'] }),
    onError: (e) => setError(apiError(e, 'No se pudo revocar el código.')),
  });

  const registerLink = (code: string) => `${window.location.origin}/register?code=${encodeURIComponent(code)}`;

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-2xl p-5 border border-slate-800">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Ticket className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-white">Generar código</h2>
            <p className="text-[11px] text-slate-400 font-medium">
              Cada código sirve para crear una sola cuenta. Solo se muestra completo al generarlo.
            </p>
          </div>
        </div>
        <form
          className="flex flex-col sm:flex-row gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            create.mutate();
          }}
        >
          <input
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Para quién es (opcional)"
            className="flex-1 px-3.5 py-2.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-cyan-500"
          />
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-3 py-2.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-cyan-500"
          >
            {[1, 3, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                Vence en {d} día{d === 1 ? '' : 's'}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={create.isPending}
            className="px-4 py-2.5 rounded-xl text-sm font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 flex items-center justify-center gap-2 active:scale-[0.98] transition-all duration-200 disabled:opacity-50"
          >
            {create.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Generar
          </button>
        </form>

        {created?.code && (
          <div className="mt-4 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/30 space-y-2.5">
            <p className="text-xs text-emerald-300 font-bold">
              Código generado{created.note ? ` para ${created.note}` : ''}. Vence {formatDateTime(created.expiresAt)}.
            </p>
            <SecretBox value={created.code} />
            <button
              onClick={async () => setLinkCopied(await copy(registerLink(created.code!)))}
              className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5"
            >
              {linkCopied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {linkCopied ? 'Enlace copiado' : 'Copiar enlace de registro con el código'}
            </button>
            <p className="text-[11px] text-amber-400 font-bold">Guárdalo o compártelo ahora: después solo verás sus últimos 4 caracteres.</p>
          </div>
        )}
        {error && <p className="mt-3 text-[11px] text-rose-400 font-bold">{error}</p>}
      </section>

      <section className="space-y-2">
        {codesQuery.isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
        ) : (codesQuery.data ?? []).length === 0 ? (
          <p className="text-xs text-slate-400 font-medium">Aún no has generado códigos.</p>
        ) : (
          (codesQuery.data ?? []).map((c) => {
            const st = STATUS_LABEL[c.status];
            return (
              <div key={c.id} className="glass-card rounded-xl p-3.5 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <code className="font-mono font-black text-sm text-slate-200">MV-••••-••••-{c.codeHint}</code>
                    <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider border ${st.cls}`}>{st.text}</span>
                    {c.note && <span className="text-xs text-slate-300 font-semibold truncate">{c.note}</span>}
                  </div>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                    Creado {formatDateTime(c.createdAt)}
                    {c.createdBy ? ` por @${c.createdBy}` : ''}
                    {c.status === 'USED' && c.usedAt
                      ? ` · Usado ${formatDateTime(c.usedAt)}${c.usedBy ? ` por @${c.usedBy}` : ''}`
                      : ` · Vence ${formatDateTime(c.expiresAt)}`}
                  </p>
                </div>
                {c.status === 'PENDING' && (
                  <button
                    onClick={() => window.confirm('¿Revocar este código? Ya no servirá para registrarse.') && revoke.mutate(c.id)}
                    disabled={revoke.isPending}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-300 border border-slate-800 hover:text-rose-300 hover:border-rose-500/40 flex items-center gap-1.5 self-end sm:self-auto active:scale-[0.98] transition-all duration-200"
                  >
                    <Ban className="w-3.5 h-3.5 text-rose-400" /> Revocar
                  </button>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
