import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { ExcelImportModal } from '../leads/ExcelImportModal';
import { AddLeadModal } from '../leads/AddLeadModal';
import { LeadCallQualifyModal } from '../leads/LeadCallQualifyModal';
import { AssignLeadModal } from '../leads/AssignLeadModal';
import { UncontactedLeadReminderToast } from '../common/UncontactedLeadReminderToast';
import { UnassignedLeadReminderToast } from '../common/UnassignedLeadReminderToast';

export const PortalLayout = ({ children, title, breadcrumb, onRefreshLeads }) => {
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAddLeadModalOpen, setIsAddLeadModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [qualifyLeadObj, setQualifyLeadObj] = useState(null);
  const [assignLeadObj, setAssignLeadObj] = useState(null);

  const handleRefresh = () => {
    if (onRefreshLeads) {
      onRefreshLeads();
    }
  };

  return (
    <div className="flex min-h-screen bg-crm-bg font-sans text-crm-heading antialiased relative overflow-hidden">
      {/* Mobile Sidebar Backdrop Overlay */}
      {isMobileSidebarOpen && (
        <div
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Dark Navy Sidebar */}
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Container */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <TopHeader
          title={title}
          breadcrumb={breadcrumb}
          onOpenImport={() => setIsImportModalOpen(true)}
          onOpenAddLead={() => setIsAddLeadModalOpen(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex-1 overflow-y-auto relative z-0">
          {children}
        </main>
      </div>

      {/* Admin Excel Import Modal */}
      <ExcelImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={handleRefresh}
      />

      {/* Manual Add Lead Modal (All Portals) */}
      <AddLeadModal
        isOpen={isAddLeadModalOpen}
        onClose={() => setIsAddLeadModalOpen(false)}
        onSuccess={handleRefresh}
      />

      {/* Assign Lead Modal Triggered via Toast Notification */}
      <AssignLeadModal
        isOpen={!!assignLeadObj}
        lead={assignLeadObj}
        assignType="BOTH"
        onClose={() => setAssignLeadObj(null)}
        onSuccess={handleRefresh}
      />

      {/* Call Qualify Modal Triggered via Toast Notification */}
      <LeadCallQualifyModal
        isOpen={!!qualifyLeadObj}
        lead={qualifyLeadObj}
        onClose={() => setQualifyLeadObj(null)}
        onSuccess={handleRefresh}
      />

      {/* Floating Lead Reminder Notifications (Top-mounted compact bar on mobile, bottom-corner cards on desktop) */}
      <div className="fixed top-3 left-2 right-2 sm:static sm:inset-auto z-50 flex flex-col gap-2 pointer-events-none">
        <UnassignedLeadReminderToast
          onOpenAssignModal={(lead) => setAssignLeadObj(lead)}
        />
        <UncontactedLeadReminderToast
          onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
        />
      </div>
    </div>
  );
};
