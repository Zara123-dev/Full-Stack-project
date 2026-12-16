import React, { useState, useEffect } from 'react';
import { UserCheck, Users, X, Shield, Briefcase, CheckCircle2, Layers } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSystemUsers, assignLead, assignBulkLeads } from '../../services/leadService';

export const AssignLeadModal = ({ isOpen, onClose, lead, leadIds, assignType = 'BOTH', onSuccess }) => {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [managerId, setManagerId] = useState('');
  const [salesId, setSalesId] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'ADMIN';
  const isManager = user?.role === 'MANAGER';
  const isBulk = Array.isArray(leadIds) && leadIds.length > 0;

  useEffect(() => {
    if (isOpen) {
      if (isBulk) {
        setManagerId('');
        setSalesId('');
      } else {
        setManagerId(lead?.assignedManagerId || lead?.assignedManager?.id || '');
        setSalesId(lead?.assignedSalesRepresentativeId || lead?.assignedSalesRepresentative?.id || '');
      }
      setError('');
      fetchUsers();
    }
  }, [isOpen, lead, isBulk, leadIds]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await getSystemUsers();
      if (data.success) {
        setUsers(data.users || []);
      }
    } catch (err) {
      console.error('Failed to load system users for assignment:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || (!lead && !isBulk)) return null;

  const managersList = users.filter((u) => u.role === 'MANAGER' || u.role === 'ADMIN');
  const salesRepsList = users.filter((u) => u.role === 'SALES_REPRESENTATIVE');

  const showManager = (assignType === 'MANAGER' || assignType === 'BOTH') && isAdmin;
  const showSales = (assignType === 'SALES_REP' || assignType === 'BOTH') && (isAdmin || isManager);

  const modalTitle = isBulk
    ? assignType === 'MANAGER'
      ? `Bulk Assign Manager (${leadIds.length} Leads)`
      : assignType === 'SALES_REP'
      ? `Bulk Assign Sales Rep (${leadIds.length} Leads)`
      : `Bulk Assign Leads (${leadIds.length} Selected)`
    : assignType === 'MANAGER'
    ? 'Assign Team Lead (Manager)'
    : assignType === 'SALES_REP'
    ? 'Assign Employee (Sales Representative)'
    : 'Assign Lead';

  const modalIconBg = isBulk
    ? 'bg-blue-50 text-blue-600 border-blue-100'
    : assignType === 'MANAGER'
    ? 'bg-purple-50 text-purple-600 border-purple-100'
    : assignType === 'SALES_REP'
    ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
    : 'bg-blue-50 text-blue-600 border-blue-100';

  const ModalIcon = isBulk ? Layers : assignType === 'MANAGER' ? Briefcase : UserCheck;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');

      if (isBulk) {
        const payload = {
          ids: leadIds
        };
        if (showManager) {
          payload.assignedManagerId = managerId || null;
        }
        if (showSales) {
          payload.assignedSalesRepresentativeId = salesId || null;
        }

        const res = await assignBulkLeads(payload);
        if (res.success) {
          if (onSuccess) onSuccess();
          onClose();
        }
      } else {
        const payload = {};
        if (showManager) {
          payload.assignedManagerId = managerId || null;
        }
        if (showSales) {
          payload.assignedSalesRepresentativeId = salesId || null;
        }

        const res = await assignLead(lead.id, payload);
        if (res.success) {
          if (onSuccess) onSuccess();
          onClose();
        }
      }
    } catch (err) {
      console.error('Lead assignment failed:', err);
      setError(err.response?.data?.message || 'Failed to update lead assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn select-none">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] sm:max-h-[88vh] my-auto relative overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className={`p-2 rounded-xl border ${modalIconBg}`}>
              <ModalIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{modalTitle}</h3>
              {isBulk ? (
                <p className="text-xs text-blue-600 font-semibold flex items-center gap-1 mt-0.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Assigning {leadIds.length} selected lead{leadIds.length > 1 ? 's' : ''}</span>
                </p>
              ) : (
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Lead: <span className="font-bold text-slate-800">{lead?.name}</span>
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-2.5 bg-red-50 text-red-600 text-xs font-semibold rounded-lg border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Sales Representative Selection */}
          {showSales && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center space-x-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Assign to Sales Representative</span>
              </label>
              <select
                value={salesId}
                onChange={(e) => setSalesId(e.target.value)}
                disabled={loading || submitting}
                className="w-full bg-slate-50 text-xs text-slate-800 border border-slate-300 rounded-lg px-3 py-2.5 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="">-- {isBulk ? 'Unassigned (Remove Sales Rep assignment)' : 'Unassigned (No Sales Rep)'} --</option>
                {salesRepsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Manager / Team Lead Selection */}
          {showManager && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center space-x-1.5">
                <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                <span>Assign to Team Lead (Manager)</span>
              </label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                disabled={loading || submitting}
                className="w-full bg-slate-50 text-xs text-slate-800 border border-slate-300 rounded-lg px-3 py-2.5 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="">-- {isBulk ? 'Unassigned / Leave Manager Unchanged' : 'Unassigned (No Team Lead)'} --</option>
                {managersList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-2 text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200 leading-relaxed">
            💡 <strong className="text-slate-700">Portal Sync:</strong> Assigning {isBulk ? `these ${leadIds.length} leads` : 'this lead'} will immediately make {isBulk ? 'them' : 'it'} visible in the assigned Sales Representative and Manager portals.
          </div>

          {/* Action Buttons */}
          <div className="pt-4 flex items-center justify-end space-x-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || loading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5 shadow-sm"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>{isBulk ? 'Assigning Leads...' : 'Saving Assignment...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isBulk ? `Assign ${leadIds.length} Lead${leadIds.length > 1 ? 's' : ''}` : 'Save Assignment'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
