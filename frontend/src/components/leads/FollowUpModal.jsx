import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calendar, 
  Clock, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  FileText,
  Hourglass
} from 'lucide-react';
import { setFollowUpDate } from '../../services/leadService';
import { formatDate } from '../../utils/formatters';

export const FollowUpModal = ({ isOpen, onClose, lead, onSuccess }) => {
  const [selectedDateTime, setSelectedDateTime] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (lead) {
      // Default to 48 hours from now for new follow-ups
      const auto48 = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const isoStr = new Date(auto48.getTime() - auto48.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setSelectedDateTime(isoStr);
      setNotes('');
      setError('');
    }
  }, [lead]);

  if (!isOpen || !lead) return null;

  const existingCount = (lead?.followUps && lead.followUps.length > 0)
    ? lead.followUps.length
    : (lead?.followUpDate ? 1 : 0);
  const nextFollowUpNumber = existingCount + 1;


  // Preset Shortcut Handler
  const setPresetHours = (hours) => {
    const targetDate = new Date(Date.now() + hours * 60 * 60 * 1000);
    const isoStr = new Date(targetDate.getTime() - targetDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setSelectedDateTime(isoStr);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');

      await setFollowUpDate(lead.id, {
        followUpDate: selectedDateTime ? new Date(selectedDateTime).toISOString() : null,
        followUpNotes: notes
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to set follow-up date:', err);
      setError(err.response?.data?.message || 'Failed to save follow-up date.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] sm:max-h-[88vh] my-auto relative">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-900 via-amber-800 to-amber-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-amber-200 hover:text-white hover:bg-amber-800/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center space-x-2 text-amber-300 font-semibold text-xs uppercase tracking-wider">
              <Calendar className="w-4 h-4 animate-bounce" />
              <span>Schedule Follow-Up</span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-400 text-slate-900 uppercase">
              Logging Follow-up {nextFollowUpNumber}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">{lead.name}</h2>
          <p className="text-xs text-amber-100/90 mt-1">
            Phone: <strong className="text-white">{lead.phone || 'N/A'}</strong> • Property: <strong className="text-white">{lead.property || 'General'}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Automatic 48H Fallback Info Badge */}
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start space-x-2.5 text-amber-900 text-xs font-medium">
            <Hourglass className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Follow-Up History Logging Active</p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                This entry will be logged into client history as <strong>Follow up {nextFollowUpNumber}</strong> while preserving previous follow-ups.
              </p>
            </div>
          </div>

          {/* Calendar Picker Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center space-x-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-600" />
              <span>Select Follow-Up Date & Time <span className="text-red-500">*</span></span>
            </label>
            <input
              type="datetime-local"
              value={selectedDateTime}
              onChange={(e) => setSelectedDateTime(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-xs font-semibold rounded-lg px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:bg-white focus:outline-none transition-all"
              required
            />
          </div>

          {/* Preset Shortcuts */}
          <div>
            <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              Quick Shortcuts:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPresetHours(48)}
                className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 text-[11px] font-bold rounded-lg transition-colors text-center border border-amber-300"
              >
                ⚡ Auto 48 Hours
              </button>
              <button
                type="button"
                onClick={() => setPresetHours(24)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg transition-colors text-center border border-slate-200"
              >
                Tomorrow (24h)
              </button>
              <button
                type="button"
                onClick={() => setPresetHours(72)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg transition-colors text-center border border-slate-200"
              >
                In 3 Days
              </button>
              <button
                type="button"
                onClick={() => setPresetHours(168)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg transition-colors text-center border border-slate-200"
              >
                In 1 Week
              </button>
            </div>
          </div>

          {/* Optional Notes Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center space-x-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>Notes for Follow up {nextFollowUpNumber}</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`Add notes for Follow up ${nextFollowUpNumber}...`}
              rows={2}
              className="w-full bg-slate-50 border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-amber-500 focus:bg-white focus:outline-none transition-all resize-none"
            />
          </div>

          {/* Action Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-2 shadow-sm"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Scheduling...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save Follow-up Date</span>
                </>
              )}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
