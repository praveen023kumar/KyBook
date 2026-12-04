import { useState } from 'react';
import { GripVertical, Pencil, Plus, Star, Tag, Trash2 } from 'lucide-react';
import {
  useReorderStatuses,
  useSoftDeleteStatus,
  useStatuses,
} from '../hooks/useKyBookQueries';
import type { OrderStatusMaster } from '../types';
import { STATUS_BADGE_CLASSES, STATUS_DOT_CLASSES } from '../utils/format';
import { StatusModal } from './StatusModal';
import { Button } from './ui/Button';

export function StatusesView() {
  const { data: statuses = [], isLoading } = useStatuses();
  const reorderMutation = useReorderStatuses();
  const deleteMutation = useSoftDeleteStatus();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OrderStatusMaster | null>(null);
  const [error, setError] = useState('');

  // Drag & Drop state
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const handleSoftDelete = async (s: OrderStatusMaster) => {
    if (statuses.length <= 1) {
      setError('At least one active status is required.');
      return;
    }
    if (window.confirm(`Soft-delete status "${s.name}"?`)) {
      setError('');
      await deleteMutation.mutateAsync(s.id);
    }
  };

  const handleDrop = async (targetId: number) => {
    if (draggedId === null || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const currentIds = statuses.map((s) => s.id);
    const fromIndex = currentIds.indexOf(draggedId);
    const toIndex = currentIds.indexOf(targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const reordered = [...currentIds];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    setDraggedId(null);
    setDragOverId(null);
    await reorderMutation.mutateAsync(reordered);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
            <Tag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Order Status Masters
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Drag and drop rows to reorder statuses.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Status
        </Button>
      </div>

      {error && (
        <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="border border-slate-200 bg-white p-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          Loading statuses...
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {statuses.map((s) => {
            const isDragOver = dragOverId === s.id && draggedId !== s.id;
            return (
              <div
                key={s.id}
                draggable
                onDragStart={() => setDraggedId(s.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== s.id) setDragOverId(s.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === s.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(s.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`flex items-center justify-between gap-2 px-4 py-3 transition ${
                  isDragOver
                    ? 'border-t-2 border-t-teal-700 bg-cyan-50/40 dark:bg-cyan-950/30'
                    : 'bg-white dark:bg-slate-900'
                } ${draggedId === s.id ? 'opacity-50' : ''}`}
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
                    title="Drag to reorder"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                      STATUS_BADGE_CLASSES[s.color]
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 ${STATUS_DOT_CLASSES[s.color]}`} />
                    {s.name}
                  </span>
                  {s.is_default === 1 && (
                    <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                      Default
                    </span>
                  )}
                  {s.is_completed === 1 && (
                    <span className="inline-flex items-center gap-1 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Completed
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditing(s);
                      setModalOpen(true);
                    }}
                    title="Edit status"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="danger-ghost"
                    size="icon"
                    onClick={() => handleSoftDelete(s)}
                    disabled={statuses.length <= 1}
                    title="Soft delete status"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <StatusModal
        open={modalOpen}
        status={editing}
        isFirstStatus={statuses.length === 0}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
