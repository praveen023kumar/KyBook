import { useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

const DEFAULT_DURATION_MS: Record<ToastVariant, number> = {
  success: 3000,
  info: 3000,
  error: 4500,
};

let nextId = 1;
let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();
const timers = new Map<number, number>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function dismissToast(id: number) {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
  const prevLen = toasts.length;
  toasts = toasts.filter((t) => t.id !== id);
  if (toasts.length !== prevLen) {
    emit();
  }
}

function addToast(message: string, variant: ToastVariant, durationMs?: number) {
  const id = nextId++;
  // Keep at most 4 visible toasts at a time
  toasts = [...toasts.slice(-3), { id, message, variant }];
  emit();

  const timeout = window.setTimeout(
    () => dismissToast(id),
    durationMs ?? DEFAULT_DURATION_MS[variant]
  );
  timers.set(id, timeout);
  return id;
}

export const toast = {
  success: (message: string, durationMs?: number) => addToast(message, 'success', durationMs),
  error: (message: string, durationMs?: number) => addToast(message, 'error', durationMs),
  info: (message: string, durationMs?: number) => addToast(message, 'info', durationMs),
  dismiss: dismissToast,
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return toasts;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; accent: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    border: 'border-slate-200 dark:border-slate-700',
    accent: 'border-l-4 border-l-teal-700 dark:border-l-teal-500',
    iconColor: 'text-teal-700 dark:text-teal-400',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-rose-200 dark:border-rose-900',
    accent: 'border-l-4 border-l-rose-600 dark:border-l-rose-500',
    iconColor: 'text-rose-600 dark:text-rose-400',
    Icon: AlertCircle,
  },
  info: {
    border: 'border-slate-200 dark:border-slate-700',
    accent: 'border-l-4 border-l-slate-600 dark:border-l-slate-400',
    iconColor: 'text-slate-600 dark:text-slate-300',
    Icon: Info,
  },
};

export function Toaster() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 bottom-20 left-4 z-[100] flex flex-col gap-2 md:right-5 md:bottom-5 md:left-auto md:w-96"
    >
      {items.map((item) => {
        const style = VARIANT_STYLES[item.variant];
        const Icon = style.Icon;
        return (
          <div
            key={item.id}
            role="status"
            className={`toast-enter pointer-events-auto flex items-start gap-2.5 border bg-white px-3.5 py-3 shadow-lg dark:bg-slate-900 ${style.border} ${style.accent}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
            <p className="min-w-0 flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">
              {item.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss notification"
              className="cursor-pointer p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
