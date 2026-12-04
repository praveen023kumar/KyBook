import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';

export interface ServerSideSelectProps<T> {
  search: string;
  onSearchChange: (q: string) => void;
  onOpenChange?: (open: boolean) => void;
  hasMore?: boolean;
  isLoading?: boolean;
  isFetchingMore?: boolean;
  onLoadMore?: () => void;
  selectedItemFallback?: T | null;
}

export interface PaginatedSelectProps<T> {
  items: T[];
  value: number | string | null | '';
  onChange: (item: T | null) => void;
  getOptionValue: (item: T) => number | string;
  getOptionLabel: (item: T) => string;
  renderOption?: (item: T) => ReactNode;
  filterOption?: (item: T, query: string) => boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  clearable?: boolean;
  pageSize?: number;
  onAddNew?: () => void;
  addNewLabel?: string;
  disabled?: boolean;
  className?: string;
  serverSide?: ServerSideSelectProps<T>;
}

export function PaginatedSelect<T>({
  items,
  value,
  onChange,
  getOptionValue,
  getOptionLabel,
  renderOption,
  filterOption,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  searchable = true,
  clearable = false,
  pageSize = 10,
  onAddNew,
  addNewLabel = 'Add New',
  disabled = false,
  className = '',
  serverSide,
}: PaginatedSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const query = serverSide ? serverSide.search : localQuery;

  const setOpenState = (next: boolean) => {
    setOpen(next);
    serverSide?.onOpenChange?.(next);
  };

  const selectedItem = useMemo(() => {
    if (value === null || value === '') return null;
    const found = items.find((item) => String(getOptionValue(item)) === String(value));
    if (found) return found;
    if (
      serverSide?.selectedItemFallback &&
      String(getOptionValue(serverSide.selectedItemFallback)) === String(value)
    ) {
      return serverSide.selectedItemFallback;
    }
    return null;
  }, [items, value, getOptionValue, serverSide]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenState(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  // Reset pagination & focus search when opening
  useEffect(() => {
    if (open) {
      setVisibleCount(pageSize);
      if (serverSide) {
        serverSide.onSearchChange('');
      } else {
        setLocalQuery('');
      }
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open, pageSize]);

  const filteredItems = useMemo(() => {
    if (serverSide) return items;
    const q = localQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      filterOption
        ? filterOption(item, q)
        : getOptionLabel(item).toLowerCase().includes(q)
    );
  }, [serverSide, items, localQuery, filterOption, getOptionLabel]);

  const visibleItems = useMemo(
    () => (serverSide ? filteredItems : filteredItems.slice(0, visibleCount)),
    [serverSide, filteredItems, visibleCount]
  );

  const remaining = serverSide ? 0 : Math.max(0, filteredItems.length - visibleItems.length);
  const hasMore = serverSide ? Boolean(serverSide.hasMore) : remaining > 0;

  const handleListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
      if (serverSide) {
        if (serverSide.hasMore && !serverSide.isFetchingMore) {
          serverSide.onLoadMore?.();
        }
      } else if (remaining > 0) {
        setVisibleCount((prev) => prev + pageSize);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpenState(!open)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-900 outline-none transition focus:border-teal-700 focus:ring-1 focus:ring-teal-700 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-500"
      >
        <span className={`truncate ${selectedItem ? '' : 'text-slate-400'}`}>
          {selectedItem ? getOptionLabel(selectedItem) : placeholder}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {clearable && selectedItem && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="cursor-pointer p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              title="Clear"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div className="absolute z-30 mt-1 w-full border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {searchable && (
            <div className="border-b border-slate-100 p-2 dark:border-slate-800">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    if (serverSide) {
                      serverSide.onSearchChange(e.target.value);
                    } else {
                      setLocalQuery(e.target.value);
                      setVisibleCount(pageSize);
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-900 outline-none focus:border-teal-700 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {/* Options List */}
          <div
            onScroll={handleListScroll}
            className="max-h-56 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800"
          >
            {serverSide?.isLoading ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading...
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching options
              </div>
            ) : (
              visibleItems.map((item) => {
                const itemVal = getOptionValue(item);
                const isSelected =
                  selectedItem !== null &&
                  String(getOptionValue(selectedItem)) === String(itemVal);
                return (
                  <button
                    key={String(itemVal)}
                    type="button"
                    onClick={() => {
                      onChange(item);
                      setOpenState(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition hover:bg-cyan-50/70 dark:hover:bg-slate-800 ${
                      isSelected ? 'bg-cyan-50/60 dark:bg-teal-950/40' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {renderOption ? (
                        renderOption(item)
                      ) : (
                        <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {getOptionLabel(item)}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Load More (Pagination) */}
          {hasMore && (
            <button
              type="button"
              disabled={serverSide?.isFetchingMore}
              onClick={() => {
                if (serverSide) {
                  serverSide.onLoadMore?.();
                } else {
                  setVisibleCount((prev) => prev + pageSize);
                }
              }}
              className="w-full cursor-pointer border-t border-slate-100 bg-slate-50 px-3 py-2 text-center text-xs font-medium text-teal-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-950 dark:text-teal-400 dark:hover:bg-slate-800"
            >
              {serverSide
                ? serverSide.isFetchingMore
                  ? 'Loading more...'
                  : 'Load more'
                : `Load more (${remaining} remaining)`}
            </button>
          )}

          {/* Add New Footer Action */}
          {onAddNew && (
            <button
              type="button"
              onClick={() => {
                setOpenState(false);
                onAddNew();
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 border-t border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-teal-700 hover:bg-cyan-50 dark:border-slate-800 dark:bg-slate-950 dark:text-teal-400 dark:hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              {addNewLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
