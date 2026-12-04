import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/Button';

export interface ColumnDef<T> {
  key: string;
  header: string;
  accessor?: keyof T;
  render?: (row: T) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

interface ServerPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

interface PaginatedListProps<T> {
  data: T[];
  keyExtractor: (row: T) => string | number;
  columns?: ColumnDef<T>[];
  renderGridItem?: (row: T) => ReactNode;
  renderMobileCard?: (row: T) => ReactNode;
  layout?: 'table' | 'grid';
  isLoading?: boolean;
  loadingText?: string;
  emptyState?: ReactNode;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  onRowClick?: (row: T) => void;
  serverPagination?: ServerPagination;
}

export function PaginatedList<T>({
  data,
  keyExtractor,
  columns = [],
  renderGridItem,
  renderMobileCard,
  layout = 'table',
  isLoading = false,
  loadingText = 'Loading...',
  emptyState,
  defaultPageSize = 10,
  pageSizeOptions = [10, 20, 50],
  onRowClick,
  serverPagination,
}: PaginatedListProps<T>) {
  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(defaultPageSize);
  const containerRef = useRef<HTMLDivElement>(null);

  const page = serverPagination ? serverPagination.page : localPage;
  const pageSize = serverPagination ? serverPagination.pageSize : localPageSize;
  const totalItems = serverPagination ? serverPagination.totalItems : data.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    if (!serverPagination && localPage > totalPages) {
      setLocalPage(totalPages);
    }
  }, [serverPagination, localPage, totalPages]);

  const scrollToParentTop = () => {
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageChange = (nextPage: number) => {
    if (serverPagination) {
      serverPagination.onPageChange(nextPage);
    } else {
      setLocalPage(nextPage);
    }
    scrollToParentTop();
  };

  const handlePageSizeChange = (size: number) => {
    if (serverPagination) {
      serverPagination.onPageSizeChange(size);
    } else {
      setLocalPageSize(size);
      setLocalPage(1);
    }
    scrollToParentTop();
  };

  const paginatedData = useMemo(() => {
    if (serverPagination) return data;
    const start = (page - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [serverPagination, data, page, pageSize]);

  if (isLoading) {
    return (
      <div className="border border-slate-200 bg-white p-12 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        {loadingText}
      </div>
    );
  }

  if (totalItems === 0) {
    return <>{emptyState}</>;
  }

  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, totalItems);

  const renderCellValue = (row: T, col: ColumnDef<T>): ReactNode => {
    if (col.render) return col.render(row);
    if (col.accessor !== undefined) {
      const val = row[col.accessor];
      return val === null || val === undefined || val === '' ? '—' : String(val);
    }
    return null;
  };

  return (
    <div ref={containerRef} className="scroll-mt-16 space-y-3">
      {layout === 'grid' && renderGridItem ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {paginatedData.map((row) => (
            <div key={keyExtractor(row)}>{renderGridItem(row)}</div>
          ))}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div
            className={`${
              renderMobileCard ? 'hidden md:block' : 'block'
            } overflow-hidden border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    {columns.map((col) => (
                      <th key={col.key} className={`px-4 py-3 ${col.headerClassName ?? ''}`}>
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedData.map((row) => (
                    <tr
                      key={keyExtractor(row)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`${
                        onRowClick ? 'cursor-pointer ' : ''
                      }hover:bg-slate-50/70 dark:hover:bg-slate-800/40`}
                    >
                      {columns.map((col) => (
                        <td key={col.key} className={`px-4 py-3 ${col.cellClassName ?? ''}`}>
                          {renderCellValue(row, col)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          {renderMobileCard && (
            <div className="space-y-3 md:hidden">
              {paginatedData.map((row) => (
                <div
                  key={keyExtractor(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={onRowClick ? 'cursor-pointer' : undefined}
                >
                  {renderMobileCard(row)}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-col gap-2.5 border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-4 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <span>
            <span className="hidden sm:inline">Showing </span>
            <strong className="text-slate-900 dark:text-slate-100">{startIdx}</strong>–
            <strong className="text-slate-900 dark:text-slate-100">{endIdx}</strong> of{' '}
            <strong className="text-slate-900 dark:text-slate-100">{totalItems}</strong>
          </span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Rows:</span>
            <div className="inline-flex border border-slate-200 dark:border-slate-700">
              {pageSizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => handlePageSizeChange(size)}
                  className={`cursor-pointer px-2 py-1 text-xs font-medium transition ${
                    pageSize === size
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 items-center gap-2 border-t border-slate-100 pt-2.5 sm:flex sm:border-t-0 sm:pt-0 dark:border-slate-800">
          <Button
            variant="secondary"
            size="xs"
            disabled={page <= 1}
            onClick={() => handlePageChange(Math.max(1, page - 1))}
            className="py-1.5 sm:py-1"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </Button>

          <span className="text-center font-medium text-slate-800 sm:px-2 dark:text-slate-200">
            {page} / {totalPages}
          </span>

          <Button
            variant="secondary"
            size="xs"
            disabled={page >= totalPages}
            onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
            className="py-1.5 sm:py-1"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
