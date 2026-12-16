import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, DollarSign, Settings2, Wallet, Gift, Coins } from 'lucide-react';
import { Card } from '../common/Card';
import { Input, Select } from '../common/FormInputs';
import { Button } from '../common/Button';
import { Account, AccountType, RewardUnit } from '../../types';
import { getAccountTypeLabel } from '../../utils/formatters';

const accountSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  type: z.enum(Object.values(AccountType) as [AccountType, ...AccountType[]]),
  currentBalance: z.coerce.number().min(0, 'El saldo no puede ser negativo'),
  creditLimit: z.coerce.number().optional(),
  paymentDueDay: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
    z.number().int().min(1, 'Día entre 1 y 31').max(31, 'Día entre 1 y 31').optional()
  ),
  cutOffDay: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
    z.number().int().min(1, 'Día entre 1 y 31').max(31, 'Día entre 1 y 31').optional()
  ),
  currency: z.string().min(3, 'La moneda es requerida').default('MXN'),
  setAside: z.boolean().default(false),
  rewardUnit: z.enum(['MONEY', 'POINTS']).optional(),
  pointValue: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
    z.number().min(0, 'El valor por punto no puede ser negativo').optional()
  ),
});

export type AccountFormData = {
  name: string;
  type: AccountType;
  currentBalance: number;
  creditLimit?: number;
  paymentDueDay?: number;
  cutOffDay?: number;
  currency: string;
  setAside: boolean;
  rewardUnit?: RewardUnit;
  pointValue?: number;
};

interface AccountModalProps {
  mode: 'create' | 'edit_balance' | 'edit_full';
  initialAccountType?: AccountType;
  account?: Account | null;
  onClose: () => void;
  onSave: (data: Partial<Account>) => void;
  isLoading?: boolean;
}

export const AccountModal = ({
  mode,
  initialAccountType = AccountType.DEBIT,
  account,
  onClose,
  onSave,
  isLoading = false,
}: AccountModalProps) => {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    reset,
  } = useForm<AccountFormData>({
    resolver: zodResolver(accountSchema) as any,
    defaultValues: {
      name: '',
      type: initialAccountType,
      currentBalance: 0,
      creditLimit: undefined,
      paymentDueDay: undefined,
      cutOffDay: undefined,
      currency: 'MXN',
      setAside: false,
      rewardUnit: 'POINTS',
      pointValue: undefined,
    },
  });

  const selectedType = watch('type');
  const selectedRewardUnit = watch('rewardUnit');
  const isRewardsType = selectedType === AccountType.REWARDS || (!!account && account.type === AccountType.REWARDS && mode === 'edit_balance');
  const isPointsUnit = isRewardsType && (selectedRewardUnit ?? account?.rewardUnit ?? 'POINTS') === 'POINTS';
  const isCreditType = selectedType === AccountType.CREDIT || String(selectedType) === 'CREDIT_CARD' || (account && (account.type === 'CREDIT' || String(account.type) === 'CREDIT_CARD'));

  useEffect(() => {
    if (account && (mode === 'edit_balance' || mode === 'edit_full')) {
      reset({
        name: account.name || '',
        type: account.type || AccountType.DEBIT,
        currentBalance: account.currentBalance ? parseFloat(String(account.currentBalance)) : 0,
        creditLimit: account.creditLimit ? parseFloat(String(account.creditLimit)) : undefined,
        paymentDueDay: account.paymentDueDay ? Number(account.paymentDueDay) : undefined,
        cutOffDay: account.cutOffDay ? Number(account.cutOffDay) : undefined,
        currency: account.currency || 'MXN',
        setAside: account.setAside === true,
        rewardUnit: (account.rewardUnit as RewardUnit) || 'POINTS',
        pointValue: account.pointValue ? Number(account.pointValue) : undefined,
      });
    }
  }, [account, mode, reset]);

  const handleFormSubmit = (data: AccountFormData) => {
    if (mode === 'edit_balance') {
      const { setAside, ...balanceData } = data;
      onSave(balanceData);
      return;
    }

    onSave(data as any);
  };

  const isBalanceMode = mode === 'edit_balance';
  const isFullMode = mode === 'edit_full';
  const isCreateMode = mode === 'create';
  const showTypeSelector = isFullMode || (isCreateMode && initialAccountType === AccountType.DEBIT);
  const isValesType = selectedType === AccountType.VALES;
  const typeOptions = isCreateMode && initialAccountType === AccountType.DEBIT
    ? [AccountType.DEBIT, AccountType.VALES, AccountType.REWARDS]
    : Object.values(AccountType);

  return (
    <div className="fixed inset-0 bg-[#0b0f19]/80 backdrop-blur-xl flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <Card className="w-full max-w-md border border-emerald-500/30 bg-[#0f172a]/95 shadow-2xl backdrop-blur-3xl">
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-800">
          <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
            {isBalanceMode ? (
              <>
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <span>{isCreditType ? 'Actualizar Deuda en Tarjeta' : 'Actualizar Saldo de Cuenta'}</span>
              </>
            ) : isFullMode ? (
              <>
                <Settings2 className="w-5 h-5 text-cyan-400" />
                <span>Configuración de Cuenta</span>
              </>
            ) : (
              <>
                <Wallet className="w-5 h-5 text-emerald-400" />
                <span>
                  {isCreditType
                    ? 'Nueva Tarjeta de Crédito'
                    : isRewardsType
                    ? 'Nueva Tarjeta de Recompensas'
                    : isValesType
                    ? 'Nuevos Vales'
                    : 'Nueva Cuenta Bancaria'}
                </span>
              </>
            )}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info header when editing balance */}
        {isBalanceMode && account && (
          <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl mb-4 text-xs space-y-1">
            <p className="font-extrabold text-white">Cuenta: <span className="text-emerald-400">{account.name}</span></p>
            <p className="text-slate-400">Tipo: <span className="font-bold text-slate-200">{account.type} ({account.currency || 'MXN'})</span></p>
          </div>
        )}

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          {(isCreateMode || isFullMode) && (
            <>
              <Input
                label="Nombre de la Cuenta"
                placeholder="Ej: Cuenta Principal"
                error={errors.name?.message}
                {...register('name')}
              />

              {showTypeSelector && (
                <Select
                  label="Tipo de Cuenta"
                  options={typeOptions.map((type) => ({
                    value: type,
                    label: getAccountTypeLabel(type),
                  }))}
                  error={errors.type?.message}
                  {...register('type')}
                />
              )}
              {!showTypeSelector && <input type="hidden" {...register('type')} />}
            </>
          )}

          {isRewardsType && (isCreateMode || isFullMode) && (
            <div className="p-3.5 bg-slate-900/80 border border-amber-500/30 rounded-xl space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5" />
                <span>¿Cómo maneja el saldo esta tarjeta?</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['MONEY', 'Dinero', 'Monedero electrónico', <DollarSign key="m" className="w-4 h-4" />],
                  ['POINTS', 'Puntos', 'Puntos acumulables', <Coins key="p" className="w-4 h-4" />],
                ] as const).map(([unit, label, hint, icon]) => (
                  <label
                    key={unit}
                    className={`cursor-pointer px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col gap-0.5 transition ${
                      (selectedRewardUnit ?? 'POINTS') === unit
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <input type="radio" value={unit} className="hidden" {...register('rewardUnit')} />
                    <span className="flex items-center gap-1.5">{icon}{label}</span>
                    <span className="text-[10px] font-medium opacity-80">{hint}</span>
                  </label>
                ))}
              </div>
              {isPointsUnit && (
                <Input
                  label="Valor por punto (opcional)"
                  type="number"
                  placeholder="Ej: 0.10"
                  step="0.0001"
                  error={errors.pointValue?.message}
                  {...register('pointValue')}
                />
              )}
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Las recompensas no son liquidez: su saldo nunca se suma al Dinero Libre del Dashboard.
              </p>
            </div>
          )}

          <Input
            label={
              isRewardsType
                ? isPointsUnit
                  ? isBalanceMode ? 'Nuevos Puntos Acumulados *' : 'Puntos Acumulados *'
                  : isBalanceMode ? 'Nuevo Saldo en Monedero *' : 'Saldo en Monedero *'
                : isCreditType
                ? isBalanceMode
                  ? "Nueva Deuda / Saldo Utilizado *"
                  : "Deuda Actual / Saldo Utilizado *"
                : isBalanceMode
                ? "Nuevo Saldo Actual *"
                : "Saldo Inicial / Actual *"
            }
            type="number"
            placeholder="0.00"
            step={isPointsUnit ? '1' : '0.01'}
            error={errors.currentBalance?.message}
            {...register('currentBalance')}
          />

          {(isCreditType || (isFullMode && !isRewardsType)) && (
            <Input
              label={isCreditType ? "Límite de Crédito *" : "Límite de Crédito (Opcional)"}
              type="number"
              placeholder="0.00"
              step="0.01"
              error={errors.creditLimit?.message}
              {...register('creditLimit')}
            />
          )}

          {isCreditType && (
            <div className="p-3.5 bg-slate-900/80 border border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                  Calendario de Corte y Fecha Límite de Pago
                </p>
                <span className="text-[10px] font-bold text-slate-400">Día del mes (1 - 31)</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Día Límite de Pago"
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Ej: 15"
                  error={errors.paymentDueDay?.message}
                  {...register('paymentDueDay')}
                />
                <Input
                  label="Día de Corte (Opcional)"
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Ej: 25"
                  error={errors.cutOffDay?.message}
                  {...register('cutOffDay')}
                />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Se mostrará en el Dashboard con semáforo de alerta: <span className="text-rose-400 font-bold">Rojo (&le; 3 días)</span>, <span className="text-amber-400 font-bold">Amarillo (4-6 días)</span> y <span className="text-emerald-400 font-bold">Verde (&gt; 6 días)</span>.
              </p>
            </div>
          )}

          {(isCreateMode || isFullMode) && (
            <>
              <Select
                label="Moneda"
                options={[
                  { value: 'MXN', label: 'MXN ($)' },
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'EUR', label: 'EUR (€)' },
                  { value: 'COP', label: 'COP ($)' },
                ]}
                {...register('currency')}
              />

              {!isRewardsType && (
              <>
              <div className="flex items-center gap-3 p-3 bg-slate-900 border border-slate-800 rounded-xl">
                <input
                  type="checkbox"
                  id="setAside"
                  className="rounded accent-emerald-500 cursor-pointer w-4 h-4"
                  {...register('setAside')}
                />
                <label htmlFor="setAside" className="text-xs font-bold text-slate-200 cursor-pointer">
                  Cuenta apartada
                </label>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Su saldo se conserva y puedes usarlo en movimientos, pero no se incluirá en el dinero disponible del Dashboard.
              </p>
              </>
              )}
            </>
          )}

          <div className="flex gap-2 pt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              isLoading={isLoading}
              className="flex-1 btn-emerald"
            >
              {isBalanceMode ? 'Actualizar Saldo' : isCreateMode ? 'Crear Cuenta' : 'Guardar Cambios'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
