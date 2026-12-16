import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminOverviewPage } from './AdminOverviewPage';
import { AdminLeadsPage } from './AdminLeadsPage';
import { AdminQualifiedLeadsPage } from './AdminQualifiedLeadsPage';
import { AdminSiteVisitsPage } from './AdminSiteVisitsPage';
import { AdminNegotiationsPage } from './AdminNegotiationsPage';
import { AdminClosedDealsPage } from './AdminClosedDealsPage';
import { AdminDisqualifiedLeadsPage } from './AdminDisqualifiedLeadsPage';
import { AdminEmployeePerformancePage } from './AdminEmployeePerformancePage';
import { AdminTeamManagementPage } from './AdminTeamManagementPage';
import { AdminTasksPage } from './AdminTasksPage';
import { ProfilePage } from '../../pages/ProfilePage';
import { AiAssistantPage } from '../../pages/AiAssistantPage';

export const AdminDashboard = () => {
  return (
    <Routes>
      {/* Default — redirect /admin to /admin/overview */}
      <Route index element={<Navigate to="overview" replace />} />
      <Route path="overview" element={<AdminOverviewPage />} />
      <Route path="leads" element={<AdminLeadsPage />} />
      <Route path="qualified-leads" element={<AdminQualifiedLeadsPage />} />
      <Route path="site-visits" element={<AdminSiteVisitsPage />} />
      <Route path="negotiations" element={<AdminNegotiationsPage />} />
      <Route path="closed-deals" element={<AdminClosedDealsPage />} />
      <Route path="disqualified-leads" element={<AdminDisqualifiedLeadsPage />} />
      <Route path="employee-performance" element={<AdminEmployeePerformancePage />} />
      <Route path="team-management" element={<AdminTeamManagementPage />} />
      <Route path="tasks" element={<AdminTasksPage />} />
      <Route path="ai-assistant" element={<AiAssistantPage />} />
      <Route path="profile" element={<ProfilePage />} />
      {/* Fallback */}
      <Route path="*" element={<Navigate to="overview" replace />} />
    </Routes>
  );
};
