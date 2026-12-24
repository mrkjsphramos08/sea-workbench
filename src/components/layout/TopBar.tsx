'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  FolderOpen,
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  Save,
  Search,
} from 'lucide-react';
import { Experiment, ExperimentStatus } from '../../domain/models/types';
import { SaveStatus } from '../../store/useWorkbenchStore';
import { Button } from '../ui/Primitives';

const STATUS_OPTIONS: ExperimentStatus[] = [
  'Draft',
  'Planned',
  'In Progress',
  'Measurements Pending',
  'Analysis in Progress',
  'Under Review',
  'Completed',
  'Archived',
];

function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Not saved';
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

export function TopBar({
  activeExperiment,
  experiments = [],
  sidebarCollapsed,
  saveStatus,
  lastSavedAt,
  onToggleSidebar,
  onOpenMobileMenu,
  onSelectExperiment,
  onUpdateStatus,
  onOpenNewExperiment,
  onSaveRun,
  onOpenLoadRun,
  onPrintReport,
  onOpenOverview,
  onOpenSearch,
  onOpenDocumentation,
}: {
  activeExperiment: Experiment | null;
  experiments?: Experiment[];
  sidebarCollapsed: boolean;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  onToggleSidebar: () => void;
  onOpenMobileMenu?: () => void;
  onSelectExperiment?: (uuid: string) => void;
  onUpdateTitle?: (title: string) => void;
  onUpdateStatus: (status: ExperimentStatus) => void;
  onOpenNewExperiment: () => void;
  onSaveRun: () => void;
  onOpenLoadRun: () => void;
  onPrintReport: () => void;
  onOpenOverview?: () => void;
  onOpenSearch?: () => void;
  onOpenDocumentation?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('click', handleClickOutside, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('click', handleClickOutside, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const savedLabel =
    saveStatus === 'error'
      ? 'Save error'
      : saveStatus === 'saving'
        ? 'Saving...'
        : `Saved ${formatSavedTime(lastSavedAt)}`;

  return (
    <header className="sticky top-0 z-30 h-11 bg-white border-b border-[#E5E7EB] px-2.5 sm:px-3.5 flex items-center justify-between gap-2 no-print">
      {/* Left: Nav Toggle + Wordmark + Active Experiment Switcher */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            title="Open navigation menu"
            className="lg:hidden h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={
            sidebarCollapsed
              ? 'Expand navigation sidebar'
              : 'Collapse navigation sidebar'
          }
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>

        <span className="text-[13px] font-semibold tracking-[-0.02em] text-[#111827] whitespace-nowrap select-none shrink-0">
          SEA Workbench
        </span>

        {activeExperiment && (
          <>
            <span className="text-[#D1D5DB] select-none shrink-0" aria-hidden="true">
              /
            </span>
            {experiments.length > 0 && onSelectExperiment ? (
              <select
                aria-label="Switch active experiment"
                title={`${activeExperiment.experimentId} — ${activeExperiment.title} (${activeExperiment.status})`}
                value={activeExperiment.uuid}
                onChange={(e) => onSelectExperiment(e.target.value)}
                className="h-7 py-0 px-2 font-mono tabular-nums text-[12px] font-medium text-[#0F52BA] bg-[#F8F9FA] border border-[#E5E7EB] hover:border-[#0F52BA] focus:bg-white focus:border-[#0F52BA] rounded-[5px] cursor-pointer w-full max-w-[155px] sm:max-w-[260px] md:max-w-[340px] min-w-0"
              >
                {experiments.map((exp) => (
                  <option key={exp.uuid} value={exp.uuid}>
                    {exp.experimentId} — {exp.title}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-mono tabular-nums text-[12px] font-medium text-[#0F52BA] truncate">
                {activeExperiment.experimentId}
              </span>
            )}
            <span className="hidden xl:inline text-[11.5px] text-[#6B7280] whitespace-nowrap shrink-0">
              {activeExperiment.status}
            </span>
          </>
        )}
      </div>

      {/* Right: Save Status + Search + Primary New + Secondary Actions Menu */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-[#6B7280] mr-1 whitespace-nowrap"
          title={savedLabel}
          aria-live="polite"
        >
          {saveStatus === 'error' ? (
            <>
              <AlertCircle
                className="w-3.5 h-3.5 text-[#991B1B]"
                strokeWidth={1.75}
              />
              <span className="text-[#991B1B]">Error</span>
            </>
          ) : saveStatus === 'saving' ? (
            <span>Saving…</span>
          ) : (
            <>
              <Check
                className="w-3.5 h-3.5 text-[#065F46]"
                strokeWidth={1.75}
              />
              <span>Saved</span>
            </>
          )}
        </span>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => onOpenSearch?.()}
          ariaLabel="Search workspace records (Ctrl+K)"
          title="Search workspace (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span className="hidden md:inline">Search</span>
          <kbd className="hidden lg:inline-flex items-center px-1 py-0.5 text-[10px] font-sans font-medium leading-none text-[#4B5563] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[3px]">
            Ctrl+K
          </kbd>
        </Button>

        <Button
          variant="primary"
          size="sm"
          onClick={onOpenNewExperiment}
          ariaLabel="Create a new blank experiment"
          title="New experiment"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">New Experiment</span>
        </Button>

        <div className="relative" ref={menuRef}>
          <Button
            variant="secondary"
            size="sm"
            className="px-2"
            onClick={() => setMenuOpen((prev) => !prev)}
            ariaLabel="Workspace menu"
            title="Backup, print, status & guide"
          >
            <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
          </Button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Workspace actions"
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute right-0 mt-1.5 w-56 bg-white border border-[#E5E7EB] rounded-[8px] shadow-md py-1.5 z-50 text-[12.5px]"
            >
              {activeExperiment && (
                <div className="px-3 py-1.5 border-b border-[#E5E7EB] mb-1">
                  <label
                    htmlFor="topbar-menu-status"
                    className="block text-[10.5px] font-medium text-[#6B7280] mb-1"
                  >
                    Active Status
                  </label>
                  <select
                    id="topbar-menu-status"
                    aria-label="Active experiment status"
                    value={activeExperiment.status}
                    onChange={(e) => {
                      onUpdateStatus(e.target.value as ExperimentStatus);
                    }}
                    className="w-full h-7 px-2 text-[12px] text-[#111827] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] cursor-pointer"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeExperiment && onOpenOverview && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenOverview();
                  }}
                  className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} />
                  <span>Overview &amp; Snapshots</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onSaveRun();
                }}
                className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} />
                <span>Save Workspace Now</span>
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid="topbar-backup-menu-item"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenLoadRun();
                  setMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} />
                <span>Backup / Load JSON…</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={!activeExperiment}
                onClick={() => {
                  setMenuOpen(false);
                  onPrintReport();
                }}
                className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40 flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} />
                <span>Print A4 Report</span>
              </button>

              <div className="my-1 border-t border-[#E5E7EB]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDocumentation?.();
                }}
                className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} />
                <span>Guide &amp; Scope</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
