import { useState } from 'react';
import { Box, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useProductsPage, useSoftDeleteProduct } from '../hooks/useKyBookQueries';
import type { Product } from '../types';
import { formatCurrency } from '../utils/format';
import { PaginatedList, type ColumnDef } from './PaginatedList';
import { ProductModal } from './ProductModal';

export function ProductsView() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const { data: pageData, isLoading } = useProductsPage({ page, pageSize, search });
  const products = pageData?.items ?? [];
  const totalItems = pageData?.total ?? 0;
  const deleteProduct = useSoftDeleteProduct();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const filtered = products;

  const handleSoftDelete = (p: Product) => {
    if (window.confirm(`Soft-delete product "${p.name}"?`)) {
      deleteProduct.mutate(p.id);
    }
  };

  const columns: ColumnDef<Product>[] = [
    {
      key: 'name',
      header: 'Product Name',
      accessor: 'name',
      cellClassName: 'font-medium text-slate-900 dark:text-slate-100',
    },
    {
      key: 'unit',
      header: 'Unit',
      accessor: 'unit',
      cellClassName: 'text-xs text-slate-500 dark:text-slate-400',
    },
    {
      key: 'default_price',
      header: 'Default Price',
      headerClassName: 'text-right',
      cellClassName: 'text-right font-semibold text-slate-900 dark:text-slate-100',
      render: (p) => formatCurrency(p.default_price),
    },
    {
      key: 'notes',
      header: 'Notes',
      accessor: 'notes',
      headerClassName: 'hidden sm:table-cell',
      cellClassName:
        'hidden max-w-xs truncate text-xs text-slate-500 sm:table-cell dark:text-slate-400',
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (p) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditing(p);
              setModalOpen(true);
            }}
            className="cursor-pointer p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Edit product"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleSoftDelete(p)}
            className="cursor-pointer p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
            title="Soft delete product"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search products by name, unit, notes..."
            className="w-full border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      <PaginatedList
        data={filtered}
        keyExtractor={(p) => p.id}
        columns={columns}
        isLoading={isLoading}
        loadingText="Loading products..."
        serverPagination={{
          page,
          pageSize,
          totalItems,
          onPageChange: setPage,
          onPageSizeChange: (size) => {
            setPageSize(size);
            setPage(1);
          },
        }}
        emptyState={
          <div className="border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <Box className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              {totalItems === 0 && !search ? 'No products in master yet' : 'No matching products'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add products here to quickly pick them with default prices when creating orders.
            </p>
          </div>
        }
      />

      <ProductModal
        open={modalOpen}
        product={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
