import { useEffect, useState } from 'react';
import { Tag } from 'lucide-react';
import { useCreateStatus, useUpdateStatus } from '../hooks/useKyBookQueries';
import type { OrderStatusMaster, StatusColor } from '../types';
import { STATUS_DOT_CLASSES } from '../utils/format';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Input } from './ui/Field';

interface StatusModalProps {
  open: boolean;
  status?: OrderStatusMaster | null;
  isFirstStatus?: boolean;
  onClose: () => void;
}

const COLORS: StatusColor[] = ['amber', 'emerald', 'blue', 'rose', 'purple', 'slate'];

export function StatusModal({
  open,
  status,
  isFirstStatus = false,
  onClose,
}: StatusModalProps) {
  const createMutation = useCreateStatus();
  const updateMutation = useUpdateStatus();

  const [name, setName] = useState('');
  const [color, setColor] = useState<StatusColor>('blue');
  const [isDefault, setIsDefault] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (status) {
      setName(status.name);
      setColor(status.color);
      setIsDefault(status.is_default === 1);
      setIsCompleted(status.is_completed === 1);
    } else {
      setName('');
      setColor('blue');
      setIsDefault(isFirstStatus);
      setIsCompleted(false);
    }
    setError('');
  }, [open, status, isFirstStatus]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Status name is required.');
      return;
    }
    setError('');
    try {
      if (status) {
        await updateMutation.mutateAsync({
          id: status.id,
          input: {
            name: name.trim(),
            color,
            sort_order: status.sort_order,
            is_default: isDefault,
            is_completed: isCompleted,
          },
        });
      } else {
        await createMutation.mutateAsync({
          name: name.trim(),
          color,
          is_default: isDefault,
          is_completed: isCompleted,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save status');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={status ? 'Edit Status' : 'New Status'}
      icon={<Tag className="h-4 w-4" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        {error && (
          <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Status Name <span className="text-rose-500">*</span>
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Packed, Ready, Cancelled"
            autoFocus
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Badge Color
          </label>
          <div className="flex items-center gap-2 border border-slate-200 p-2.5 dark:border-slate-700">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-6 w-6 cursor-pointer ${STATUS_DOT_CLASSES[c]} ${
                  color === c
                    ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                    : 'opacity-55 hover:opacity-100'
                }`}
                title={c}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-3.5 w-3.5 cursor-pointer border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            Set as default status for new orders
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isCompleted}
              onChange={(e) => setIsCompleted(e.target.checked)}
              className="h-3.5 w-3.5 cursor-pointer border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            Marks order as completed (hides from Dashboard &amp; Calendar reminders)
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isPending}>
            {isPending ? 'Saving...' : status ? 'Save Changes' : 'Add Status'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
