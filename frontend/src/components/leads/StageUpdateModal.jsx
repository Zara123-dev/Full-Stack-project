import React, { useState, useEffect } from 'react';
import { X, ArrowRight, DollarSign, Calendar, Loader2, FileText, Handshake, Trophy } from 'lucide-react';
import { updateLeadStage } from '../../services/siteVisitService';

const ALL_STAGES = [
  { value: 'NEW_LEAD',           label: 'New Lead',           color: 'bg-slate-100 text-slate-700 border-slate-300' },
  { value: 'SITE_VISIT',        label: 'Site Visit',         color: 'bg-blue-100 text-blue-700 border-blue-300' },
  { value: 'ACTIVE_NEGOTIATION', label: 'Active Negotiation', color: 'bg-amber-100 text-amber-700 border-amber-300' },
  { value: 'CLOSED_DEAL',       label: 'Closed Deal',        color: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  { value: 'DISQUALIFIED',      label: 'Lead Lost',          color: 'bg-rose-100 text-rose-700 border-rose-300' },
];

export const StageUpdateModal = ({ isOpen, onClose, lead, onSuccess }) => {
  const [selectedStage, setSelectedStage] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [closingDate, setClosingDate] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && lead) {
      setSelectedStage('');
      setDealValue(lead.dealValue || lead.budget || '');
      setClosingDate(lead.closingDate ? new Date(lead.closingDate).toISOString().split('T')[0] : '');
      setNotes('');
      setError('');
    }
  }, [isOpen, lead]);

  if (!isOpen || !lead) return null;

  const currentStage = lead.stage || 'NEW_LEAD';
  const currentLabel = ALL_STAGES.find(s => s.value === currentStage)?.label || currentStage;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!selectedStage || selectedStage === currentStage) {
      setError('Please select a different stage.');
      return;
    }
    try {
      setLoading(true);
      const payload = { stage: selectedStage, notes: notes || null };
      if (selectedStage === 'CLOSED_DEAL') {
        payload.dealValue = dealValue;
        payload.closingDate = closingDate || new Date().toISOString().split('T')[0];
      }
      await updateLeadStage(lead.id, payload);
      onSuccess && onSuccess(selectedStage);
      onClose();
    } catch (err) {

      setError(err?.response?.data?.message || 'Failed to update lead stage.');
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
            <h2 className="text-white font-bold text-lg">Update Lead Stage</h2>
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

          {/* Current Stage */}
          <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
            <span className="text-xs text-slate-500">Current Stage:</span>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">{currentLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 ml-auto" />
          </div>

          {/* Stage Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">Move Lead To</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_STAGES.map((stage) => (
                <button key={stage.value} type="button" onClick={() => setSelectedStage(stage.value)}
                  className={`px-3 py-2.5 rounded-lg text-xs font-semibold border-2 transition-all text-left ${
                    selectedStage === stage.value
                      ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                      : stage.value === currentStage
                      ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-default'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}>
                  {stage.value === currentStage && <span className="block text-[9px] text-slate-400 font-normal mb-0.5">Current</span>}
                  {stage.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Negotiation details */}
          {selectedStage === 'ACTIVE_NEGOTIATION' && (
            <div className="space-y-3 p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-xl animate-fadeIn">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-indigo-900 border-b border-indigo-200 pb-1.5">
                <Handshake className="w-4 h-4 text-indigo-700" />
                <span>Active Negotiation Details</span>
              </div>
              <p className="text-xs text-indigo-700 font-medium">
                Moving lead to active negotiation. Add remarks on terms, proposals, or client requests:
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Negotiation Remarks / Discussion Notes</span>
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter remarks regarding pricing discussion, counter offers, payment schedule..."
                  rows={3}
                  className="w-full px-3 py-2 text-xs border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 bg-white resize-none placeholder:text-slate-400"
                />
              </div>
            </div>
          )}

          {/* Closed Deal details */}
          {selectedStage === 'CLOSED_DEAL' && (
            <div className="space-y-3 p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl animate-fadeIn">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-emerald-900 border-b border-emerald-200 pb-1.5">
                <Trophy className="w-4 h-4 text-emerald-700" />
                <span>Closed Deal Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Final Deal Value (PKR)
                  </label>
                  <input
                    type="number"
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    placeholder="e.g. 25000000"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Closing Date</span>
                  </label>
                  <input
                    type="date"
                    value={closingDate}
                    onChange={(e) => setClosingDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Closing Remarks / Deal Notes</span>
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter remarks regarding finalized deal, booking token, payment method, handover date..."
                  rows={3}
                  className="w-full px-3 py-2 text-xs border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 bg-white resize-none placeholder:text-slate-400"
                />
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition">Cancel</button>
            <button type="submit" disabled={loading || !selectedStage || selectedStage === currentStage}
              className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Updating...' : 'Update Stage'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
