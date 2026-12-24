'use client';

import React, { useEffect } from 'react';
import {
  Activity,
  BarChart3,
  Beaker,
  BookOpen,
  Database,
  FileText,
  FlaskConical,
  FolderKanban,
  FolderOpen,
  Printer,
  Save,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  ActiveModule,
  WORKSPACE_SCHEMA_VERSION,
} from '../../domain/models/types';
import {
  StorageDiagnostics,
  formatStorageBytes,
} from '../../services/persistence/storage';

interface NavItem {
  id: ActiveModule;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  matchModules?: ActiveModule[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'library', label: 'Experiments', icon: FolderKanban },
  {
    id: 'batch-synthesis',
    label: 'Synthesis',
    icon: FlaskConical,
    matchModules: ['batch-synthesis', 'bench-runner', 'overview'],
  },
  { id: 'uptake-survey', label: 'Survey Data', icon: Activity },
  { id: 'analytical', label: 'Analytical Data', icon: Beaker },
  { id: 'research-analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'lab-report', label: 'Reports', icon: FileText },
  { id: 'databases', label: 'Materials', icon: Database },
];

export function Sidebar({
  activeModule,
  collapsed,
  mobileOpen = false,
  storageBytes,
  storageError,
  storageDiagnostics,
  experimentCount,
  hasActiveExperiment = true,
  onSelectModule,
  onCloseMobile,
  onOpenBackup,
  onSaveRun,
  onPrintReport,
  onOpenDocumentation,
}: {
  activeModule: ActiveModule;
  collapsed: boolean;
  mobileOpen?: boolean;
  storageBytes: number;
  storageError: string | null;
  storageDiagnostics?: StorageDiagnostics | null;
  experimentCount: number;
  hasActiveExperiment?: boolean;
  onSelectModule: (mod: ActiveModule) => void;
  onCloseMobile?: () => void;
  onOpenBackup?: () => void;
  onSaveRun?: () => void;
  onPrintReport?: () => void;
  onOpenDocumentation?: () => void;
}) {
  useEffect(() => {
    if (!mobileOpen || !onCloseMobile) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, onCloseMobile]);

  const renderNavList = (isCollapsed: boolean, closeAfterSelect: boolean) => (
    <nav className="py-2.5 px-2 overflow-y-auto flex-1">
      <ul className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchModules
            ? item.matchModules.includes(activeModule)
            : activeModule === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onSelectModule(item.id);
                  if (closeAfterSelect) onCloseMobile?.();
                }}
                aria-current={isActive ? 'page' : undefined}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EFF6FF] text-[#0F52BA] font-medium'
                    : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] font-normal'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#0F52BA]' : 'text-[#6B7280]'
                  }`}
                  strokeWidth={1.75}
                />
                {!isCollapsed && (
                  <span className="truncate whitespace-nowrap">
                    {item.label}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const storageTooltip = `SEA Workbench v${APP_VERSION} · Schema ${WORKSPACE_SCHEMA_VERSION} · ${experimentCount} records · ${formatStorageBytes(storageBytes)}${storageDiagnostics ? ` (${(storageDiagnostics.usageRatio * 100).toFixed(1)}% of 5 MB)` : ''}`;

  const renderStorageFooter = (isCollapsed: boolean) => (
    <div
      className="border-t border-[#E5E7EB] px-2.5 py-2 text-[11px] text-[#6B7280]"
      title={storageTooltip}
    >
      {isCollapsed ? (
        <div className="text-center font-mono tabular-nums text-[10px]">
          rc.3
        </div>
      ) : (
        <div className="space-y-1">
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>v{APP_VERSION}</span>
            <span className={storageError ? 'text-[#991B1B]' : 'text-[#4B5563]'}>
              {storageError ? 'Error' : formatStorageBytes(storageBytes)}
            </span>
          </div>
          {storageDiagnostics?.backupRecommended && onOpenBackup && (
            <button
              type="button"
              onClick={() => {
                onOpenBackup();
                onCloseMobile?.();
              }}
              className="text-[11px] text-[#0F52BA] hover:underline font-medium cursor-pointer"
            >
              Backup recommended
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible navigation rail (>= lg) */}
      <aside
        aria-label="Primary workbench navigation"
        className={`hidden lg:flex bg-white border-r border-[#E5E7EB] shrink-0 flex-col justify-between transition-[width] duration-150 no-print ${
          collapsed ? 'w-[52px]' : 'w-[192px]'
        }`}
      >
        {renderNavList(collapsed, false)}
        {renderStorageFooter(collapsed)}
      </aside>

      {/* Mobile & Tablet slide-over overlay drawer (< lg) */}
      {mobileOpen && (
        <div className="lg:hidden no-print">
          <div
            className="fixed inset-0 z-40 bg-black/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile workbench navigation"
            className="fixed inset-y-0 left-0 z-50 w-[250px] max-w-[85vw] bg-white border-r border-[#E5E7EB] flex flex-col justify-between"
          >
            <div className="h-11 px-3 border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[13.5px] font-semibold tracking-[-0.02em] text-[#111827] select-none">
                SEA Workbench
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {renderNavList(false, true)}

            <div className="border-t border-[#E5E7EB] p-2 bg-[#F8F9FA] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onSaveRun?.();
                  onCloseMobile?.();
                }}
                className="h-8 px-2 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-[6px] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#4B5563]" strokeWidth={1.75} />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenBackup?.();
                  onCloseMobile?.();
                }}
                className="h-8 px-2 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-[6px] cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#4B5563]" strokeWidth={1.75} />
                <span>Backup</span>
              </button>
              <button
                type="button"
                disabled={!hasActiveExperiment}
                onClick={() => {
                  onPrintReport?.();
                  onCloseMobile?.();
                }}
                className="h-8 px-2 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] disabled:opacity-45 rounded-[6px] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#4B5563]" strokeWidth={1.75} />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenDocumentation?.();
                  onCloseMobile?.();
                }}
                className="h-8 px-2 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-[6px] cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#4B5563]" strokeWidth={1.75} />
                <span>Guide</span>
              </button>
            </div>

            {renderStorageFooter(false)}
          </aside>
        </div>
      )}
    </>
  );
}
