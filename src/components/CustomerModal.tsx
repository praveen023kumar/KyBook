import { useEffect, useState } from 'react';
import { MessageCircle, Phone, User } from 'lucide-react';
import type { Customer, CustomerInput } from '../types';
import { useCreateCustomer, useUpdateCustomer } from '../hooks/useKyBookQueries';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Input, Textarea } from './ui/Field';

interface CustomerModalProps {
  open: boolean;
  customer?: Customer | null;
  onClose: () => void;
  onCreated?: (customerId: number) => void;
}

export function CustomerModal({ open, customer, onClose, onCreated }: CustomerModalProps) {
  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (customer) {
      setName(customer.name);
      setPhone(customer.phone);
      const isSame =
        !customer.whatsapp_number || customer.whatsapp_number === customer.phone;
      setSameAsPhone(isSame);
      setWhatsapp(customer.whatsapp_number || customer.phone);
      setNotes(customer.notes ?? '');
    } else {
      setName('');
      setPhone('');
      setSameAsPhone(true);
      setWhatsapp('');
      setNotes('');
    }
    setError('');
  }, [open, customer]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (sameAsPhone) {
      setWhatsapp(val);
    }
  };

  const handleToggleSame = (checked: boolean) => {
    setSameAsPhone(checked);
    if (checked) {
      setWhatsapp(phone);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Customer name is required.');
      return;
    }

    const payload: CustomerInput = {
      name: name.trim(),
      phone: phone.trim(),
      whatsapp_number: (sameAsPhone ? phone : whatsapp).trim(),
      notes: notes.trim(),
    };

    try {
      if (customer) {
        await updateMutation.mutateAsync({ id: customer.id, input: payload });
      } else {
        const newId = await createMutation.mutateAsync(payload);
        onCreated?.(newId);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={customer ? 'Edit Customer' : 'New Customer'}
      icon={<User className="h-4 w-4" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        {error && (
          <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Customer Name <span className="text-rose-500">*</span>
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ramesh Kumar"
            autoFocus
          />
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <Phone className="h-3.5 w-3.5 text-slate-400" />
            Phone Number
          </label>
          <Input
            type="tel"
            value={phone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder="e.g. 9876543210"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              WhatsApp Number
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={sameAsPhone}
                onChange={(e) => handleToggleSame(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              Same as phone
            </label>
          </div>
          <Input
            type="tel"
            value={sameAsPhone ? phone : whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            disabled={sameAsPhone}
            placeholder="e.g. 9876543210"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Customer Notes
          </label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Delivery address, preferences..."
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isPending}>
            {isPending ? 'Saving...' : customer ? 'Save Changes' : 'Add Customer'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
