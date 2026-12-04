import { KyBookLogo } from './ui/KyBookLogo';

export function SplashScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="flex h-20 w-20 items-center justify-center border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <KyBookLogo className="h-14 w-14" />
      </div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        KyBook
      </h1>
      <p className="mt-1 text-xs font-medium uppercase tracking-widest text-slate-400">
        Order &amp; Payment Ledger
      </p>
      <div className="mt-6 h-1 w-32 overflow-hidden bg-slate-200 dark:bg-slate-800">
        <div className="h-full w-1/2 animate-pulse bg-teal-700" />
      </div>
    </div>
  );
}
