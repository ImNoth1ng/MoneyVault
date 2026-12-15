import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Users, Link2, Copy, Check, Ban, UserMinus, Crown, Clock, AlertCircle } from 'lucide-react';
import { Account, AccountInvitation, InvitationStatus } from '../../types';
import { useAccountInvitations, useCreateInvitation, useRemoveMember, useRevokeInvitation } from '../../hooks/useSharing';
import { invitationLink } from '../../services/sharingService';
import { formatCurrency } from '../../utils/formatters';

const STATUS_STYLE: Record<InvitationStatus, { label: string; className: string }> = {
  PENDING: { label: 'Vigente', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  USED: { label: 'Usada', className: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  EXPIRED: { label: 'Expirada', className: 'bg-slate-800 text-slate-400 border-slate-700' },
  REVOKED: { label: 'Cancelada', className: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

const formatDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';

interface ShareAccountModalProps {
  account: Account | null;
  onClose: () => void;
}

/** El dueño genera invitaciones de un solo uso, ve su estado y administra a los miembros. */
export const ShareAccountModal = ({ account, onClose }: ShareAccountModalProps) => {
  const [target, setTarget] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  const isOwner = account?.role !== 'MEMBER';
  const { data: invitations = [] } = useAccountInvitations(account?.id, Boolean(account) && isOwner);
  const createMutation = useCreateInvitation();
  const revokeMutation = useRevokeInvitation();
  const removeMemberMutation = useRemoveMember();

  if (!account) return null;

  const members = account.members ?? [];
  const pending = invitations.filter((i) => i.status === 'PENDING');
  const history = invitations.filter((i) => i.status !== 'PENDING').slice(0, 5);

  const apiError = (err: any, fallback: string) => setError(err?.response?.data?.message || fallback);

  const handleCreate = async () => {
    setError(null);
    try {
      const inv = await createMutation.mutateAsync({ accountId: account.id, target });
      setTarget('');
      if (inv.token) await copy(inv);
    } catch (err) {
      apiError(err, 'No se pudo crear la invitación');
    }
  };

  const copy = async (inv: AccountInvitation) => {
    if (!inv.token) return;
    try {
      await navigator.clipboard.writeText(invitationLink(inv.token));
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // El portapapeles puede no estar disponible (http); el enlace sigue visible para copiarlo a mano
    }
  };

  const handleRevoke = async (inv: AccountInvitation) => {
    setError(null);
    try {
      await revokeMutation.mutateAsync({ accountId: account.id, invitationId: inv.id });
    } catch (err) {
      apiError(err, 'No se pudo cancelar la invitación');
    }
  };

  const handleRemove = async (userId: string | number, username: string) => {
    if (!window.confirm(`¿Quitar a ${username} de "${account.name}"? Sus movimientos ya registrados se conservan.`)) return;
    setError(null);
    try {
      await removeMemberMutation.mutateAsync({ accountId: account.id, userId });
    } catch (err) {
      apiError(err, 'No se pudo quitar al miembro');
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-[#0b0f19]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0f172a] border border-slate-800 rounded-3xl p-6 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white tracking-tight">Compartir cuenta</h3>
              <p className="text-xs text-slate-400 font-medium">
                {account.name} • <span className="font-mono">{formatCurrency(Number(account.currentBalance) || 0, account.currency)}</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-[11px] text-cyan-200 font-medium leading-relaxed flex gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-cyan-400" />
          <span>
            Los miembros pueden registrar movimientos y transferir desde sus cuentas a esta. Todos ven todos los movimientos de la cuenta.
            El saldo de una cuenta compartida no suma al dinero libre de nadie: aparece en "Cuentas compartidas".
          </span>
        </div>

        {error && <p className="text-xs font-bold text-rose-300">{error}</p>}

        {/* MIEMBROS */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Miembros</p>
          {members.length === 0 ? (
            <p className="text-xs text-slate-500 font-medium">Aún no compartes esta cuenta con nadie.</p>
          ) : (
            <div className="space-y-1.5">
              {members.map((m) => (
                <div key={m.userId} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                  <span className="flex items-center gap-2 text-sm font-bold text-white">
                    {m.role === 'OWNER' ? <Crown className="w-4 h-4 text-amber-400" /> : <Users className="w-4 h-4 text-cyan-400" />}
                    {m.username}
                    <span className="text-[10px] font-semibold text-slate-500">{m.role === 'OWNER' ? 'Dueño' : 'Miembro'}</span>
                  </span>
                  {isOwner && m.role !== 'OWNER' && (
                    <button
                      onClick={() => handleRemove(m.userId, m.username)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg"
                      title="Quitar miembro"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {isOwner && (
          <>
            {/* NUEVA INVITACIÓN */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Nueva invitación</p>
              <div className="flex gap-2">
                <input
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="Usuario o correo (opcional)"
                  className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700/80 rounded-xl text-white text-sm font-semibold placeholder:text-slate-500"
                />
                <button
                  onClick={handleCreate}
                  disabled={createMutation.isPending}
                  className="px-3 py-2 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/30 text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Link2 className="w-4 h-4" />
                  Generar enlace
                </button>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">
                Cada enlace funciona una sola vez y vence en 72 horas. Si indicas un usuario o correo, solo esa persona podrá usarlo.
              </p>
            </div>

            {pending.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Invitaciones vigentes</p>
                {pending.map((inv) => (
                  <div key={inv.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-300 font-semibold truncate">
                        {inv.targetUsernameOrEmail ? `Para ${inv.targetUsernameOrEmail}` : 'Cualquier usuario con el enlace'}
                      </span>
                      <span className="flex items-center gap-1 text-slate-500 font-semibold flex-shrink-0">
                        <Clock className="w-3 h-3" /> vence {formatDateTime(inv.expiresAt)}
                      </span>
                    </div>
                    {inv.token && (
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 min-w-0 truncate px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-cyan-300 font-mono select-all">
                          {invitationLink(inv.token)}
                        </code>
                        <button
                          onClick={() => copy(inv)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                          title="Copiar enlace"
                        >
                          {copiedId === inv.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleRevoke(inv)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Cancelar invitación"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {history.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Historial</p>
                {history.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between text-[11px] gap-2">
                    <span className="text-slate-400 font-medium truncate">
                      {formatDateTime(inv.createdAt)}
                      {inv.usedByUsername ? ` • aceptada por ${inv.usedByUsername}` : inv.targetUsernameOrEmail ? ` • para ${inv.targetUsernameOrEmail}` : ''}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full border font-bold text-[10px] ${STATUS_STYLE[inv.status].className}`}>
                      {STATUS_STYLE[inv.status].label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
};
