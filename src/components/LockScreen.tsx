import { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { verifyPin } from '../utils/crypto';
import { KyBookLogo } from './ui/KyBookLogo';

interface LockScreenProps {
  companyName: string;
  ownerName: string;
  pinHash: string;
  onUnlock: () => void;
}

export function LockScreen({
  companyName,
  ownerName,
  pinHash,
  onUnlock,
}: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setError('');
    setPin((prev) => prev + digit);
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError('');
    setPin('');
  };

  useEffect(() => {
    if (pin.length !== 4) return;
    verifyPin(pin, pinHash).then((ok) => {
      if (ok) {
        setPin('');
        onUnlock();
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    });
  }, [pin, pinHash, onUnlock]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white sm:items-center sm:justify-center sm:bg-slate-50 sm:p-4 dark:bg-slate-900 dark:sm:bg-slate-950">
      <div className="flex w-full flex-1 flex-col bg-white sm:flex-none sm:max-w-md sm:border sm:border-slate-200 sm:shadow-sm dark:bg-slate-900 dark:sm:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
              <KyBookLogo className="h-6 w-6" />
            </div>
            <div className="text-left">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {companyName || 'KyBook'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {ownerName ? `Signed in as ${ownerName}` : 'Device Locked'}
              </div>
            </div>
          </div>
          <div className="flex h-8 w-8 items-center justify-center bg-teal-700 text-white">
            <Lock className="h-4 w-4" />
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between text-center sm:block sm:flex-none sm:p-8">
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 sm:block sm:flex-none sm:p-0">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Enter 4-Digit Security PIN
            </p>

            {/* 4 PIN Dots */}
            <div className="mt-5 flex items-center justify-center gap-3.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition ${
                    idx < pin.length
                      ? 'border-teal-700 bg-teal-700 dark:border-teal-400 dark:bg-teal-400'
                      : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950'
                  }`}
                />
              ))}
            </div>

            <p
              aria-live="polite"
              className="mt-3 min-h-5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {error}
            </p>
          </div>

          {/* Numeric Keypad */}
          <div className="grid grid-cols-3 gap-px border-t border-slate-200 bg-slate-200 sm:mt-6 sm:gap-2 sm:border-t-0 sm:bg-transparent dark:border-slate-800 dark:bg-slate-800 sm:dark:bg-transparent">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="cursor-pointer bg-slate-50 py-5 text-xl font-semibold text-slate-900 hover:bg-slate-100 active:bg-teal-700 active:text-white sm:border sm:border-slate-200 sm:py-3 sm:text-base dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 sm:dark:border-slate-800"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              className="cursor-pointer bg-white py-5 text-xs font-medium text-slate-500 hover:bg-slate-50 sm:border sm:border-slate-200 sm:py-3 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 sm:dark:border-slate-800"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="cursor-pointer bg-slate-50 py-5 text-xl font-semibold text-slate-900 hover:bg-slate-100 active:bg-teal-700 active:text-white sm:border sm:border-slate-200 sm:py-3 sm:text-base dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 sm:dark:border-slate-800"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="flex cursor-pointer items-center justify-center bg-white py-5 text-slate-600 hover:bg-slate-50 sm:border sm:border-slate-200 sm:py-3 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 sm:dark:border-slate-800"
              aria-label="Backspace"
            >
              <Delete className="h-5 w-5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
