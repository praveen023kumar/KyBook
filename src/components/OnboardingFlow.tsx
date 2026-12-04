import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Package,
  ShieldCheck,
  Smartphone,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { KyBookLogo } from './ui/KyBookLogo';
import { BACKUP_FILE_ACCEPT } from '../utils/fileDownload';
import { useSaveAppSettings } from '../hooks/useKyBookQueries';
import { hashPin } from '../utils/crypto';
import {
  CURRENCY_SYMBOL_OPTIONS,
  DATE_FORMAT_OPTIONS,
  formatCurrency,
  formatDate,
  todayIsoDate,
} from '../utils/format';
import type { DateFormatOption } from '../types';
import { Button } from './ui/Button';
import { Input, Select, Textarea } from './ui/Field';

interface OnboardingFlowProps {
  step: 'getting_started' | 'setup';
  isInitializing: boolean;
  initError: string;
  onGetStarted: () => void;
  onRestoreBackup: (file: File) => void;
  onSetupComplete: () => void;
  onBack: () => void;
}

const FEATURES = [
  {
    icon: Smartphone,
    title: 'Works Offline on This Device',
    desc: 'All your business records stay privately on your own device with zero login required.',
  },
  {
    icon: Users,
    title: 'Repeat Customers & WhatsApp',
    desc: 'Save customer phone and WhatsApp numbers once and reuse them on any order.',
  },
  {
    icon: Package,
    title: 'Multi-Product Orders',
    desc: 'Add multiple products per order from your catalog with automatic totals.',
  },
  {
    icon: Wallet,
    title: 'Order-Based Payment History',
    desc: 'Track advances, partial installments, and pending balances clearly.',
  },
  {
    icon: ShieldCheck,
    title: '4-Digit PIN Protection',
    desc: 'Auto-locks when idle so your business ledger stays safe.',
  },
];

export function OnboardingFlow({
  step,
  isInitializing,
  initError,
  onGetStarted,
  onRestoreBackup,
  onSetupComplete,
  onBack,
}: OnboardingFlowProps) {
  const saveSettings = useSaveAppSettings();
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const id = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(id);
  }, [step]);

  const [ownerName, setOwnerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [address, setAddress] = useState('');
  const [mobile, setMobile] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('KB-');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [dateFormat, setDateFormat] = useState<DateFormatOption>('DD MMM YYYY');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [idleTimeout, setIdleTimeout] = useState('5');
  const [error, setError] = useState('');

  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim()) {
      setError('Your name is required.');
      return;
    }
    if (!companyName.trim()) {
      setError('Company / Shop name is required.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Please enter a 4-digit numeric PIN.');
      return;
    }
    if (pin !== confirmPin) {
      setError('PIN and Confirm PIN do not match.');
      return;
    }

    setError('');
    try {
      const pinHash = await hashPin(pin);
      await saveSettings.mutateAsync({
        owner_name: ownerName.trim(),
        company_name: companyName.trim(),
        address: address.trim(),
        mobile: mobile.trim(),
        invoice_prefix: invoicePrefix.trim() || 'KB-',
        currency_symbol: currencySymbol.trim() || '₹',
        date_format: dateFormat,
        pin_hash: pinHash,
        idle_timeout_minutes: Number(idleTimeout),
      });
      onSetupComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save setup');
    }
  };

  if (step === 'getting_started') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 sm:p-4 dark:bg-slate-950">
        <div className="w-full max-w-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-6 py-6 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
                <KyBookLogo className="h-9 w-9" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  Welcome to KyBook
                </div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Simple Order &amp; Payment Management
                </h1>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Replace messy notes with a fast, organized ledger for your daily bookings,
              customers, and payments.
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3.5 px-6 py-3.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center bg-cyan-50 text-teal-700 dark:bg-cyan-950/60 dark:text-cyan-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
            {initError && (
              <div className="mb-3 border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                {initError}
              </div>
            )}
            <div className="space-y-2">
              <Button
                variant="primary"
                onClick={onGetStarted}
                disabled={isInitializing}
                className="w-full py-2.5"
              >
                {isInitializing ? 'Preparing your device storage...' : 'Get Started'}
                {!isInitializing && <ArrowRight className="h-4 w-4" />}
              </Button>
              <Button
                variant="secondary"
                onClick={() => restoreInputRef.current?.click()}
                disabled={isInitializing}
                className="w-full py-2.5"
              >
                <Upload className="h-4 w-4" />
                Restore from Backup
              </Button>
              <input
                ref={restoreInputRef}
                type="file"
                accept={BACKUP_FILE_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onRestoreBackup(file);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 sm:p-4 dark:bg-slate-950">
      <div className="w-full max-w-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-6 py-5 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  Quick Setup
                </div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Business Profile &amp; Security PIN
                </h1>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={onBack}
              disabled={saveSettings.isPending}
              className="shrink-0 px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </div>
        </div>

        <form onSubmit={handleSaveSetup} className="space-y-4 p-6">
          {error && (
            <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Your Name <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Praveen"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Company / Shop Name <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. KyBook Studio"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Mobile Number
              </label>
              <Input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g. 9876543210"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Invoice Prefix
              </label>
              <Input
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder="KB-"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Payment Symbol
              </label>
              <Select
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
              >
                {CURRENCY_SYMBOL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date Format
              </label>
              <Select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
              >
                {DATE_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            Preview:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {formatCurrency(1250, currencySymbol)}
            </strong>{' '}
            ·{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {formatDate(todayIsoDate(), dateFormat)}
            </strong>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Business Address
            </label>
            <Textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Shop or office address..."
            />
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <Lock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              4-Digit Security PIN
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Enter PIN <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4 digits"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Confirm PIN <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) =>
                    setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="4 digits"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Idle Lock
                </label>
                <Select
                  value={idleTimeout}
                  onChange={(e) => setIdleTimeout(e.target.value)}
                >
                  <option value="5">5 minutes</option>
                  <option value="10">10 minutes</option>
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="0">Never</option>
                </Select>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={saveSettings.isPending}
            className="w-full py-2.5"
          >
            <CheckCircle2 className="h-4 w-4" />
            {saveSettings.isPending ? 'Saving...' : 'Complete Setup & Open Dashboard'}
          </Button>
        </form>
      </div>
    </div>
  );
}
