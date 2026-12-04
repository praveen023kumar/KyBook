import { Link } from 'react-router-dom';
import {
  Box,
  Building2,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  Moon,
  Sun,
  Tag,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { StorageMode } from '../db/sqlite.worker';
import type { Theme } from '../hooks/useTheme';

interface MoreViewProps {
  theme: Theme;
  toggleTheme: () => void;
  storageMode: StorageMode;
  hasPin: boolean;
  onLockNow: () => void;
  onExportCsv: () => void;
  onBackupData: () => void;
  onRestoreClick: () => void;
}

export function MoreView({
  theme,
  toggleTheme,
  storageMode,
  hasPin,
  onLockNow,
  onExportCsv,
  onBackupData,
  onRestoreClick,
}: MoreViewProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {/* Directory & Masters */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800">
          Directory &amp; Masters
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <Link
            to="/leads"
            className="flex cursor-pointer items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <UserPlus className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Leads
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Inquiries, follow-ups &amp; order conversion
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            to="/customers"
            className="flex cursor-pointer items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Customers
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Repeat customers, phone &amp; WhatsApp
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            to="/products"
            className="flex cursor-pointer items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <Box className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Products
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Product catalog &amp; default pricing
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            to="/statuses"
            className="flex cursor-pointer items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <Tag className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Order Statuses
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Manage &amp; drag-reorder status master
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </div>

      {/* Preferences & Security */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800">
          Settings &amp; Security
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <Link
            to="/settings"
            className="flex cursor-pointer items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <Building2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Business Profile &amp; PIN
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Company info, invoice prefix, 4-digit PIN
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-teal-700" />
              )}
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Appearance
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Currently {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                </div>
              </div>
            </div>
            <span className="border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
              Switch
            </span>
          </button>

          {hasPin && (
            <button
              type="button"
              onClick={onLockNow}
              className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <div className="flex items-center gap-3">
                <Lock className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Lock App
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Require 4-digit PIN to reopen
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          )}
        </div>
      </div>

      {/* Data & Backup List */}
      <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800">
          Data &amp; Backup
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <button
            type="button"
            onClick={onExportCsv}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Export Orders (CSV)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Download spreadsheet of active orders
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onBackupData}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <Download className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Backup Data
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Save a full backup file to your device
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onRestoreClick}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <Upload className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Restore Data
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Import from a previous backup file
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <div className="flex items-center justify-between px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-2">
              <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Device Storage
            </span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {storageMode === 'opfs-sahpool' ? 'Stored on this device' : 'Offline session'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
