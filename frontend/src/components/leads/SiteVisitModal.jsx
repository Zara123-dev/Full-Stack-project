import React, { useState } from 'react';
import { X, Calendar, Clock, Building2, FileText, Loader2 } from 'lucide-react';
import { createSiteVisit } from '../../services/siteVisitService';

export const SiteVisitModal = ({ isOpen, onClose, lead, onSuccess }) => {
  const [form, setForm] = useState({
    property: lead?.property || '',
    scheduledDate: '',
    scheduledTime: '',
    status: 'DUE',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !lead) return null;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.scheduledDate) {
      setError('Scheduled Date is required.');
      return;
    }
    try {
      setLoading(true);
      await createSiteVisit({ leadId: lead.id, ...form });
      onSuccess && onSuccess();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to schedule site visit.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[88vh] my-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 to-slate-800">
          <div>
            <h2 className="text-white font-bold text-lg">Schedule Site Visit</h2>
            <p className="text-slate-400 text-xs mt-0.5 truncate max-w-xs">
              Lead: <span className="text-blue-300 font-medium">{lead.name}</span>
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">{error}</div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <Building2 className="w-3.5 h-3.5 inline mr-1" />Property
            </label>
            <input type="text" name="property" value={form.property} onChange={handleChange} placeholder="e.g. EverNest Heights – Tower A"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition bg-slate-50" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                <Calendar className="w-3.5 h-3.5 inline mr-1" />Date <span className="text-rose-500">*</span>
              </label>
              <input type="date" name="scheduledDate" value={form.scheduledDate} onChange={handleChange} required
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                <Clock className="w-3.5 h-3.5 inline mr-1" />Time
              </label>
              <input type="time" name="scheduledTime" value={form.scheduledTime} onChange={handleChange}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition bg-slate-50" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Initial Status</label>
            <select name="status" value={form.status} onChange={handleChange}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition bg-slate-50">
              <option value="DUE">Due</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="NOT_DONE">Not Done</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <FileText className="w-3.5 h-3.5 inline mr-1" />Notes
            </label>
            <textarea name="notes" value={form.notes} onChange={handleChange} rows={3} placeholder="Additional notes..."
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition bg-slate-50 resize-none" />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition disabled:opacity-60 flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Scheduling...' : 'Schedule Visit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
