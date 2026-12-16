import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  Building2,
  Calendar,
  Target,
  CalendarClock,
  PhoneCall,
  Clock,
  History,
  UserCheck,
  XCircle,
  AlertTriangle,
  Handshake,
  Trophy,
  LifeBuoy,
  CheckCircle,
  Plus,
  ChevronDown,
  Layers,
  Edit3,
  ArrowLeft,
  MessageSquare
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { updateLeadStage, resolveLeadAssistance } from '../../services/leadService';
import { updateSiteVisitStatus } from '../../services/siteVisitService';
import { useAuth } from '../../context/AuthContext';

export const LeadDetailsModal = ({
  isOpen,
  onClose,
  lead,
  onOpenQualifyModal,
  onDisqualifyLead,
  onSuccess
}) => {
  const { user } = useAuth();
  const isSalesRep = user?.role === 'SALES_REPRESENTATIVE';
  const [activeTab, setActiveTab] = useState('CONTACT');
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [disqualifying, setDisqualifying] = useState(false);
  const [showDisqualifyConfirm, setShowDisqualifyConfirm] = useState(false);
  const [disqualifyError, setDisqualifyError] = useState('');
  const [resolvingAssistance, setResolvingAssistance] = useState(false);
  const [updatingVisitId, setUpdatingVisitId] = useState(null);
  const [siteVisitStatuses, setSiteVisitStatuses] = useState({});

  useEffect(() => {
    setSiteVisitStatuses({});
  }, [lead?.id]);

  if (!isOpen || !lead) return null;

  const handleResolveAssistance = async () => {
    try {
      setResolvingAssistance(true);
      await resolveLeadAssistance(lead.id);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to resolve assistance:', err);
    } finally {
      setResolvingAssistance(false);
    }
  };

  const handleDirectDisqualify = async () => {
    try {
      setDisqualifying(true);
      setDisqualifyError('');
      await updateLeadStage(lead.id, 'DISQUALIFIED');
      setShowDisqualifyConfirm(false);
      if (onSuccess) onSuccess();
      if (onDisqualifyLead) onDisqualifyLead(lead);
      onClose();
    } catch (err) {
      setDisqualifyError(err.response?.data?.message || err.message || 'Failed to disqualify lead');
    } finally {
      setDisqualifying(false);
    }
  };

  const handleUpdateSiteVisitStatus = async (item, newStatus) => {
    const targetId = item.visitId || item.id;
    try {
      setUpdatingVisitId(item.id);
      setSiteVisitStatuses((prev) => ({
        ...prev,
        [item.id]: newStatus,
        ...(item.visitId ? { [item.visitId]: newStatus } : {})
      }));
      await updateSiteVisitStatus(targetId, newStatus);
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Failed to update site visit status:', err);
      alert(err.response?.data?.message || 'Failed to update site visit status');
    } finally {
      setUpdatingVisitId(null);
    }
  };

  // Qualification fields check
  let qualScore = 0;
  if (lead.budget && String(lead.budget).trim() !== '') qualScore++;
  if (lead.desiredPropertySize && lead.desiredPropertySize.trim() !== '') qualScore++;
  if (lead.holdingPeriod && lead.holdingPeriod.trim() !== '') qualScore++;
  if (lead.purpose && lead.purpose.trim() !== '') qualScore++;

  // Build unified history items list for all actions (Follow-Up, Site Visit, Active Negotiation, Closed Deal, etc.)
  const rawActivities = Array.isArray(lead.activities) ? lead.activities : [];

  // Map database activities to standard card format
  const mappedActivities = rawActivities.map((item, idx) => {
    let visitId = item.id;
    let visitStatus = item.status;
    let matched = null;
    if (item.type === 'SITE_VISIT') {
      // 1. Match by explicit [ref:UUID] if present
      const refMatch = item.title && item.title.match(/\[ref:([^\]]+)\]/);
      if (refMatch) {
        matched = (lead.siteVisits || []).find((sv) => sv.id === refMatch[1]);
      }

      // 2. Otherwise match 1-to-1 by chronological index among SITE_VISIT activities and siteVisits
      if (!matched) {
        const siteVisitActivities = rawActivities
          .filter((a) => a.type === 'SITE_VISIT')
          .sort((a, b) => new Date(a.createdAt || a.date) - new Date(b.createdAt || b.date));
        const sortedSiteVisits = (lead.siteVisits || [])
          .slice()
          .sort((a, b) => new Date(a.createdAt || a.scheduledDate) - new Date(b.createdAt || b.scheduledDate));
        const actIndex = siteVisitActivities.findIndex((a) => a.id === item.id);
        if (actIndex !== -1 && sortedSiteVisits[actIndex]) {
          matched = sortedSiteVisits[actIndex];
        }
      }

      if (matched) {
        visitId = matched.id;
        visitStatus = matched.status || item.status || 'DUE';
      }
    }

    let followUpId = item.id;
    let matchedFollowUp = null;
    if (item.type === 'FOLLOW_UP') {
      matchedFollowUp = (lead.followUps || []).find((fu) => fu.id === item.id);
      if (!matchedFollowUp) {
        matchedFollowUp = (lead.followUps || []).find((fu) =>
          (fu.followUpDate && item.date && Math.abs(new Date(fu.followUpDate) - new Date(item.date)) < 60000) ||
          (fu.createdAt && item.createdAt && Math.abs(new Date(fu.createdAt) - new Date(item.createdAt)) < 60000)
        );
      }
      if (matchedFollowUp) {
        followUpId = matchedFollowUp.id;
      }
    }

    const isItemEdited = Boolean(
      item.isEdited ||
      (item.updatedAt && item.createdAt && (new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime() > 1000)) ||
      (matched?.updatedAt && matched?.createdAt && (new Date(matched.updatedAt).getTime() - new Date(matched.createdAt).getTime() > 1000)) ||
      (matchedFollowUp?.updatedAt && matchedFollowUp?.createdAt && (new Date(matchedFollowUp.updatedAt).getTime() - new Date(matchedFollowUp.createdAt).getTime() > 1000))
    );

    return {
      id: item.id || `act-${idx}`,
      visitId: visitId || item.id,
      followUpId: followUpId || item.id,
      type: item.type,
      title: item.title || (
        item.type === 'FIRST_RESPONSE' ? 'First Response' :
          item.type === 'FOLLOW_UP' ? 'Follow up' :
            item.type === 'SITE_VISIT' ? 'Site Visit' :
              item.type === 'ACTIVE_NEGOTIATION' ? 'Active Negotiation Stage' :
                item.type === 'CLOSED_DEAL' ? 'Closed Deal Finalized' :
                  item.type === 'DISQUALIFIED' ? 'Lead Lost' :
                    'Action Logged'
      ),
      date: item.date || item.createdAt,
      scheduledDate: item.date || item.createdAt,
      scheduledTime: item.scheduledTime || '',
      property: item.property || lead.property || 'General Inquiry',
      status: visitStatus || (item.type === 'SITE_VISIT' ? 'DUE' : undefined),
      dealValue: item.dealValue || lead.dealValue,
      notes: item.notes,
      callStatus: item.callStatus || lead.callStatus || 'Not Recorded',
      callDuration: item.callDuration || lead.callDuration || 'N/A',
      createdAt: item.createdAt || item.date || new Date().toISOString(),
      updatedAt: item.updatedAt || (matched && matched.updatedAt) || (matchedFollowUp && matchedFollowUp.updatedAt) || null,
      isEdited: isItemEdited
    };
  });

  // Fallback for followUps that might not be in lead.activities (legacy records)
  const legacyFollowUps = (lead.followUps && lead.followUps.length > 0)
    ? lead.followUps
      .filter((fu) => !mappedActivities.some((ma) => ma.type === 'FOLLOW_UP' && Math.abs(new Date(ma.createdAt || ma.date) - new Date(fu.createdAt || fu.followUpDate)) < 10000))
      .map((item, idx) => {
        const isEdited = Boolean(
          item.isEdited ||
          (item.updatedAt && item.createdAt && (new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime() > 1000))
        );
        return {
          id: item.id || `fu-leg-${idx}`,
          followUpId: item.id,
          type: 'FOLLOW_UP',
          title: 'Follow up',
          date: item.followUpDate,
          notes: item.notes,
          callStatus: item.callStatus || lead.callStatus || 'Not Recorded',
          callDuration: item.callDuration || lead.callDuration || 'N/A',
          createdAt: item.createdAt || item.followUpDate,
          updatedAt: item.updatedAt || null,
          isEdited
        };
      })
    : (!mappedActivities.some((ma) => ma.type === 'FOLLOW_UP') && lead.followUpDate ? [{
      id: 'fu-legacy-single',
      type: 'FOLLOW_UP',
      title: 'Follow up',
      date: lead.followUpDate,
      notes: lead.followUpNotes,
      callStatus: lead.callStatus || 'Not Recorded',
      callDuration: lead.callDuration || 'N/A',
      createdAt: lead.createdAt || lead.followUpDate,
      updatedAt: lead.updatedAt || null,
      isEdited: Boolean(lead.updatedAt && lead.createdAt && (new Date(lead.updatedAt).getTime() - new Date(lead.createdAt).getTime() > 1000))
    }] : []);

  // Fallback for siteVisits that might not be in lead.activities (legacy records)
  const legacySiteVisits = (lead.siteVisits && lead.siteVisits.length > 0)
    ? lead.siteVisits
      .filter((sv) => !mappedActivities.some((ma) => ma.type === 'SITE_VISIT' && Math.abs(new Date(ma.createdAt || ma.date) - new Date(sv.createdAt || sv.scheduledDate)) < 10000))
      .map((item, idx) => {
        const isEdited = Boolean(
          item.isEdited ||
          (item.updatedAt && item.createdAt && (new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime() > 1000))
        );
        return {
          id: item.id || `sv-leg-${idx}`,
          visitId: item.id,
          type: 'SITE_VISIT',
          title: 'Site Visit',
          property: item.property || lead.property || 'General Inquiry',
          scheduledDate: item.scheduledDate,
          scheduledTime: item.scheduledTime,
          status: item.status || 'DUE',
          notes: item.notes,
          callStatus: item.callStatus || lead.callStatus || 'Not Recorded',
          callDuration: item.callDuration || lead.callDuration || 'N/A',
          createdAt: item.createdAt || item.scheduledDate,
          updatedAt: item.updatedAt || null,
          isEdited
        };
      })
    : (!mappedActivities.some((ma) => ma.type === 'SITE_VISIT') && lead.stage === 'SITE_VISIT' ? [{
      id: 'sv-legacy-stage',
      visitId: 'sv-legacy-stage',
      type: 'SITE_VISIT',
      title: 'Site Visit Scheduled',
      property: lead.property || 'General Inquiry',
      scheduledDate: lead.updatedAt || lead.createdAt,
      scheduledTime: '',
      status: 'DUE',
      notes: 'Lead stage set to Site Visit.',
      callStatus: lead.callStatus || 'Not Recorded',
      callDuration: lead.callDuration || 'N/A',
      createdAt: lead.updatedAt || lead.createdAt,
      updatedAt: lead.updatedAt || null,
      isEdited: Boolean(lead.updatedAt && lead.createdAt && (new Date(lead.updatedAt).getTime() - new Date(lead.createdAt).getTime() > 1000))
    }] : []);

  // Legacy fallback if lead.stage was ACTIVE_NEGOTIATION or CLOSED_DEAL but no activities recorded
  const legacyNegotiation = (!mappedActivities.some((ma) => ma.type === 'ACTIVE_NEGOTIATION') && lead.stage === 'ACTIVE_NEGOTIATION') ? [{
    id: 'stage-neg-leg',
    type: 'ACTIVE_NEGOTIATION',
    title: 'Active Negotiation Stage',
    date: lead.updatedAt || lead.createdAt,
    notes: 'Lead advanced to Active Negotiation stage.',
    callStatus: lead.callStatus || 'Not Recorded',
    callDuration: lead.callDuration || 'N/A',
    createdAt: lead.updatedAt || lead.createdAt
  }] : [];

  const legacyClosed = (!mappedActivities.some((ma) => ma.type === 'CLOSED_DEAL') && (lead.stage === 'CLOSED_DEAL' || lead.dealValue)) ? [{
    id: 'stage-closed-leg',
    type: 'CLOSED_DEAL',
    title: 'Closed Deal Finalized',
    date: lead.closingDate || lead.updatedAt || lead.createdAt,
    dealValue: lead.dealValue || lead.budget,
    notes: 'Transaction finalized and closed successfully.',
    callStatus: lead.callStatus || 'Not Recorded',
    callDuration: lead.callDuration || 'N/A',
    createdAt: lead.updatedAt || lead.createdAt
  }] : [];

  // Combine all activity entries (First Response only included if real activity exists)
  const combinedList = [
    ...mappedActivities,
    ...legacyFollowUps,
    ...legacySiteVisits,
    ...legacyNegotiation,
    ...legacyClosed
  ];

  // Sort ascending first to assign sequential sequence numbers (e.g. Follow up 1, Follow up 2... Site Visit 1, Site Visit 2...)
  const sortedAsc = [...combinedList].sort((a, b) => new Date(a.createdAt || a.date) - new Date(b.createdAt || b.date));

  const typeCounters = {};
  const numberedList = sortedAsc.map((item) => {
    typeCounters[item.type] = (typeCounters[item.type] || 0) + 1;
    const count = typeCounters[item.type];
    let customTitle = item.title;
    if (item.type === 'FIRST_RESPONSE') customTitle = count > 1 ? `First Response ${count}` : 'First Response';
    else if (item.type === 'FOLLOW_UP') customTitle = `Follow up ${count}`;
    else if (item.type === 'SITE_VISIT') customTitle = `Site Visit ${count}`;
    else if (item.type === 'ACTIVE_NEGOTIATION') customTitle = count > 1 ? `Active Negotiation ${count}` : 'Active Negotiation Stage';
    else if (item.type === 'CLOSED_DEAL') customTitle = count > 1 ? `Closed Deal ${count}` : 'Closed Deal Finalized';

    return {
      ...item,
      title: customTitle
    };
  });

  // Final display list: First Response is ALWAYS displayed first (top of the history), followed by newest actions in descending order
  // Ensure First Response only appears at most ONCE in history
  const allFirstResponse = numberedList.filter((item) => item.type === 'FIRST_RESPONSE');
  const anyFirstResponseEdited = allFirstResponse.some((fr) => fr.isEdited);
  const firstResponseItems = allFirstResponse.length > 0
    ? [{
        ...allFirstResponse[allFirstResponse.length - 1],
        title: 'First Response',
        isEdited: Boolean(allFirstResponse[allFirstResponse.length - 1].isEdited || anyFirstResponseEdited)
      }]
    : [];
  const otherItems = numberedList.filter((item) => item.type !== 'FIRST_RESPONSE').reverse();
  const historyList = [...firstResponseItems, ...otherItems];

  return (
    <>
      <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
        <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] sm:max-h-[88vh] my-auto relative">

          {/* Header */}
          <div className="bg-gradient-to-r from-crm-sidebar via-slate-900 to-crm-sidebar text-white p-5 sm:p-6 relative shrink-0">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-2 text-blue-400 font-semibold text-xs uppercase tracking-wider mb-1">
              <User className="w-4 h-4" />
              <span>Client Profile Details</span>
            </div>

            <div className="mt-1">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{lead.name}</h2>
            </div>
          </div>

          {/* Assistance Request Notification Banner */}
          {lead.assistanceRequested && (
            <div className="mx-4 sm:mx-6 mt-4 p-4 rounded-xl bg-gradient-to-r from-rose-50 to-rose-100/70 border-2 border-rose-300 shadow-sm animate-fadeIn space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 pb-2">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <LifeBuoy className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-rose-950 uppercase tracking-wider">
                      Assistance Requested on Lead
                    </h4>
                    <p className="text-[11px] text-rose-700 font-medium">
                      Target: <strong className="text-rose-900">{lead.assistanceTarget === 'ALL' ? 'Admin & Manager' : lead.assistanceTarget === 'ADMIN' ? 'Admin Only' : lead.assistanceTarget === 'MANAGER' ? 'Manager Only' : (lead.assistanceTarget || 'Admin & Manager')}</strong>
                      {lead.assistanceRequestedAt && ` • ${formatDate(lead.assistanceRequestedAt)}`}
                    </p>
                  </div>
                </div>

                {!isSalesRep && (
                  <button
                    type="button"
                    disabled={resolvingAssistance}
                    onClick={handleResolveAssistance}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs cursor-pointer flex items-center space-x-1.5"
                  >
                    {resolvingAssistance ? (
                      <>
                        <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Resolving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Mark Resolved</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {lead.assistanceNotes && (
                <div className="bg-white/90 p-2.5 rounded-lg border border-rose-200">
                  <span className="text-[10px] font-extrabold text-rose-600 uppercase block mb-0.5">Request Notes:</span>
                  <p className="text-xs text-slate-800 font-medium whitespace-pre-wrap">{lead.assistanceNotes}</p>
                </div>
              )}
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-200 bg-slate-100 px-3 sm:px-6 pt-3 space-x-1 sm:space-x-2 shrink-0 overflow-x-auto">
            <button
              onClick={() => setActiveTab('CONTACT')}
              className={`flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-t border-x cursor-pointer shrink-0 ${activeTab === 'CONTACT'
                ? 'bg-white border-slate-200 text-blue-700 shadow-xs border-b-white -mb-[1px]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
            >
              <User className="w-4 h-4 text-blue-600" />
              <span>Contact Details</span>
            </button>

            {/* First Response Tab Button */}
            {onOpenQualifyModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQualifyModal({ ...lead, _initialAction: 'FIRST_RESPONSE' });
                }}
                className="flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-t border-x cursor-pointer shrink-0 border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 shadow-2xs hover:scale-105"
                title="Open First Response & Lead Qualification Form"
              >
                <PhoneCall className="w-4 h-4 text-emerald-600" />
                <span>First Response</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('HISTORY')}
              className={`flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-t border-x cursor-pointer shrink-0 ${activeTab === 'HISTORY' || activeTab === 'FOLLOW_UP'
                ? 'bg-white border-slate-200 text-amber-700 shadow-xs border-b-white -mb-[1px]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
            >
              <History className="w-4 h-4 text-amber-600" />
              <span>History</span>
              {historyList.length > 0 && (
                <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-extrabold rounded-full">
                  {historyList.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('CALL_FEEDBACK')}
              className={`flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-t border-x cursor-pointer shrink-0 ${activeTab === 'CALL_FEEDBACK'
                ? 'bg-white border-slate-200 text-emerald-700 shadow-xs border-b-white -mb-[1px]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
            >
              <Target className="w-4 h-4 text-emerald-600" />
              <span>Lead Summary</span>
            </button>
          </div>

          {/* Modal Tab Content */}
          <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-6">

            {/* TAB 1: HISTORY SECTION (Follow-Up, Site Visit, Active Negotiation, Closed Deal) */}
            {(activeTab === 'HISTORY' || activeTab === 'FOLLOW_UP') && (
              <div className="bg-slate-50/80 rounded-xl p-4 sm:p-5 border border-slate-200 space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                    <History className="w-4 h-4 text-amber-600" />
                    <span>Lead Activity & Action History</span>
                  </h3>
                  {historyList.length > 0 && (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-900 text-[11px] font-extrabold rounded-full">
                      {historyList.length} {historyList.length === 1 ? 'Action Logged' : 'Actions Logged'}
                    </span>
                  )}
                </div>

                {historyList.length === 0 ? (
                  <div className="py-8 text-center bg-white rounded-lg border border-slate-200">
                    <History className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-slate-600 text-xs font-semibold">
                      No actions or follow-ups recorded yet for this client.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {historyList.map((item, index) => {
                      const isLatest = index === 0;

                      // Helper function to render Call Status & Call Duration strip for every action
                      const renderCallDetailsStrip = () => (
                        <div className="flex flex-wrap items-center gap-2 mb-3 py-1.5 px-3 bg-slate-50 border border-slate-200/80 rounded-lg text-xs">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider">Call Status:</span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border flex items-center space-x-1 ${item.callStatus === 'Interested' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                                item.callStatus === 'Not Interested' ? 'bg-rose-100 text-rose-800 border-rose-300' :
                                  item.callStatus === 'Connected' ? 'bg-teal-100 text-teal-800 border-teal-300' :
                                    item.callStatus === 'Wrong Number' ? 'bg-rose-100 text-rose-800 border-rose-300' :
                                      item.callStatus === 'Hang Up' ? 'bg-orange-100 text-orange-800 border-orange-300' :
                                        item.callStatus === 'Powered Off' ? 'bg-purple-100 text-purple-800 border-purple-300' :
                                          item.callStatus === 'Not Connected' || item.callStatus === 'Busy' || item.callStatus === 'No Answer' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                                            'bg-slate-100 text-slate-700 border-slate-300'
                              }`}>
                              <PhoneCall className="w-3 h-3 text-slate-600 inline mr-0.5" />
                              <span>{item.callStatus || 'Not Recorded'}</span>
                            </span>
                          </div>

                          <span className="text-slate-300">•</span>

                          <div className="flex items-center space-x-1.5">
                            <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider">Call Duration:</span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 flex items-center space-x-1">
                              <Clock className="w-3 h-3 text-blue-600 inline mr-0.5" />
                              <span>{item.callDuration || 'N/A'}</span>
                            </span>
                          </div>
                        </div>
                      );

                      // 0. FIRST RESPONSE CARD (Always Shows First in History)
                      if (item.type === 'FIRST_RESPONSE') {
                        return (
                          <div
                            key={item.id || index}
                            className="bg-white rounded-xl p-4 border border-emerald-300 shadow-sm ring-2 ring-emerald-400/20 transition-all"
                          >
                            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 flex-wrap gap-2">
                              <div className="flex items-center space-x-2">
                                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center space-x-1">
                                  <PhoneCall className="w-3 h-3 text-emerald-700" />
                                  <span>{item.title || 'First Response'}</span>
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white tracking-wide uppercase">
                                  First Response
                                </span>
                                {item.isEdited && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 flex items-center space-x-1 shadow-2xs">
                                    <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                    <span>Edited</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {onOpenQualifyModal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenQualifyModal({ ...lead, _initialAction: 'FIRST_RESPONSE', _editingItem: item }, 'FIRST_RESPONSE');
                                    }}
                                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-lg transition-all flex items-center space-x-1 cursor-pointer shadow-2xs hover:scale-105"
                                    title="Edit First Response & Qualification details"
                                  >
                                    <Edit3 className="w-3 h-3 text-emerald-700" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {item.createdAt && (
                                  <span className="text-[10px] font-medium text-slate-400">
                                    Logged {formatDate(item.createdAt)}{item.isEdited && item.updatedAt ? ` • Edited ${formatDate(item.updatedAt)}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            {renderCallDetailsStrip()}

                            {/* Qualification Fields Display Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs mb-3">
                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Budget</span>
                                <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-md inline-block">
                                  {lead.budget ? formatCurrency(lead.budget) : (item.dealValue ? formatCurrency(item.dealValue) : 'Unspecified')}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Desired Property Size</span>
                                <span className="font-bold text-slate-800 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-md inline-block">
                                  {lead.desiredPropertySize || 'Unspecified'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Purchase Purpose</span>
                                <span className="font-bold text-slate-800 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-md inline-block">
                                  {lead.purpose || 'Unspecified'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Holding Period</span>
                                <span className="font-bold text-slate-800 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-md inline-block">
                                  {lead.holdingPeriod || 'Unspecified'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Decision Maker</span>
                                <span className="font-bold text-slate-800 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-md inline-block">
                                  {lead.decisionMaker || 'Unspecified'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Qualification Status</span>
                                <span className="font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-300 px-2.5 py-1.5 rounded-md inline-flex items-center space-x-1">
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>{lead.status === 'QUALIFIED' ? 'Qualified Lead' : 'Recorded'}</span>
                                </span>
                              </div>
                            </div>

                            {/* First Response Comment Display */}
                            {Boolean(lead.firstResponseComment || (item.notes && item.notes.includes('Comment:')) || (item.notes && !item.notes.includes('Budget:') && !item.notes.includes('Size:') && item.notes !== 'First response submitted')) && (
                              <div className="mt-2.5 pt-2.5 border-t border-slate-100">
                                <span className="text-slate-500 font-bold block mb-1 text-xs flex items-center space-x-1">
                                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Rep Comment / Response Notes:</span>
                                </span>
                                <p className="text-slate-800 bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-200/80 text-xs italic leading-relaxed whitespace-pre-wrap">
                                  "{lead.firstResponseComment || (item.notes?.match(/Comment:\s*(.+)$/s)?.[1] || item.notes)}"
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      }

                      // 1. FOLLOW UP CARD
                      if (item.type === 'FOLLOW_UP') {
                        return (
                          <div
                            key={item.id || index}
                            className={`bg-white rounded-xl p-4 border transition-all ${isLatest
                              ? 'border-amber-400 shadow-xs ring-2 ring-amber-400/20'
                              : 'border-slate-200'
                              }`}
                          >
                            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 flex-wrap gap-2">
                              <div className="flex items-center space-x-2">
                                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex items-center space-x-1">
                                  <CalendarClock className="w-3 h-3 text-amber-700" />
                                  <span>{item.title}</span>
                                </span>
                                {isLatest && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-600 text-white tracking-wide uppercase">
                                    Latest Action
                                  </span>
                                )}
                                {item.isEdited && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 flex items-center space-x-1 shadow-2xs">
                                    <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                    <span>Edited</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {onOpenQualifyModal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenQualifyModal({
                                        ...lead,
                                        _initialAction: 'FOLLOW_UP',
                                        _editingItem: item,
                                        followUpDate: item.date || item.scheduledDate || item.createdAt,
                                        followUpNotes: item.notes || '',
                                        callStatus: item.callStatus || lead.callStatus || 'NA',
                                        callDuration: item.callDuration || lead.callDuration || 'NA'
                                      }, 'FOLLOW_UP');
                                    }}
                                    className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold rounded-lg transition-all flex items-center space-x-1 cursor-pointer shadow-2xs hover:scale-105"
                                    title="Edit Follow Up details"
                                  >
                                    <Edit3 className="w-3 h-3 text-amber-700" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {item.createdAt && (
                                  <span className="text-[10px] font-medium text-slate-400">
                                    Logged {formatDate(item.createdAt)}{item.isEdited && item.updatedAt ? ` • Edited ${formatDate(item.updatedAt)}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            {renderCallDetailsStrip()}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Scheduled Date & Time</span>
                                <span className="font-bold text-slate-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-md inline-block">
                                  📅 {item.date ? new Date(item.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'N/A'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Reminder Notes</span>
                                <p className="text-slate-800 bg-slate-50 p-2.5 rounded-md border border-slate-200 text-xs italic">
                                  {item.notes || 'No notes added.'}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // 2. SITE VISIT CARD
                      if (item.type === 'SITE_VISIT') {
                        const isUpdatingThis = updatingVisitId === item.id;
                        return (
                          <div
                            key={item.id || index}
                            className={`bg-white rounded-xl p-4 border transition-all ${isLatest
                              ? 'border-sky-400 shadow-xs ring-2 ring-sky-400/20'
                              : 'border-slate-200'
                              }`}
                          >
                            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 flex-wrap gap-2">
                              <div className="flex items-center space-x-2">
                                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold bg-sky-100 text-sky-900 border border-sky-300 flex items-center space-x-1">
                                  <Building2 className="w-3 h-3 text-sky-700" />
                                  <span>{item.title}</span>
                                </span>
                                {isLatest && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-600 text-white tracking-wide uppercase">
                                    Current Stage
                                  </span>
                                )}
                                {item.isEdited && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 flex items-center space-x-1 shadow-2xs">
                                    <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                    <span>Edited</span>
                                  </span>
                                )}
                              </div>

                              {/* Site Visit Status Selector for Sales Rep / Read-only for Admin */}
                              <div className="flex items-center space-x-2">
                                {onOpenQualifyModal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenQualifyModal({
                                        ...lead,
                                        _initialAction: 'SITE_VISIT',
                                        _editingItem: item,
                                        siteVisitProperty: item.property || lead.property || '',
                                        siteVisitDate: item.scheduledDate ? (typeof item.scheduledDate === 'string' && item.scheduledDate.includes('T') ? item.scheduledDate.split('T')[0] : String(item.scheduledDate).slice(0, 10)) : '',
                                        siteVisitTime: item.scheduledTime || '',
                                        siteVisitNotes: item.notes || '',
                                        siteVisitStatus: siteVisitStatuses[item.id] || (item.visitId && siteVisitStatuses[item.visitId]) || item.status || 'DUE',
                                        callStatus: item.callStatus || lead.callStatus || 'NA',
                                        callDuration: item.callDuration || lead.callDuration || 'NA'
                                      }, 'SITE_VISIT');
                                    }}
                                    className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 text-xs font-bold rounded-lg transition-all flex items-center space-x-1 cursor-pointer shadow-2xs hover:scale-105"
                                    title="Edit Site Visit details"
                                  >
                                    <Edit3 className="w-3 h-3 text-sky-700" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
                                {(() => {
                                  const currentStatus = siteVisitStatuses[item.id] || (item.visitId && siteVisitStatuses[item.visitId]) || item.status || 'DUE';
                                  return isSalesRep ? (
                                    <select
                                      value={currentStatus}
                                      disabled={isUpdatingThis}
                                      onChange={(e) => handleUpdateSiteVisitStatus(item, e.target.value)}
                                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border shadow-2xs cursor-pointer transition-all ${currentStatus === 'COMPLETED'
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                          : currentStatus === 'PENDING'
                                            ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                            : currentStatus === 'NOT_DONE'
                                              ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                              : 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100'
                                        }`}
                                      title="Change site visit status"
                                    >
                                      <option value="DUE">Due</option>
                                      <option value="PENDING">Pending</option>
                                      <option value="COMPLETED">Complete</option>
                                      <option value="NOT_DONE">Not Done</option>
                                    </select>
                                  ) : (
                                    <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border uppercase tracking-wider select-none ${currentStatus === 'COMPLETED'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                        : currentStatus === 'PENDING'
                                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                                          : currentStatus === 'NOT_DONE'
                                            ? 'bg-rose-50 text-rose-800 border-rose-300'
                                            : 'bg-sky-50 text-sky-800 border-sky-300'
                                      }`}>
                                      {currentStatus === 'COMPLETED' ? 'Complete' : currentStatus === 'PENDING' ? 'Pending' : currentStatus === 'NOT_DONE' ? 'Not Done' : 'Due'}
                                    </span>
                                  );
                                })()}
                                {item.createdAt && (
                                  <span className="text-[10px] font-medium text-slate-400 hidden sm:inline">
                                    Logged {formatDate(item.createdAt)}{item.isEdited && item.updatedAt ? ` • Edited ${formatDate(item.updatedAt)}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            {renderCallDetailsStrip()}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Target Property</span>
                                <span className="font-bold text-slate-800 bg-sky-50 border border-sky-200 px-2.5 py-1.5 rounded-md inline-block">
                                  🏢 {item.property}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Scheduled Visit Date</span>
                                <span className="font-bold text-slate-800 bg-sky-50 border border-sky-200 px-2.5 py-1.5 rounded-md inline-block">
                                  📅 {item.scheduledDate ? formatDate(item.scheduledDate) : 'N/A'} {item.scheduledTime ? `at ${item.scheduledTime}` : ''}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Site Visit Notes</span>
                                <p className="text-slate-800 bg-slate-50 p-2.5 rounded-md border border-slate-200 text-xs italic">
                                  {item.notes || 'No notes added.'}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // 3. ACTIVE NEGOTIATION CARD
                      if (item.type === 'ACTIVE_NEGOTIATION') {
                        return (
                          <div
                            key={item.id || index}
                            className={`bg-white rounded-xl p-4 border transition-all ${isLatest
                              ? 'border-indigo-400 shadow-xs ring-2 ring-indigo-400/20'
                              : 'border-slate-200'
                              }`}
                          >
                            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 flex-wrap gap-2">
                              <div className="flex items-center space-x-2">
                                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold bg-indigo-100 text-indigo-900 border border-indigo-300 flex items-center space-x-1">
                                  <Handshake className="w-3 h-3 text-indigo-700" />
                                  <span>{item.title}</span>
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                  Active Negotiation
                                </span>
                                {item.isEdited && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 flex items-center space-x-1 shadow-2xs">
                                    <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                    <span>Edited</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {onOpenQualifyModal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenQualifyModal({
                                        ...lead,
                                        _initialAction: 'ACTIVE_NEGOTIATION',
                                        _editingItem: item,
                                        negotiationNotes: item.notes || '',
                                        callStatus: item.callStatus || lead.callStatus || 'NA',
                                        callDuration: item.callDuration || lead.callDuration || 'NA'
                                      }, 'ACTIVE_NEGOTIATION');
                                    }}
                                    className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-300 text-xs font-bold rounded-lg transition-all flex items-center space-x-1 cursor-pointer shadow-2xs hover:scale-105"
                                    title="Edit Active Negotiation details"
                                  >
                                    <Edit3 className="w-3 h-3 text-indigo-700" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {item.createdAt && (
                                  <span className="text-[10px] font-medium text-slate-400">
                                    Logged {formatDate(item.createdAt)}{item.isEdited && item.updatedAt ? ` • Edited ${formatDate(item.updatedAt)}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            {renderCallDetailsStrip()}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Action Date & Time</span>
                                <span className="font-bold text-slate-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 rounded-md inline-block">
                                  📅 {item.date ? new Date(item.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'N/A'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Negotiation Details</span>
                                <p className="text-slate-800 bg-slate-50 p-2.5 rounded-md border border-slate-200 text-xs italic">
                                  {item.notes}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // 4. CLOSED DEAL CARD
                      if (item.type === 'CLOSED_DEAL') {
                        return (
                          <div
                            key={item.id || index}
                            className={`bg-white rounded-xl p-4 border transition-all ${isLatest
                              ? 'border-emerald-400 shadow-xs ring-2 ring-emerald-400/20'
                              : 'border-slate-200'
                              }`}
                          >
                            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 flex-wrap gap-2">
                              <div className="flex items-center space-x-2">
                                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center space-x-1">
                                  <Trophy className="w-3 h-3 text-emerald-700" />
                                  <span>{item.title}</span>
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white uppercase">
                                  Closed Deal
                                </span>
                                {item.isEdited && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 flex items-center space-x-1 shadow-2xs">
                                    <Edit3 className="w-2.5 h-2.5 text-amber-700" />
                                    <span>Edited</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {onOpenQualifyModal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenQualifyModal({
                                        ...lead,
                                        _initialAction: 'CLOSED_DEAL',
                                        _editingItem: item,
                                        dealValue: item.dealValue ? String(item.dealValue) : (lead.dealValue ? String(lead.dealValue) : (lead.budget ? String(lead.budget) : '')),
                                        closingDate: item.date ? (typeof item.date === 'string' && item.date.includes('T') ? item.date.split('T')[0] : String(item.date).slice(0, 10)) : '',
                                        closedDealNotes: item.notes || '',
                                        callStatus: item.callStatus || lead.callStatus || 'NA',
                                        callDuration: item.callDuration || lead.callDuration || 'NA'
                                      }, 'CLOSED_DEAL');
                                    }}
                                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-lg transition-all flex items-center space-x-1 cursor-pointer shadow-2xs hover:scale-105"
                                    title="Edit Closed Deal details"
                                  >
                                    <Edit3 className="w-3 h-3 text-emerald-700" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {item.createdAt && (
                                  <span className="text-[10px] font-medium text-slate-400">
                                    Logged {formatDate(item.createdAt)}{item.isEdited && item.updatedAt ? ` • Edited ${formatDate(item.updatedAt)}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            {renderCallDetailsStrip()}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Final Deal Value</span>
                                <span className="font-bold text-emerald-700 text-sm bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-md inline-block">
                                  💰 {item.dealValue ? formatCurrency(item.dealValue) : 'Unspecified'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Closing Date</span>
                                <span className="font-bold text-slate-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-md inline-block">
                                  📅 {item.date ? formatDate(item.date) : 'N/A'}
                                </span>
                              </div>

                              <div>
                                <span className="text-slate-400 font-bold block mb-1">Transaction Details</span>
                                <p className="text-slate-800 bg-slate-50 p-2.5 rounded-md border border-slate-200 text-xs italic">
                                  {item.notes}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return null;
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: CONTACT DETAILS SECTION */}
            {activeTab === 'CONTACT' && (
              <div className="space-y-6 animate-fadeIn">
                {/* Contact Information */}
                <div className="bg-slate-50 rounded-xl p-4 sm:p-5 border border-slate-200">
                  <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-4 flex items-center space-x-2 border-b border-slate-200 pb-2.5">
                    <User className="w-4 h-4 text-blue-600" />
                    <span>Contact Information</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Phone Number</span>
                      {lead.phone ? (
                        <a href={`tel:${lead.phone}`} className="font-bold text-blue-600 hover:underline flex items-center space-x-1 text-sm">
                          <Phone className="w-3.5 h-3.5" />
                          <span>{lead.phone}</span>
                        </a>
                      ) : (
                        <span className="text-slate-500 italic">Not provided</span>
                      )}
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Email Address</span>
                      {lead.email ? (
                        <a href={`mailto:${lead.email}`} className="font-bold text-blue-600 hover:underline flex items-center space-x-1 truncate" title={lead.email}>
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{lead.email}</span>
                        </a>
                      ) : (
                        <span className="text-slate-500 italic">Not provided</span>
                      )}
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Target Property / Project</span>
                      <span className="font-bold text-slate-800 flex items-center space-x-1">
                        <Building2 className="w-3.5 h-3.5 text-blue-500" />
                        <span>{lead.property || 'General Inquiry'}</span>
                      </span>
                    </div>

                    {!isSalesRep && (
                      <div>
                        <span className="text-slate-400 font-bold block mb-1">Lead Acquisition Source</span>
                        <span className="inline-block px-2.5 py-1 rounded text-[11px] font-semibold bg-white border border-slate-300 text-slate-700">
                          {lead.source || 'Excel Import'}
                        </span>
                      </div>
                    )}

                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Created Date</span>
                      <span className="font-medium text-slate-700 flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDate(lead.leadDate || lead.createdAt)}</span>
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Assigned Representative</span>
                      <span className="font-bold text-emerald-700 flex items-center space-x-1">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{lead.assignedSalesRepresentative?.name || 'Unassigned'}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: LEAD SUMMARY & QUALIFICATION SECTION */}
            {activeTab === 'CALL_FEEDBACK' && (
              <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider flex items-center space-x-2">
                    <Target className="w-4 h-4 text-emerald-600" />
                    <span>Lead Summary & Qualification Details</span>
                  </h3>
                  <span className={`px-2.5 py-1 text-[10px] font-extrabold rounded-md uppercase ${qualScore >= 3 ? 'bg-emerald-100 text-emerald-800' : qualScore >= 1 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                    {qualScore}/4 Questions Completed
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs pt-1">
                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Call Outcome</span>
                    <span className="font-bold text-slate-800 flex items-center space-x-1">
                      <PhoneCall className="w-3.5 h-3.5 text-blue-500" />
                      <span>{lead.callStatus || 'Not Recorded'}</span>
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Call Duration</span>
                    <span className="font-medium text-slate-700 flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{lead.callDuration || 'N/A'}</span>
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Budget</span>
                    <span className="font-bold text-emerald-700 text-sm">
                      {lead.budget ? formatCurrency(lead.budget) : 'Unspecified'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Property Size</span>
                    <span className="font-bold text-slate-800">
                      {lead.desiredPropertySize || 'N/A'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Purchase Purpose</span>
                    <span className="font-bold text-slate-800">
                      {lead.purpose || 'N/A'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Holding Period</span>
                    <span className="font-bold text-slate-800">
                      {lead.holdingPeriod || 'N/A'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold block mb-1">Decision Maker</span>
                    <span className="font-bold text-slate-800">
                      {lead.decisionMaker || 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Footer with Action Buttons */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center space-x-2">
              {/* Action Dropdown Menu Button */}
              {onOpenQualifyModal && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowActionMenu(!showActionMenu)}
                    title="Add Action (Follow up, Site visit, etc.)"
                    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs cursor-pointer hover:scale-105"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Action</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-blue-200 transition-transform duration-200 ${showActionMenu ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Dropdown Popover */}
                  {showActionMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowActionMenu(false)}
                      />
                      <div className="absolute bottom-full left-0 mb-2 w-64 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 p-1.5 space-y-1 animate-fadeIn">
                        <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            Add Next Action
                          </span>
                        </div>

                        {/* 1. Follow Up */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowActionMenu(false);
                            onClose();
                            onOpenQualifyModal({ ...lead, _initialAction: 'FOLLOW_UP' }, 'FOLLOW_UP');
                          }}
                          className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-left transition-all hover:bg-amber-50 text-slate-700 hover:text-amber-900 cursor-pointer"
                        >
                          <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <CalendarClock className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800">Follow Up</p>
                            <p className="text-[10px] text-slate-500">Schedule follow-up reminder</p>
                          </div>
                        </button>

                        {/* 2. Site Visit */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowActionMenu(false);
                            onClose();
                            onOpenQualifyModal({ ...lead, _initialAction: 'SITE_VISIT' }, 'SITE_VISIT');
                          }}
                          className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-left transition-all hover:bg-sky-50 text-slate-700 hover:text-sky-900 cursor-pointer"
                        >
                          <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                            <Building2 className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800">Site Visit</p>
                            <p className="text-[10px] text-slate-500">Set property visit date & time</p>
                          </div>
                        </button>

                        {/* 3. Active Negotiation */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowActionMenu(false);
                            onClose();
                            onOpenQualifyModal({ ...lead, _initialAction: 'ACTIVE_NEGOTIATION' }, 'ACTIVE_NEGOTIATION');
                          }}
                          className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-left transition-all hover:bg-indigo-50 text-slate-700 hover:text-indigo-900 cursor-pointer"
                        >
                          <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                            <Handshake className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800">Active Negotiation</p>
                            <p className="text-[10px] text-slate-500">Move lead to negotiation stage</p>
                          </div>
                        </button>

                        {/* 4. Closed Deal */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowActionMenu(false);
                            onClose();
                            onOpenQualifyModal({ ...lead, _initialAction: 'CLOSED_DEAL' }, 'CLOSED_DEAL');
                          }}
                          className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-left transition-all hover:bg-emerald-50 text-slate-700 hover:text-emerald-900 cursor-pointer"
                        >
                          <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <Trophy className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800">Closed Deal</p>
                            <p className="text-[10px] text-slate-500">Finalize sale & mark deal closed</p>
                          </div>
                        </button>

                        {/* 5. Request Assistance */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowActionMenu(false);
                            onClose();
                            onOpenQualifyModal({ ...lead, _initialAction: 'REQUEST_ASSISTANCE' }, 'REQUEST_ASSISTANCE');
                          }}
                          className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-left transition-all hover:bg-rose-50 text-slate-700 hover:text-rose-900 cursor-pointer border-t border-slate-100"
                        >
                          <div className="w-6 h-6 rounded-md bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                            <LifeBuoy className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-rose-900">Request Assistance</p>
                            <p className="text-[10px] text-slate-500">Request help from Admin / Manager</p>
                          </div>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setDisqualifyError('');
                  setShowDisqualifyConfirm(true);
                }}
                title="Mark Lead as Lost"
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold rounded-lg transition-all shadow-xs cursor-pointer hover:scale-105"
              >
                <XCircle className="w-4 h-4 text-rose-600" />
                <span>Lead Lost</span>
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  if (activeTab !== 'CONTACT') {
                    setActiveTab('CONTACT');
                  } else {
                    onClose();
                  }
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5 border border-slate-200"
                title="Move one step back"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-crm-sidebar hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Disqualify Lead Confirmation Modal */}
      {showDisqualifyConfirm && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">Mark Lead as Lost?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to mark lead <span className="font-bold text-slate-900">"{lead.name}"</span> as lost?
                  This lead will be moved to the <span className="font-bold text-rose-600">Lead Lost</span> section.
                </p>
              </div>
            </div>

            {disqualifyError && (
              <div className="mt-3 p-2 bg-red-50 text-red-600 text-xs rounded border border-red-200 font-medium">
                {disqualifyError}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end space-x-3">
              <button
                type="button"
                disabled={disqualifying}
                onClick={() => setShowDisqualifyConfirm(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={disqualifying}
                onClick={handleDirectDisqualify}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                {disqualifying ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Marking as Lost...</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Lead Lost</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};


