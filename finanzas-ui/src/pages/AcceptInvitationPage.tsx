import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Users, CheckCircle2, AlertCircle, Clock, ArrowRight } from 'lucide-react';
import { useAcceptInvitation, useInvitationPreview } from '../hooks/useSharing';
import { getAccountTypeLabel } from '../utils/formatters';

const STATUS_MESSAGE: Record<string, string> = {
  USED: 'Esta invitación ya fue utilizada. Pide una nueva al dueño de la cuenta.',
  EXPIRED: 'Esta invitación expiró. Pide una nueva al dueño de la cuenta.',
  REVOKED: 'El dueño de la cuenta canceló esta invitación.',
};

export default function AcceptInvitationPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { data: invitation, isLoading, error: previewError } = useInvitationPreview(token);
  const acceptMutation = useAcceptInvitation();
  const [error, setError] = useState<string | null>(null);
  const [acceptedName, setAcceptedName] = useState<string | null>(null);

  const handleAccept = async () => {
    if (!token) return;
    setError(null);
    try {
      const account = await acceptMutation.mutateAsync(token);
      setAcceptedName(account.name);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'No se pudo aceptar la invitación');
    }
  };

  const unavailable = invitation && invitation.status !== 'PENDING' ? STATUS_MESSAGE[invitation.status] : null;

  return (
    <div className="max-w-md mx-auto mt-8">
      <div className="glass-card rounded-3xl p-6 border border-cyan-500/20 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white tracking-tight">Invitación a cuenta compartida</h2>
            <p className="text-xs text-slate-400 font-medium">Únete para ver y registrar movimientos en esta cuenta</p>
          </div>
        </div>

        {isLoading && <p className="text-sm text-slate-400">Cargando invitación...</p>}

        {previewError && !isLoading && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm font-semibold flex gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            La invitación no existe o el enlace está incompleto.
          </div>
        )}

        {invitation && (
          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cuenta</p>
            <p className="text-lg font-extrabold text-white">{invitation.accountName}</p>
            <p className="text-xs text-slate-400 font-medium">
              {getAccountTypeLabel(invitation.accountType)} • Invita <span className="text-cyan-300 font-bold">{invitation.invitedByUsername}</span>
            </p>
            {invitation.status === 'PENDING' && (
              <p className="text-[11px] text-slate-500 font-semibold flex items-center gap-1 pt-1">
                <Clock className="w-3 h-3" />
                Vence {new Date(invitation.expiresAt).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
          </div>
        )}

        {acceptedName ? (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm font-semibold flex gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              Ahora eres miembro de "{acceptedName}". Su saldo aparece en "Cuentas compartidas" y no suma a tu dinero libre.
            </div>
            <button
              onClick={() => navigate('/accounts?type=SHARED')}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2"
            >
              Ver cuentas compartidas <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          invitation && (
            <>
              {(unavailable || error) && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm font-semibold flex gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  {error || unavailable}
                </div>
              )}
              {!unavailable && (
                <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                  Al aceptar, podrás registrar movimientos y transferir desde tus cuentas a esta. Todos los miembros verán todos sus movimientos.
                  Esta invitación solo puede usarse una vez.
                </p>
              )}
              <div className="flex gap-2">
                <Link
                  to="/"
                  className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 font-bold text-sm text-center"
                >
                  Volver
                </Link>
                {!unavailable && (
                  <button
                    onClick={handleAccept}
                    disabled={acceptMutation.isPending}
                    className="flex-1 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm disabled:opacity-50"
                  >
                    {acceptMutation.isPending ? 'Uniéndote...' : 'Aceptar invitación'}
                  </button>
                )}
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
