import { useEffect, useState } from 'react';
import { AlertTriangle, Building2, Check, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { dbClient } from '../db/client';
import { useAppSettings, useSaveAppSettings } from '../hooks/useKyBookQueries';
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
import { Dialog } from './ui/Dialog';
import { Input, Select, Textarea } from './ui/Field';

interface SettingsViewProps {
  onLockNow: () => void;
  onEraseComplete: () => void;
}

function generateConfirmCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function SettingsView({ onLockNow, onEraseComplete }: SettingsViewProps) {
  const qc = useQueryClient();
  const { data: settings, isLoading } = useAppSettings();
  const saveSettings = useSaveAppSettings();

  const [ownerName, setOwnerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [address, setAddress] = useState('');
  const [mobile, setMobile] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('KB-');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [dateFormat, setDateFormat] = useState<DateFormatOption>('DD MMM YYYY');
  const [idleTimeout, setIdleTimeout] = useState('5');

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  // Erase This Device confirmation state
  const [eraseModalOpen, setEraseModalOpen] = useState(false);
  const [confirmCode, setConfirmCode] = useState('');
  const [typedCode, setTypedCode] = useState('');
  const [erasing, setErasing] = useState(false);

  const openEraseModal = () => {
    setConfirmCode(generateConfirmCode());
    setTypedCode('');
    setEraseModalOpen(true);
  };

  const handleConfirmErase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typedCode.trim() !== confirmCode) return;
    setErasing(true);
    try {
      await dbClient.eraseAllData();
      qc.clear();
      setEraseModalOpen(false);
      onEraseComplete();
    } finally {
      setErasing(false);
    }
  };

  useEffect(() => {
    if (!settings) return;
    setOwnerName(settings.owner_name);
    setCompanyName(settings.company_name);
    setAddress(settings.address);
    setMobile(settings.mobile);
    setInvoicePrefix(settings.invoice_prefix || 'KB-');
    setCurrencySymbol(settings.currency_symbol || '₹');
    setDateFormat(settings.date_format || 'DD MMM YYYY');
    setIdleTimeout(String(settings.idle_timeout_minutes ?? 5));
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');

    if (!ownerName.trim() || !companyName.trim()) {
      setError('Your Name and Company Name are required.');
      return;
    }

    let pinHash = settings?.pin_hash ?? '';
    if (newPin || confirmPin) {
      if (!/^\d{4}$/.test(newPin)) {
        setError('New PIN must be exactly 4 digits.');
        return;
      }
      if (newPin !== confirmPin) {
        setError('New PIN and Confirm PIN do not match.');
        return;
      }
      pinHash = await hashPin(newPin);
    }

    try {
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
      setNewPin('');
      setConfirmPin('');
      setSavedMsg('Settings saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  if (isLoading) {
    return (
      <div className="border border-slate-200 bg-white p-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Business Profile &amp; Security
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update company details, invoice prefix, and 4-digit PIN lock
              </p>
            </div>
          </div>

          {settings?.pin_hash && (
            <Button variant="secondary" size="sm" onClick={onLockNow}>
              <Lock className="h-3.5 w-3.5" />
              Lock Now
            </Button>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="flex items-center gap-1.5 border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              {savedMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Your Name <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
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
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Mobile Number
              </label>
              <Input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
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
            Display Preview:{' '}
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
            />
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              Security &amp; Auto-Lock
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  New 4-Digit PIN
                </label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) =>
                    setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="Leave blank to keep"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Confirm New PIN
                </label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) =>
                    setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="Confirm 4 digits"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Idle Auto-Lock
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

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" disabled={saveSettings.isPending}>
              {saveSettings.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      </div>

      {/* Danger Zone: Erase This Device */}
      <div className="border border-rose-200 bg-white p-5 dark:border-rose-900/60 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                Erase This Device
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Permanently remove all orders, customers, products, leads, and settings from this device.
              </p>
            </div>
          </div>

          <Button variant="danger" size="sm" onClick={openEraseModal}>
            <Trash2 className="h-3.5 w-3.5" />
            Erase All Data
          </Button>
        </div>
      </div>

      <Dialog
        open={eraseModalOpen}
        onClose={() => !erasing && setEraseModalOpen(false)}
        title="Erase This Device"
        subtitle="Human verification required"
        icon={<AlertTriangle className="h-4 w-4 text-rose-600" />}
      >
        <form onSubmit={handleConfirmErase} className="space-y-4 p-5">
          <div className="border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            This will permanently delete all records on this device and return the app to the
            Getting Started screen. Make sure you have a backup if needed.
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Type the confirmation number below to proceed:
            </label>
            <div className="mb-2.5 select-none border border-slate-200 bg-slate-50 py-2.5 text-center font-mono text-xl font-bold tracking-[0.3em] text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              {confirmCode}
            </div>
            <Input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={typedCode}
              onChange={(e) => setTypedCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit number"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setEraseModalOpen(false)}
              disabled={erasing}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={erasing || typedCode.trim() !== confirmCode}
            >
              {erasing ? 'Erasing...' : 'Confirm & Erase'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
