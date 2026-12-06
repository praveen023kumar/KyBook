import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  ClipboardList,
  Database,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Lock,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Upload,
  UserPlus,
} from 'lucide-react';
import { KyBookLogo } from './components/ui/KyBookLogo';
import { dbClient } from './db/client';
import { fetchAppSettings, fetchOrders } from './db/queries';
import type { StorageMode } from './db/sqlite.worker';
import { useAppSettings, useImportDb } from './hooks/useKyBookQueries';
import { useIdleLock } from './hooks/useIdleLock';
import { useTheme } from './hooks/useTheme';
import { exportOrdersToCsv, setAppFormatConfig, todayIsoDate } from './utils/format';
import { BACKUP_FILE_ACCEPT, saveFileToDevice } from './utils/fileDownload';
import { SplashScreen } from './components/SplashScreen';
import { OnboardingFlow } from './components/OnboardingFlow';
import { LockScreen } from './components/LockScreen';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { OrdersView } from './components/OrdersView';
import { OrderFormPage } from './components/OrderFormPage';
import { OrderDetailPage } from './components/OrderDetailPage';
import { CustomersView } from './components/CustomersView';
import { CustomerDetailPage } from './components/CustomerDetailPage';
import { LeadsView } from './components/LeadsView';
import { LeadFormPage } from './components/LeadFormPage';
import { LeadDetailPage } from './components/LeadDetailPage';
import { ProductsView } from './components/ProductsView';
import { StatusesView } from './components/StatusesView';
import { SettingsView } from './components/SettingsView';
import { MoreView } from './components/MoreView';
import { SearchModal } from './components/SearchModal';
import { ScreenTransition } from './components/ScreenTransition';
import { toast } from './components/ui/Toast';

type AppPhase = 'splash' | 'getting_started' | 'setup' | 'locked' | 'ready';

const PRIMARY_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/orders', label: 'Orders', icon: ClipboardList },
  { to: '/more', label: 'More', icon: Menu },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/calendar': 'Calendar',
  '/orders': 'Orders',
  '/orders/new': 'New Order',
  '/leads': 'Leads',
  '/leads/new': 'New Lead',
  '/more': 'More',
  '/customers': 'Customers',
  '/products': 'Products',
  '/statuses': 'Order Statuses',
  '/settings': 'Settings',
};

export function App() {
  const [phase, setPhase] = useState<AppPhase>('splash');
  const [isInitializing, setIsInitializing] = useState(false);
  const [initError, setInitError] = useState('');
  const [storageMode, setStorageMode] = useState<StorageMode>('opfs-sahpool');
  const [searchOpen, setSearchOpen] = useState(false);

  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dbBooted = phase === 'setup' || phase === 'locked' || phase === 'ready';
  const { data: settings } = useAppSettings(dbBooted);
  const importDb = useImportDb();

  useEffect(() => {
    if (!settings) return;
    setAppFormatConfig({
      currencySymbol: settings.currency_symbol,
      dateFormat: settings.date_format,
    });
  }, [settings]);

  const handleExportCsv = async () => {
    const allOrders = await fetchOrders();
    exportOrdersToCsv(allOrders);
    toast.success('Orders exported to CSV.');
  };

  // Launch sequence: Splash -> check if local DB exists (no localStorage!)
  useEffect(() => {
    let mounted = true;
    const minSplash = new Promise((r) => setTimeout(r, 900));

    (async () => {
      try {
        const [exists] = await Promise.all([
          dbClient.hasExistingDatabase(),
          minSplash,
        ]);
        if (!mounted) return;

        if (!exists) {
          setPhase('getting_started');
          return;
        }

        const res = await dbClient.init();
        if (!mounted) return;
        setStorageMode(res.storageMode);

        const existingSettings = await fetchAppSettings();
        if (!mounted) return;

        if (!existingSettings) {
          setPhase('setup');
        } else if (existingSettings.pin_hash) {
          setPhase('locked');
        } else {
          setPhase('ready');
        }
      } catch (err) {
        if (!mounted) return;
        setInitError(
          err instanceof Error ? err.message : 'Unable to open your device ledger.'
        );
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Idle auto-lock when ready and PIN is configured
  useIdleLock(
    phase === 'ready' && Boolean(settings?.pin_hash),
    settings?.idle_timeout_minutes ?? 5,
    () => setPhase('locked')
  );

  // Scroll to top whenever the route or app phase changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname, phase]);

  // Cmd+K / Ctrl+K shortcut for global search
  useEffect(() => {
    if (phase !== 'ready') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  const handleGetStarted = async () => {
    setIsInitializing(true);
    setInitError('');
    try {
      const res = await dbClient.init();
      setStorageMode(res.storageMode);
      const existingSettings = await fetchAppSettings();
      if (!existingSettings) {
        setPhase('setup');
      } else if (existingSettings.pin_hash) {
        setPhase('locked');
      } else {
        setPhase('ready');
      }
    } catch (err) {
      setInitError(
        err instanceof Error ? err.message : 'Unable to initialize device storage.'
      );
    } finally {
      setIsInitializing(false);
    }
  };

  const handleOnboardingRestore = async (file: File) => {
    setIsInitializing(true);
    setInitError('');
    try {
      const res = await dbClient.init();
      setStorageMode(res.storageMode);
      const buffer = await file.arrayBuffer();
      await importDb.mutateAsync(new Uint8Array(buffer));
      const existingSettings = await fetchAppSettings();
      if (!existingSettings) {
        setPhase('setup');
      } else if (existingSettings.pin_hash) {
        setPhase('locked');
      } else {
        setPhase('ready');
      }
    } catch (err) {
      setInitError(
        err instanceof Error ? err.message : 'Unable to restore backup file.'
      );
    } finally {
      setIsInitializing(false);
    }
  };

  const handleBackupData = async () => {
    try {
      const bytes = await dbClient.exportDb();
      const result = await saveFileToDevice(
        bytes,
        `kybook-backup-${todayIsoDate()}.kybook`,
        'application/octet-stream'
      );
      if (result === 'saved') {
        toast.success('Backup file saved to your device.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save backup file.');
    }
  };

  const handleRestoreData = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    await importDb.mutateAsync(new Uint8Array(buffer));
    e.target.value = '';
  };

  const isFormRoute =
    location.pathname === '/orders/new' ||
    location.pathname === '/leads/new' ||
    /^\/orders\/\d+\/edit$/.test(location.pathname) ||
    /^\/leads\/\d+\/edit$/.test(location.pathname);

  const pageTitle = location.pathname.endsWith('/edit')
    ? location.pathname.startsWith('/leads')
      ? 'Edit Lead'
      : 'Edit Order'
    : /^\/orders\/\d+$/.test(location.pathname)
      ? 'Order Details'
      : /^\/leads\/\d+$/.test(location.pathname)
        ? 'Lead Details'
        : /^\/customers\/\d+$/.test(location.pathname)
          ? 'Customer Details'
          : ROUTE_TITLES[location.pathname] ?? 'Dashboard';

  if (initError && phase === 'splash') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 sm:p-4 dark:bg-slate-950">
        <div className="max-w-md border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Unable to Open Ledger
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{initError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 cursor-pointer bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'splash') {
    return <SplashScreen />;
  }

  if (phase === 'getting_started' || phase === 'setup') {
    return (
      <OnboardingFlow
        step={phase}
        isInitializing={isInitializing}
        initError={initError}
        onGetStarted={handleGetStarted}
        onRestoreBackup={handleOnboardingRestore}
        onSetupComplete={() => setPhase('ready')}
        onBack={() => setPhase('getting_started')}
      />
    );
  }

  if (phase === 'locked') {
    return (
      <LockScreen
        companyName={settings?.company_name ?? 'KyBook'}
        ownerName={settings?.owner_name ?? ''}
        pinHash={settings?.pin_hash ?? ''}
        onUnlock={() => setPhase('ready')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-60 md:flex-col md:border-r md:border-slate-200 md:bg-white dark:md:border-slate-800 dark:md:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
            <KyBookLogo className="h-8 w-8" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {settings?.company_name || 'KyBook'}
            </h1>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              <Database className="h-2.5 w-2.5" />
              {storageMode === 'opfs-sahpool' ? 'Stored on device' : 'Offline Mode'}
            </span>
          </div>
        </div>

        <div className="p-3 pb-0">
          <button
            type="button"
            onClick={() => {
              if (location.pathname !== '/orders/new') {
                navigate('/orders/new');
              }
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 bg-teal-700 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            New Order
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {PRIMARY_NAV_ITEMS.filter((item) => item.to !== '/more').map(
            ({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  `flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            )
          )}
          <NavLink
            to="/leads"
            end
            className={({ isActive }) =>
              `flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`
            }
          >
            <UserPlus className="h-4 w-4" />
            Leads
          </NavLink>
          <NavLink
            to="/settings"
            end
            className={({ isActive }) =>
              `flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`
            }
          >
            <Settings className="h-4 w-4" />
            Settings
          </NavLink>
          <NavLink
            to="/more"
            end
            className={({ isActive }) =>
              `flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`
            }
          >
            <Menu className="h-4 w-4" />
            More
          </NavLink>
        </nav>

        <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
          {settings?.pin_hash && (
            <button
              type="button"
              onClick={() => setPhase('locked')}
              className="flex w-full cursor-pointer items-center justify-between border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                Lock App
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full cursor-pointer items-center justify-between border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-teal-700" />
              )}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </span>
            <span className="text-[10px] uppercase text-slate-400">{theme}</span>
          </button>

          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex cursor-pointer flex-col items-center gap-1 border border-slate-200 bg-white py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Export orders to CSV"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleBackupData}
              className="flex cursor-pointer flex-col items-center gap-1 border border-slate-200 bg-white py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Backup data"
            >
              <Download className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              Backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center gap-1 border border-slate-200 bg-white py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Restore data"
            >
              <Upload className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
              Restore
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-teal-800 bg-teal-700 px-4 py-3 text-white md:hidden dark:border-teal-900 dark:bg-teal-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-white p-1">
            <KyBookLogo className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-teal-100">
              {settings?.company_name || 'KyBook'}
            </div>
            <div className="truncate text-base font-bold leading-tight text-white">
              {pageTitle}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex cursor-pointer items-center gap-1.5 border border-teal-600 bg-teal-800/60 px-2.5 py-2 text-xs font-medium text-white hover:bg-teal-800 dark:border-teal-700 dark:bg-teal-900/60 dark:hover:bg-teal-900"
          title="Search"
        >
          <Search className="h-4 w-4" />
          <span>Search</span>
        </button>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept={BACKUP_FILE_ACCEPT}
        onChange={handleRestoreData}
        className="hidden"
      />

      {/* Main Content */}
      <main className="pb-20 md:pl-60 md:pb-8">
        <div className="hidden items-center justify-between border-b border-teal-800 bg-teal-700 px-6 py-3.5 text-white md:flex dark:border-teal-900 dark:bg-teal-800">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-100">
              {settings?.company_name || 'KyBook'}
            </div>
            <h2 className="text-xl font-bold text-white">
              {pageTitle}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 border border-teal-600 bg-teal-800/60 px-3 py-2 text-xs text-teal-50 hover:bg-teal-800 dark:border-teal-700 dark:bg-teal-900/60 dark:hover:bg-teal-900"
              title="Search (⌘K)"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search orders, customers...</span>
              <kbd className="border border-teal-600 bg-teal-900/70 px-1.5 py-0.5 text-[10px] font-medium text-teal-100">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>

        <div className={isFormRoute ? 'w-full sm:px-6 sm:py-5' : 'w-full px-4 py-5 sm:px-6'}>
          <ScreenTransition>
            {(routeLocation) => (
              <Routes location={routeLocation}>
                <Route path="/" element={<DashboardView />} />
                <Route path="/calendar" element={<CalendarView />} />
                <Route path="/orders" element={<OrdersView />} />
                <Route path="/orders/new" element={<OrderFormPage />} />
                <Route path="/orders/:id" element={<OrderDetailPage />} />
                <Route path="/orders/:id/edit" element={<OrderFormPage />} />
                <Route path="/leads" element={<LeadsView />} />
                <Route path="/leads/new" element={<LeadFormPage />} />
                <Route path="/leads/:id" element={<LeadDetailPage />} />
                <Route path="/leads/:id/edit" element={<LeadFormPage />} />
                <Route path="/customers" element={<CustomersView />} />
                <Route path="/customers/:id" element={<CustomerDetailPage />} />
                <Route path="/products" element={<ProductsView />} />
                <Route path="/statuses" element={<StatusesView />} />
                <Route
                  path="/settings"
                  element={
                    <SettingsView
                      onLockNow={() => setPhase('locked')}
                      onEraseComplete={() => {
                        navigate('/');
                        setPhase('getting_started');
                      }}
                    />
                  }
                />
                <Route
                  path="/more"
                  element={
                    <MoreView
                      theme={theme}
                      toggleTheme={toggleTheme}
                      storageMode={storageMode}
                      hasPin={Boolean(settings?.pin_hash)}
                      onLockNow={() => setPhase('locked')}
                      onExportCsv={handleExportCsv}
                      onBackupData={handleBackupData}
                      onRestoreClick={() => fileInputRef.current?.click()}
                    />
                  }
                />
              </Routes>
            )}
          </ScreenTransition>
        </div>
      </main>

      {/* Mobile Bottom Fixed Tab Bar with Center + Button */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-slate-200 bg-white md:hidden dark:border-slate-800 dark:bg-slate-900">
        {PRIMARY_NAV_ITEMS.slice(0, 2).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              `flex cursor-pointer flex-col items-center justify-center gap-1 border-t-2 py-2 text-[11px] transition ${
                isActive
                  ? 'border-t-teal-700 bg-teal-50/70 font-semibold text-teal-700 dark:border-t-teal-400 dark:bg-teal-950/50 dark:text-teal-400'
                  : 'border-t-transparent font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="h-4 w-4" strokeWidth={isActive ? 2.25 : 1.75} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* Center Elevated + New Order Button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => {
              if (location.pathname !== '/orders/new') {
                navigate('/orders/new');
              }
            }}
            aria-label="New Order"
            title="New Order"
            className="-mt-5 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-teal-700 text-white shadow-lg ring-4 ring-slate-50 transition hover:bg-teal-800 active:scale-95 dark:bg-teal-600 dark:ring-slate-950 dark:hover:bg-teal-700"
          >
            <Plus className="h-6 w-6" strokeWidth={2.5} />
          </button>
        </div>

        {PRIMARY_NAV_ITEMS.slice(2).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              `flex cursor-pointer flex-col items-center justify-center gap-1 border-t-2 py-2 text-[11px] transition ${
                isActive
                  ? 'border-t-teal-700 bg-teal-50/70 font-semibold text-teal-700 dark:border-t-teal-400 dark:bg-teal-950/50 dark:text-teal-400'
                  : 'border-t-transparent font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="h-4 w-4" strokeWidth={isActive ? 2.25 : 1.75} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

export default App;
