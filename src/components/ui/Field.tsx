import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Calendar } from 'lucide-react';
import { formatDate, getActiveDateFormat } from '../../utils/format';

const BASE_FIELD_CLASS =
  'w-full border border-slate-200 bg-white text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700 disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-500 dark:focus:ring-teal-500 dark:disabled:bg-slate-900';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', type, ...props }, ref) => {
    if (type === 'date') {
      const strVal = typeof props.value === 'string' ? props.value : '';
      const displayText = strVal ? formatDate(strVal) : getActiveDateFormat();
      return (
        <div className="relative w-full">
          <input
            ref={ref}
            type="date"
            onClick={(e) => {
              try {
                (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
              } catch {
                // Ignore if showPicker is unsupported or blocked
              }
              props.onClick?.(e);
            }}
            className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            {...props}
          />
          <div
            aria-hidden="true"
            className={`${BASE_FIELD_CLASS} flex items-center justify-between gap-2 px-3 py-2 peer-focus:border-teal-700 peer-focus:ring-1 peer-focus:ring-teal-700 dark:peer-focus:border-teal-500 dark:peer-focus:ring-teal-500 ${className}`}
          >
            <span
              className={`truncate ${
                strVal ? '' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {displayText}
            </span>
            <Calendar className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
          </div>
        </div>
      );
    }

    return (
      <input
        ref={ref}
        type={type}
        className={`${BASE_FIELD_CLASS} px-3 py-2 ${className}`}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className = '', ...props }, ref) => (
  <textarea ref={ref} className={`${BASE_FIELD_CLASS} px-3 py-2 ${className}`} {...props} />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`${BASE_FIELD_CLASS} cursor-pointer px-3 py-2 ${className}`}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';
