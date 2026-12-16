import React from 'react';
import { Plus, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NotificationBell } from './NotificationBell';

export const TopHeader = ({
  title = "Dashboard",
  breadcrumb = "Operations Overview",
  onOpenImport,
  onToggleMobileSidebar
}) => {
  const { role, user } = useAuth();
  const currentRole = user?.role || role;
  const isAdmin = currentRole === 'ADMIN';

  return (
    <header className="bg-crm-bg border-b border-crm-border shadow-neu-sm px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Hamburger & Breadcrumbs & Page Header */}
      <div className="flex items-center space-x-3">
        {/* Hamburger Toggle Button for Mobile & Tablet */}
        <button
          onClick={onToggleMobileSidebar}
          aria-label="Toggle Navigation Menu"
          className="neu-btn p-2 lg:hidden shrink-0 cursor-pointer"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <div>
          <div className="flex items-center space-x-1.5 text-xs text-crm-muted font-medium mb-0.5 sm:mb-1">
            <span className="hidden sm:inline">Growth Desk</span>
            <span className="hidden sm:inline">/</span>
            <span className="text-crm-heading font-semibold truncate max-w-[140px] sm:max-w-none">{breadcrumb}</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <h1 className="text-2xl font-semibold text-crm-heading tracking-tight truncate max-w-[150px] sm:max-w-none">{title}</h1>
          </div>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
        {/* Real-time Notification Bell */}
        <NotificationBell />

        {/* Admin Excel Upload Action */}
        {isAdmin && onOpenImport && (
          <button
            onClick={onOpenImport}
            className="neu-btn-primary inline-flex items-center space-x-1 sm:space-x-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Import Excel</span>
            <span className="sm:hidden">Import</span>
          </button>
        )}
      </div>
    </header>
  );
};
