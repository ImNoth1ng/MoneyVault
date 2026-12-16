import { ReactNode, useEffect, useState } from 'react';
import { Menu, X, LogOut, BarChart3, Wallet, Users, DollarSign, Camera, CreditCard, Banknote, TrendingUp, ArrowLeftRight, Link2, Sun, Moon, UserCog, ShieldCheck, LayoutGrid } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { extractInvitationToken } from '../../services/sharingService';
import { useAuthStore } from '../../store/authStore';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChangePasswordModal } from '../features/ChangePasswordModal';
import packageMetadata from '../../../package.json';

interface NavItem {
  icon: ReactNode;
  label: string;
  shortLabel: string;
  href: string;
}

export const MainLayout = () => {
  // Abierto en escritorio; en tablets (md–lg) arranca colapsado para dejar espacio al contenido
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 1024px)').matches
  );
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const displayName = user?.displayName || user?.username || 'Usuario';
  const { theme, toggleTheme } = useThemeStore();
  const isLight = theme === 'LIGHT';
  const themeLabel = isLight ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro';
  const location = useLocation();
  const navigate = useNavigate();

  // Unirse a una cuenta compartida pegando el código o el enlace de invitación
  const joinWithCode = () => {
    const value = window.prompt('Pega el código o el enlace de invitación a la cuenta compartida');
    const token = value ? extractInvitationToken(value) : '';
    if (token) navigate(`/invitaciones/${encodeURIComponent(token)}`);
  };

  const navItems: NavItem[] = [
    { icon: <BarChart3 className="w-5 h-5" />, label: 'Dashboard', shortLabel: 'Dashboard', href: '/' },
    { icon: <Wallet className="w-5 h-5" />, label: 'Cuentas de Débito', shortLabel: 'Débito', href: '/accounts?type=DEBIT' },
    { icon: <CreditCard className="w-5 h-5" />, label: 'Tarjetas de Crédito', shortLabel: 'Crédito', href: '/accounts?type=CREDIT' },
    { icon: <Banknote className="w-5 h-5" />, label: 'Efectivo', shortLabel: 'Efectivo', href: '/accounts?type=CASH' },
    { icon: <TrendingUp className="w-5 h-5" />, label: 'Inversiones', shortLabel: 'Inversiones', href: '/inversiones' },
    { icon: <ArrowLeftRight className="w-5 h-5" />, label: 'Movimientos', shortLabel: 'Movimientos', href: '/movimientos' },
    { icon: <Users className="w-5 h-5" />, label: 'Deudores y Tickets', shortLabel: 'Deudores', href: '/debtors' },
    { icon: <Camera className="w-5 h-5" />, label: 'Snapshots e Histórico', shortLabel: 'Snapshots', href: '/snapshots' },
  ];

  // Secciones de cuenta: fuera del dock móvil (se llega desde los botones del header)
  const accountItems: NavItem[] = [
    { icon: <UserCog className="w-5 h-5" />, label: 'Mi Perfil', shortLabel: 'Perfil', href: '/perfil' },
    ...(user?.isAdmin
      ? [{ icon: <ShieldCheck className="w-5 h-5" />, label: 'Administración', shortLabel: 'Admin', href: '/admin' }]
      : []),
  ];

  const getCurrentSection = () => {
    const currentPathWithQuery = location.pathname + location.search;
    const allItems = [...navItems, ...accountItems];
    const match = allItems.find((item) => item.href === currentPathWithQuery);
    if (match) return match;
    const matchPath = allItems.find((item) => item.href.split('?')[0] === location.pathname);
    if (matchPath) return matchPath;
    return { icon: <DollarSign className="w-4 h-4 text-emerald-400" />, label: 'Control Financiero', shortLabel: 'Inicio', href: '/' };
  };

  const currentSection = getCurrentSection();

  const currentPathWithQuery = location.pathname + location.search;
  const isItemActive = (item: NavItem) => location.pathname === item.href || currentPathWithQuery === item.href;

  // Dock móvil: accesos principales + "Más" con el resto de secciones
  const dockHrefs = ['/', '/accounts?type=DEBIT', '/accounts?type=CREDIT', '/movimientos'];
  const dockItems = navItems.filter((item) => dockHrefs.includes(item.href));
  const moreItems = [...navItems.filter((item) => !dockHrefs.includes(item.href)), ...accountItems];
  const isMoreActive = moreItems.some(isItemActive);

  // Cerrar la hoja "Más" al navegar y bloquear el scroll de fondo mientras está abierta
  useEffect(() => {
    setIsMoreOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isMoreOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsMoreOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [isMoreOpen]);

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 font-sans flex flex-col md:flex-row relative overflow-x-clip selection:bg-emerald-500/30 selection:text-emerald-100">
      {/* CONTINUOUS ELEGANT GLASS ORBS (Green & Cyan) */}
      <div className="floating-orb-green" />
      <div className="floating-orb-cyan" />

      {/* DESKTOP SIDEBAR (Liquid Glass) */}
      <aside
        className={`hidden md:flex flex-col justify-between fixed left-0 top-0 h-full z-40 glass-panel transition-all duration-300 ${
          isSidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="flex items-center justify-between h-20 px-5 border-b border-slate-800">
            {isSidebarOpen ? (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white flex items-center justify-center font-black text-lg shadow-md">
                  <DollarSign className="w-6 h-6 stroke-[3]" />
                </div>
                <div>
                  <span className="font-black text-xl tracking-tight text-white block leading-tight">
                    Money<span className="text-emerald-400">Vault</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                    Control Financiero
                  </span>
                </div>
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white flex items-center justify-center font-black text-lg shadow-md mx-auto">
                <DollarSign className="w-6 h-6 stroke-[3]" />
              </div>
            )}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label={isSidebarOpen ? 'Colapsar menú' : 'Expandir menú'}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
            >
              {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Nav Items */}
          <nav className="p-3 space-y-1 mt-2 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = isItemActive(item);

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                  title={item.label}
                >
                  <span className={isActive ? 'text-emerald-400' : 'text-slate-400'}>{item.icon}</span>
                  {isSidebarOpen && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-slate-800 space-y-1">
              {accountItems.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                    title={item.label}
                  >
                    <span className={isActive ? 'text-emerald-400' : 'text-slate-400'}>{item.icon}</span>
                    {isSidebarOpen && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Desktop User Section */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          {isSidebarOpen && (
            <Link
              to="/perfil"
              title="Mi perfil"
              className="p-3 bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 hover:bg-slate-800/80 rounded-xl flex items-center gap-3 backdrop-blur-md transition active:scale-[0.98]"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-black uppercase shadow-md">
                {displayName.substring(0, 2)}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-white truncate">{displayName}</p>
                <p className="text-[10px] text-emerald-400 truncate font-semibold">Sesión Activa</p>
              </div>
            </Link>
          )}
          <button
            onClick={() => void toggleTheme()}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-slate-400 hover:text-amber-400 hover:bg-slate-800/80 transition text-xs font-bold"
            title={themeLabel}
          >
            {isLight ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
            {isSidebarOpen && <span>{isLight ? 'Tema oscuro' : 'Tema claro'}</span>}
          </button>
          <button
            onClick={joinWithCode}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-slate-400 hover:text-cyan-400 hover:bg-slate-800/80 transition text-xs font-bold"
            title="Unirme a una cuenta compartida con código"
          >
            <Link2 className="w-4 h-4 text-cyan-400" />
            {isSidebarOpen && <span>Unirme con código</span>}
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-slate-400 hover:text-emerald-400 hover:bg-slate-800/80 transition text-xs font-bold"
          >
            <LogOut className="w-4 h-4" />
            {isSidebarOpen && <span>Cerrar sesión</span>}
          </button>
          <div
            className={`pt-2 border-t border-slate-800 text-[10px] text-slate-500 ${
              isSidebarOpen ? 'text-left' : 'text-center'
            }`}
            title={`${packageMetadata.versionName} · v${packageMetadata.version}`}
          >
            <span className="font-bold text-slate-400">v{packageMetadata.version}</span>
            {isSidebarOpen && (
              <span className="ml-2 font-semibold">{packageMetadata.versionName}</span>
            )}
          </div>
        </div>
      </aside>

      {/* MOBILE TOP HEADER (respeta el notch / Dynamic Island con safe-area) */}
      <header className="md:hidden sticky top-0 z-40 w-full glass-panel border-b border-slate-800 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white flex items-center justify-center font-black shadow-md">
            <DollarSign className="w-5 h-5 stroke-[3]" />
          </div>
          <div className="min-w-0">
            <span className="font-black text-base text-white block leading-tight">
              Money<span className="text-emerald-400">Vault</span>
            </span>
            <span className="text-[10px] font-bold text-slate-400 block truncate leading-tight">{currentSection.label}</span>
          </div>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => void toggleTheme()}
            className="w-10 h-10 flex items-center justify-center text-slate-400 rounded-xl hover:bg-slate-800 transition"
            title={themeLabel}
            aria-label={themeLabel}
          >
            {isLight ? <Moon className="w-5 h-5 text-indigo-400" /> : <Sun className="w-5 h-5 text-amber-400" />}
          </button>
          <Link
            to="/perfil"
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-slate-800 transition"
            title="Mi perfil"
            aria-label="Mi perfil"
          >
            <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white flex items-center justify-center text-xs font-black uppercase shadow-inner">
              {displayName.charAt(0)}
            </span>
          </Link>
        </div>
      </header>

      {/* MAIN VIEW AREA */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 relative ${
          isSidebarOpen ? 'md:ml-64' : 'md:ml-20'
        } pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8`}
      >
        {/* Top Desktop Bar */}
        <div className="hidden md:flex h-16 glass-panel border-b border-slate-800/80 items-center justify-between px-8 sticky top-0 z-30 backdrop-blur-2xl bg-[#0b0f19]/70">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800/80 text-xs font-semibold shadow-sm">
              <span className="text-slate-400 font-extrabold tracking-tight">MoneyVault</span>
              <span className="text-slate-600 font-bold">/</span>
              <span className="flex items-center gap-2 text-slate-200 font-bold">
                <span className="p-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  {currentSection.icon}
                </span>
                <span>{currentSection.label}</span>
              </span>
            </div>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Sincronizado</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/perfil"
              className="px-3.5 py-1.5 text-xs font-bold text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800/90 border border-slate-800 hover:border-emerald-500/40 rounded-xl transition flex items-center gap-1.5 shadow-sm group"
              title="Perfil, contraseña y passkeys"
            >
              <UserCog className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="hidden lg:inline">Seguridad</span>
            </Link>

            <Link
              to="/perfil"
              className="flex items-center gap-2.5 px-3.5 py-1.5 bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 rounded-full text-xs font-bold shadow-sm transition"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white flex items-center justify-center text-[10px] font-black uppercase shadow-inner">
                {displayName.charAt(0)}
              </div>
              <span className="text-slate-200 tracking-tight">{displayName}</span>
              <span className="relative flex h-2 w-2 ml-0.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </Link>
          </div>
        </div>


        {/* Dynamic Page Content */}
        <main className="flex-1 px-4 py-5 sm:p-6 lg:p-8 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-6 sm:pr-6 lg:pl-8 lg:pr-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* HOJA "MÁS" (móvil): resto de secciones y acciones de cuenta */}
      {isMoreOpen && (
        <div className="md:hidden fixed inset-0 z-[45]" role="dialog" aria-modal="true" aria-label="Más secciones">
          <button
            className="absolute inset-0 w-full h-full bg-[#0b0f19]/70 backdrop-blur-sm cursor-default active:scale-100"
            onClick={() => setIsMoreOpen(false)}
            aria-label="Cerrar"
          />
          <div className="absolute left-2 right-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] glass-panel rounded-2xl p-3 shadow-2xl max-h-[70vh] overflow-y-auto animate-in fade-in duration-150">
            <div className="grid grid-cols-3 gap-2">
              {moreItems.map((item) => {
                const isActive = isItemActive(item);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-xl text-center border transition ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span className={isActive ? 'text-emerald-400' : 'text-slate-400'}>{item.icon}</span>
                    <span className="text-[11px] font-bold leading-tight">{item.shortLabel}</span>
                  </Link>
                );
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setIsMoreOpen(false);
                  joinWithCode();
                }}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-300 text-xs font-bold"
              >
                <Link2 className="w-4 h-4 text-cyan-400" />
                <span>Unirme con código</span>
              </button>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-300 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar sesión</span>
              </button>
            </div>
            <p className="mt-3 text-center text-[10px] text-slate-500">
              <span className="font-bold text-slate-400">v{packageMetadata.version}</span>
              <span className="ml-1.5 font-semibold">{packageMetadata.versionName}</span>
            </p>
          </div>
        </div>
      )}

      {/* DOCK INFERIOR (móvil): 4 accesos + "Más"; respeta el indicador de inicio del iPhone */}
      <nav
        className="md:hidden fixed left-2 right-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-[46] glass-panel border border-slate-800 rounded-2xl shadow-2xl p-1.5 grid grid-cols-5 gap-1"
        aria-label="Navegación principal"
      >
        {dockItems.map((item) => {
          const isActive = isItemActive(item);
          return (
            <Link
              key={item.href}
              to={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[52px] py-1.5 px-1 rounded-xl transition-all text-center border ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 font-extrabold border-emerald-500/30'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <span className={isActive ? 'text-emerald-400' : 'text-slate-400'}>{item.icon}</span>
              <span className="text-[10px] mt-0.5 font-bold tracking-tight truncate w-full">
                {item.href === '/' ? 'Inicio' : item.href === '/movimientos' ? 'Movs' : item.shortLabel}
              </span>
            </Link>
          );
        })}
        <button
          onClick={() => setIsMoreOpen((open) => !open)}
          aria-expanded={isMoreOpen}
          className={`flex flex-col items-center justify-center min-h-[52px] py-1.5 px-1 rounded-xl transition-all text-center border ${
            isMoreOpen || isMoreActive
              ? 'bg-emerald-500/15 text-emerald-300 font-extrabold border-emerald-500/30'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          {isMoreOpen ? (
            <X className="w-5 h-5 text-emerald-400" />
          ) : (
            <LayoutGrid className={`w-5 h-5 ${isMoreActive ? 'text-emerald-400' : 'text-slate-400'}`} />
          )}
          <span className="text-[10px] mt-0.5 font-bold tracking-tight">Más</span>
        </button>
      </nav>

      {/* Contraseña temporal puesta por el administrador: hay que cambiarla antes de seguir */}
      <ChangePasswordModal isOpen={!!user?.mustChangePassword} forced onClose={() => undefined} />
    </div>
  );
};
