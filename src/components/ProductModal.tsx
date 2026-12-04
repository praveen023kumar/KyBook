import { useEffect, useState } from 'react';
import { Box } from 'lucide-react';
import { useCreateProduct, useUpdateProduct } from '../hooks/useKyBookQueries';
import type { Product, ProductInput } from '../types';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Input, Textarea } from './ui/Field';

interface ProductModalProps {
  open: boolean;
  product?: Product | null;
  onClose: () => void;
  onCreated?: (product: { id: number; name: string; default_price: number }) => void;
}

export function ProductModal({ open, product, onClose, onCreated }: ProductModalProps) {
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();

  const [name, setName] = useState('');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (product) {
      setName(product.name);
      setDefaultPrice(String(product.default_price));
      setUnit(product.unit || 'pcs');
      setNotes(product.notes ?? '');
    } else {
      setName('');
      setDefaultPrice('');
      setUnit('pcs');
      setNotes('');
    }
    setError('');
  }, [open, product]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }
    const price = Number(defaultPrice) || 0;
    if (price < 0) {
      setError('Price cannot be negative.');
      return;
    }

    const payload: ProductInput = {
      name: name.trim(),
      default_price: price,
      unit: unit.trim() || 'pcs',
      notes: notes.trim(),
    };

    try {
      if (product) {
        await updateMutation.mutateAsync({ id: product.id, input: payload });
      } else {
        const newId = await createMutation.mutateAsync(payload);
        onCreated?.({ id: newId, name: payload.name, default_price: payload.default_price });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={product ? 'Edit Product' : 'New Product'}
      icon={<Box className="h-4 w-4" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        {error && (
          <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Product Name <span className="text-rose-500">*</span>
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Custom Silk Saree"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Default Price (₹)
            </label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={defaultPrice}
              onChange={(e) => setDefaultPrice(e.target.value)}
              placeholder="0"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Unit
            </label>
            <Input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="pcs, kg, box..."
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Notes
          </label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Variant, SKU, or description..."
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isPending}>
            {isPending ? 'Saving...' : product ? 'Save Changes' : 'Add Product'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
