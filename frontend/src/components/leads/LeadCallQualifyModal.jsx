import React, { useState, useEffect } from 'react';
import {
  X,
  PhoneCall,
  Clock,
  DollarSign,
  Maximize2,
  CalendarClock,
  Target,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  PhoneOff,
  PhoneMissed,
  AlertCircle,
  Calendar,
  FileText,
  ChevronDown,
  Building2,
  Handshake,
  Trophy,
  Layers,
  UserCheck,
  LifeBuoy,
  ArrowLeft,
  MessageSquare
} from 'lucide-react';
import { qualifyLead, requestLeadAssistance } from '../../services/leadService';
import { createSiteVisit, updateLeadStage } from '../../services/siteVisitService';

export const LeadCallQualifyModal = ({ isOpen, onClose, onBack, lead, onSuccess }) => {
  const [callStatus, setCallStatus] = useState('NA');
  const [callDuration, setCallDuration] = useState('NA');

  // 5 Qualification fields
  const [budget, setBudget] = useState('');
  const [desiredPropertySize, setDesiredPropertySize] = useState('');
  const [holdingPeriod, setHoldingPeriod] = useState('');
  const [purpose, setPurpose] = useState('');
  const [decisionMaker, setDecisionMaker] = useState('');
  const [firstResponseComment, setFirstResponseComment] = useState('');

  // Action Button Dropdown State
  const [isActionDropdownOpen, setIsActionDropdownOpen] = useState(false);
  // Multi-select: use a Set stored as array for selected actions
  const [selectedActions, setSelectedActions] = useState([]);
  const [selectedStage, setSelectedStage] = useState('');

  // Follow-up state inside single modal
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');

  // Site Visit State
  const [siteVisitProperty, setSiteVisitProperty] = useState('');
  const [siteVisitDate, setSiteVisitDate] = useState('');
  const [siteVisitTime, setSiteVisitTime] = useState('');
  const [siteVisitNotes, setSiteVisitNotes] = useState('');
  const [siteVisitStatus, setSiteVisitStatus] = useState('DUE');

  // Active Negotiation State
  const [negotiationNotes, setNegotiationNotes] = useState('');

  // Closed Deal State
  const [dealValue, setDealValue] = useState('');
  const [closingDate, setClosingDate] = useState('');
  const [closedDealNotes, setClosedDealNotes] = useState('');

  // Request Assistance State
  const [assistanceTarget, setAssistanceTarget] = useState('ALL'); // 'ALL', 'ADMIN', 'MANAGER'
  const [assistanceNotes, setAssistanceNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Helper to check if an action is selected
  const isActionSelected = (action) => selectedActions.includes(action);

  // Toggle an action on/off
  const toggleAction = (actionKey) => {
    setSelectedActions(prev => {
      if (prev.includes(actionKey)) {
        return prev.filter(a => a !== actionKey);
      } else {
        return [...prev, actionKey];
      }
    });

    // Initialize defaults when adding an action
    if (!selectedActions.includes(actionKey)) {
      if (actionKey === 'FOLLOW_UP') {
        if (!followUpDate) {
          const auto48 = new Date(Date.now() + 48 * 60 * 60 * 1000);
          const isoStr = new Date(auto48.getTime() - auto48.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
          setFollowUpDate(isoStr);
        }
      } else if (actionKey === 'SITE_VISIT') {
        setSelectedStage('SITE_VISIT');
        if (!siteVisitDate) {
          const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
          setSiteVisitDate(tomorrow.toISOString().split('T')[0]);
          setSiteVisitTime('14:00');
        }
      } else if (actionKey === 'ACTIVE_NEGOTIATION') {
        setSelectedStage('ACTIVE_NEGOTIATION');
      } else if (actionKey === 'CLOSED_DEAL') {
        setSelectedStage('CLOSED_DEAL');
        if (!closingDate) {
          setClosingDate(new Date().toISOString().split('T')[0]);
        }
      }
    }
  };

  // Remove a specific action (cross button handler)
  const removeAction = (actionKey) => {
    setSelectedActions(prev => prev.filter(a => a !== actionKey));
    // If we're removing the action that set the stage, reset the stage
    if (actionKey === 'SITE_VISIT' && selectedStage === 'SITE_VISIT') {
      // Check if another stage-setting action is still selected
      if (selectedActions.includes('ACTIVE_NEGOTIATION')) setSelectedStage('ACTIVE_NEGOTIATION');
      else if (selectedActions.includes('CLOSED_DEAL')) setSelectedStage('CLOSED_DEAL');
      else setSelectedStage(lead?.stage || 'NEW_LEAD');
    }
    if (actionKey === 'ACTIVE_NEGOTIATION' && selectedStage === 'ACTIVE_NEGOTIATION') {
      if (selectedActions.includes('SITE_VISIT')) setSelectedStage('SITE_VISIT');
      else if (selectedActions.includes('CLOSED_DEAL')) setSelectedStage('CLOSED_DEAL');
      else setSelectedStage(lead?.stage || 'NEW_LEAD');
    }
    if (actionKey === 'CLOSED_DEAL' && selectedStage === 'CLOSED_DEAL') {
      if (selectedActions.includes('SITE_VISIT')) setSelectedStage('SITE_VISIT');
      else if (selectedActions.includes('ACTIVE_NEGOTIATION')) setSelectedStage('ACTIVE_NEGOTIATION');
      else setSelectedStage(lead?.stage || 'NEW_LEAD');
    }
  };

  useEffect(() => {
    if (lead) {
      setCallStatus(lead.callStatus || 'NA');
      setCallDuration(lead.callDuration || 'NA');
      setBudget(lead.budget ? String(lead.budget) : '');
      setDesiredPropertySize(lead.desiredPropertySize || '');
      setHoldingPeriod(lead.holdingPeriod || '');
      setPurpose(lead.purpose || '');
      setDecisionMaker(lead.decisionMaker || '');

      let initialComment = lead.firstResponseComment || lead.firstResponseNotes || '';
      if (!initialComment && lead._editingItem?.notes) {
        const notesStr = lead._editingItem.notes;
        const match = notesStr.match(/Comment:\s*(.+)$/s);
        if (match) {
          initialComment = match[1].trim();
        } else if (!notesStr.includes('Budget:') && !notesStr.includes('Size:') && notesStr !== 'First response submitted') {
          initialComment = notesStr;
        }
      }
      setFirstResponseComment(initialComment);

      // Reset Action & Stage states
      setIsActionDropdownOpen(false);
      const actionToActivate = lead?._initialAction || 'FIRST_RESPONSE';
      setSelectedActions([actionToActivate]);
      if (actionToActivate === 'FOLLOW_UP') {
        if (lead.followUpDate) {
          try {
            const d = new Date(lead.followUpDate);
            if (!isNaN(d.getTime())) {
              const isoStr = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16);
              setFollowUpDate(isoStr);
            } else {
              setFollowUpDate(lead.followUpDate);
            }
          } catch (e) {
            setFollowUpDate(lead.followUpDate);
          }
        } else {
          const auto48 = new Date(Date.now() + 48 * 60 * 60 * 1000);
          const isoStr = new Date(auto48.getTime() - auto48.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
          setFollowUpDate(isoStr);
        }
        setFollowUpNotes(lead.followUpNotes || '');
      } else if (actionToActivate === 'SITE_VISIT') {
        setSelectedStage('SITE_VISIT');
        setSiteVisitProperty(lead.siteVisitProperty || lead.property || '');
        if (lead.siteVisitDate) {
          try {
            const dStr = typeof lead.siteVisitDate === 'string' && lead.siteVisitDate.includes('T')
              ? lead.siteVisitDate.split('T')[0]
              : String(lead.siteVisitDate).slice(0, 10);
            setSiteVisitDate(dStr);
          } catch (e) {
            setSiteVisitDate(lead.siteVisitDate);
          }
        } else {
          const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
          setSiteVisitDate(tomorrow.toISOString().split('T')[0]);
        }
        setSiteVisitTime(lead.siteVisitTime || '14:00');
        setSiteVisitNotes(lead.siteVisitNotes || '');
        setSiteVisitStatus(lead.siteVisitStatus || 'DUE');
      } else if (actionToActivate === 'ACTIVE_NEGOTIATION') {
        setSelectedStage('ACTIVE_NEGOTIATION');
        setNegotiationNotes(lead.negotiationNotes || '');
      } else if (actionToActivate === 'CLOSED_DEAL') {
        setSelectedStage('CLOSED_DEAL');
        setDealValue(lead.dealValue ? String(lead.dealValue) : (lead.budget ? String(lead.budget) : ''));
        if (lead.closingDate) {
          try {
            const dStr = typeof lead.closingDate === 'string' && lead.closingDate.includes('T')
              ? lead.closingDate.split('T')[0]
              : String(lead.closingDate).slice(0, 10);
            setClosingDate(dStr);
          } catch (e) {
            setClosingDate(lead.closingDate);
          }
        } else {
          setClosingDate(new Date().toISOString().split('T')[0]);
        }
        setClosedDealNotes(lead.closedDealNotes || '');
      } else {
        setSelectedStage(lead?.stage || 'NEW_LEAD');
      }

      // Reset Site Visit fields if not SITE_VISIT
      if (actionToActivate !== 'SITE_VISIT') {
        setSiteVisitProperty(lead.property || '');
        setSiteVisitDate('');
        setSiteVisitTime('');
        setSiteVisitNotes('');
        setSiteVisitStatus('DUE');
      }

      // Reset Active Negotiation & Closed Deal fields if not active
      if (actionToActivate !== 'ACTIVE_NEGOTIATION') {
        setNegotiationNotes('');
      }
      if (actionToActivate !== 'CLOSED_DEAL') {
        setDealValue(lead.budget ? String(lead.budget) : '');
        setClosingDate(new Date().toISOString().split('T')[0]);
        setClosedDealNotes('');
      }

      // Reset Assistance fields
      setAssistanceTarget(lead.assistanceTarget || 'ALL');
      setAssistanceNotes(lead.assistanceNotes || '');

      if (actionToActivate !== 'FOLLOW_UP') {
        setFollowUpDate('');
        setFollowUpNotes('');
      }
      setError('');
    }
  }, [lead]);

  if (!isOpen || !lead) return null;

  // Preset Shortcut Handler
  const setPresetHours = (hours) => {
    const targetDate = new Date(Date.now() + hours * 60 * 60 * 1000);
    const isoStr = new Date(targetDate.getTime() - targetDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setFollowUpDate(isoStr);
  };

  // Calculate completed qualification fields
  const getQualificationCount = () => {
    let count = 0;
    if (budget && String(budget).trim() !== '') count++;
    if (desiredPropertySize && desiredPropertySize.trim() !== '') count++;
    if (holdingPeriod && holdingPeriod.trim() !== '') count++;
    if (purpose && purpose.trim() !== '') count++;
    if (decisionMaker && decisionMaker.trim() !== '') count++;
    return count;
  };

  const qualCount = getQualificationCount();

  // Build the footer label based on selected actions
  const getActionLabel = () => {
    if (selectedActions.length === 0) return '+ Select Action';
    if (selectedActions.length === 1) {
      const actionLabels = {
        'FIRST_RESPONSE': 'First Response',
        'FOLLOW_UP': 'Follow Up',
        'SITE_VISIT': 'Site Visits',
        'ACTIVE_NEGOTIATION': 'Active Negotiations',
        'CLOSED_DEAL': 'Closed Deal',
        'REQUEST_ASSISTANCE': 'Request Assistance',
      };
      return actionLabels[selectedActions[0]] || 'Next Action';
    }
    return `${selectedActions.length} Actions Selected`;
  };

  // Determine the primary action for the API call (last stage-related action wins)
  const getPrimaryAction = () => {
    // Priority: CLOSED_DEAL > ACTIVE_NEGOTIATION > SITE_VISIT > others
    if (selectedActions.includes('CLOSED_DEAL')) return 'CLOSED_DEAL';
    if (selectedActions.includes('ACTIVE_NEGOTIATION')) return 'ACTIVE_NEGOTIATION';
    if (selectedActions.includes('SITE_VISIT')) return 'SITE_VISIT';
    if (selectedActions.includes('REQUEST_ASSISTANCE')) return 'REQUEST_ASSISTANCE';
    if (selectedActions.includes('FOLLOW_UP')) return 'FOLLOW_UP';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedActions.length === 0) {
      setError('Please select at least one action before submitting.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');

      const primaryAction = getPrimaryAction();
      const hasFirstResponse = isActionSelected('FIRST_RESPONSE');
      const editingActivityId = lead?._editingItem?.id || null;
      const editingVisitId = lead?._editingItem?.visitId || lead?._editingItem?.id || null;

      if (hasFirstResponse) {
        // 1. Save Call Qualification & Lead Summary
        const payload = {
          isFirstResponse: true,
          callStatus,
          callDuration,
          budget: budget ? String(budget).trim() : null,
          desiredPropertySize,
          holdingPeriod,
          purpose,
          decisionMaker,
          firstResponseComment: firstResponseComment ? firstResponseComment.trim() : null,
          comment: firstResponseComment ? firstResponseComment.trim() : null,
          action: primaryAction,
          editingActivityId
        };

        if (isActionSelected('FOLLOW_UP') && followUpDate) {
          payload.followUpDate = new Date(followUpDate).toISOString();
          payload.followUpNotes = followUpNotes;
          payload.followUpId = lead?._editingItem?.id || null;
        }

        if (isActionSelected('REQUEST_ASSISTANCE')) {
          payload.action = primaryAction === 'REQUEST_ASSISTANCE' ? 'REQUEST_ASSISTANCE' : payload.action;
          payload.assistanceTarget = assistanceTarget;
          payload.assistanceNotes = assistanceNotes;
          await requestLeadAssistance(lead.id, { target: assistanceTarget, notes: assistanceNotes });
        }

        await qualifyLead(lead.id, payload);
      } else {
        // FIRST_RESPONSE was NOT selected
        if (isActionSelected('FOLLOW_UP') && followUpDate) {
          await qualifyLead(lead.id, {
            isFirstResponse: false,
            followUpDate: new Date(followUpDate).toISOString(),
            followUpNotes: followUpNotes,
            callStatus: callStatus,
            callDuration: callDuration,
            editingActivityId,
            followUpId: lead?._editingItem?.id || null
          });
        }

        if (isActionSelected('REQUEST_ASSISTANCE')) {
          await requestLeadAssistance(lead.id, { target: assistanceTarget, notes: assistanceNotes });
        }
      }

      // 2. Process Action / Stage update if configured
      if (isActionSelected('SITE_VISIT')) {
        if (siteVisitDate) {
          await createSiteVisit({
            leadId: lead.id,
            property: siteVisitProperty || lead.property || 'General Inquiry',
            scheduledDate: siteVisitDate,
            scheduledTime: siteVisitTime,
            status: siteVisitStatus || 'DUE',
            notes: siteVisitNotes,
            callStatus: callStatus,
            callDuration: callDuration,
            editingActivityId,
            visitId: editingVisitId
          });
        } else {
          await updateLeadStage(lead.id, {
            stage: 'SITE_VISIT',
            callStatus: callStatus,
            callDuration: callDuration,
            editingActivityId
          });
        }
      }

      if (isActionSelected('ACTIVE_NEGOTIATION')) {
        await updateLeadStage(lead.id, {
          stage: 'ACTIVE_NEGOTIATION',
          notes: negotiationNotes || null,
          callStatus: callStatus,
          callDuration: callDuration,
          editingActivityId
        });
        if (isActionSelected('CLOSED_DEAL')) {
          // Brief delay so Active Negotiation and Closed Deal have clean sequential timestamps in history
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }

      if (isActionSelected('CLOSED_DEAL')) {
        const stagePayload = {
          stage: 'CLOSED_DEAL',
          notes: closedDealNotes || null,
          callStatus: callStatus,
          callDuration: callDuration,
          editingActivityId
        };
        if (dealValue) stagePayload.dealValue = dealValue;
        stagePayload.closingDate = closingDate || new Date().toISOString().split('T')[0];
        await updateLeadStage(lead.id, stagePayload);
      }

      // If only non-stage actions selected but stage changed
      if (!isActionSelected('SITE_VISIT') && !isActionSelected('ACTIVE_NEGOTIATION') && !isActionSelected('CLOSED_DEAL')) {
        if (selectedStage && selectedStage !== (lead.stage || 'NEW_LEAD')) {
          await updateLeadStage(lead.id, {
            stage: selectedStage,
            callStatus: callStatus,
            callDuration: callDuration
          });
        } else if (!isActionSelected('FIRST_RESPONSE') && !isActionSelected('FOLLOW_UP')) {
          await qualifyLead(lead.id, {
            isFirstResponse: false,
            callStatus: callStatus,
            callDuration: callDuration
          });
        }
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to save call qualification & action:', err);
      setError(err.response?.data?.message || err.message || 'Failed to submit response.');
    } finally {
      setSubmitting(false);
    }
  };

  // Define the order of action sections for display
  const ACTION_ORDER = [
    'FOLLOW_UP',
    'SITE_VISIT',
    'ACTIVE_NEGOTIATION',
    'CLOSED_DEAL',
    'REQUEST_ASSISTANCE'
  ];

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] sm:max-h-[88vh] my-auto relative overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-crm-sidebar to-slate-900 text-white p-4 sm:p-6 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-2 text-emerald-400 font-semibold text-xs uppercase tracking-wider mb-1">
            <PhoneCall className="w-4 h-4 animate-pulse" />
            <span>{isActionSelected('FIRST_RESPONSE') ? 'First Response & Lead Qualification' : 'Action & Follow-Up Management'}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">{lead.name}</h2>
          <p className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-0.5">
            <span>Phone: <strong className="text-white">{lead.phone || 'N/A'}</strong></span>
            <span className="hidden sm:inline">•</span>
            <span>Property: <strong className="text-white">{lead.property || 'General Inquiry'}</strong></span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">

          {/* Scrollable Modal Body */}
          <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-6 overflow-y-auto flex-1 min-h-0">

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Empty State when no action is selected */}
            {selectedActions.length === 0 && (
              <div className="text-center py-12 px-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 my-2">
                <Layers className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">No Action Selected</p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">
                  Click the action menu button below to select First Response, Follow Up, Site Visit, or another action.
                </p>
              </div>
            )}

            {/* Call Details & Outcome - Visible for ALL actions (Site Visit, Follow Up, Active Negotiation, Closed Deal, First Response) */}
            {selectedActions.length > 0 && (
              <div className="bg-slate-50/90 rounded-xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs space-y-3 animate-fadeIn">
                <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                  <PhoneCall className="w-3.5 h-3.5 text-blue-600" />
                  <span>Call Details & Outcome</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Field 1: Status of the call */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      1. Status of the call <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={callStatus}
                      onChange={(e) => setCallStatus(e.target.value)}
                      className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                      required
                    >
                      <option value="NA">NA</option>
                      <option value="Connected">Connected</option>
                      <option value="Interested">Interested</option>
                      <option value="Not Interested">Not Interested</option>
                      <option value="Not Connected">Not Connected</option>
                      <option value="Powered Off">Powered Off</option>
                      <option value="Wrong Number">Wrong Number</option>
                    </select>
                  </div>

                  {/* Field 2: Call Duration */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      2. Call Duration <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={callDuration}
                      onChange={(e) => setCallDuration(e.target.value)}
                      className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                      required
                    >
                      <option value="NA">NA</option>
                      <option value="No Call Duration">No call duration</option>
                      <option value="Less than 2 minutes">Less than two minutes</option>
                      <option value="5 to 10 minutes">5 to 10 minutes</option>
                      <option value="10 to 20 minutes">10 to 20 minutes</option>
                      <option value="20+ minutes">20 + minutes</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* First Response Section - Visible ONLY when First Response is selected */}
            {isActionSelected('FIRST_RESPONSE') && (
              <div className="bg-emerald-50/50 rounded-xl p-4 sm:p-5 border border-emerald-200 shadow-2xs space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-emerald-200 pb-2.5">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                      <Target className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div>
                      <h3 className="text-xs font-extrabold text-emerald-950 uppercase tracking-wider">
                        First Response Qualification
                      </h3>
                      <p className="text-[10px] text-emerald-700 font-medium">
                        Answer qualification questions to qualify lead
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 bg-emerald-200 text-emerald-900 text-[10px] font-extrabold rounded-full">
                      {qualCount}/5 Answered
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAction('FIRST_RESPONSE')}
                      className="p-1 rounded-full text-emerald-600 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Remove First Response"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Qualification Questions */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-slate-600 uppercase tracking-wider flex items-center space-x-1.5">
                      <Target className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Qualification Questions</span>
                    </h4>
                  </div>

                  {/* Visual Destination Banner */}
                  <div className={`p-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 transition-all ${qualCount >= 3
                      ? 'bg-emerald-100/70 border-emerald-300 text-emerald-900'
                      : 'bg-blue-50 border-blue-200 text-blue-800'
                    }`}>
                    <div className="flex items-center space-x-2 min-w-0">
                      {qualCount >= 3 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Target className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                      <span className="text-[11px] leading-tight">
                        {qualCount >= 3 ? (
                          <strong className="font-bold">Lead will move to QUALIFIED LEADS (3+ answered)!</strong>
                        ) : (
                          <strong className="font-bold">Lead will remain ASSIGNED (answer 3+ to qualify).</strong>
                        )}
                      </span>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${qualCount >= 3 ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                      }`}>
                      {qualCount >= 3 ? 'Qualified' : 'Assigned'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {/* Field 1: Budget */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        1. Budget (PKR)
                      </label>
                      <input
                        type="number"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="e.g. 25000000"
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                      />
                    </div>

                    {/* Field 2: Desired property size */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                        <Maximize2 className="w-3 h-3 text-blue-600" />
                        <span>2. Desired Property Size</span>
                      </label>
                      <input
                        type="text"
                        value={desiredPropertySize}
                        onChange={(e) => setDesiredPropertySize(e.target.value)}
                        placeholder="e.g. 10 Marla / 2400 sq ft / 3 Bed"
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                      />
                    </div>

                    {/* Field 3: Holding period */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                        <CalendarClock className="w-3 h-3 text-purple-600" />
                        <span>3. Holding Period</span>
                      </label>
                      <input
                        type="text"
                        value={holdingPeriod}
                        onChange={(e) => setHoldingPeriod(e.target.value)}
                        placeholder="e.g. 1-3 Years / Permanent"
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-purple-500 focus:outline-none transition-all"
                      />
                    </div>

                    {/* Field 4: Purchase purpose */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                        <Target className="w-3 h-3 text-indigo-600" />
                        <span>4. Purchase Purpose</span>
                      </label>
                      <input
                        type="text"
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        placeholder="e.g. Investment / Own Use / Rental"
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                      />
                    </div>

                    {/* Field 5: Decision Maker */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1">
                        <UserCheck className="w-3 h-3 text-teal-600" />
                        <span>5. Decision Maker</span>
                      </label>
                      <select
                        value={decisionMaker}
                        onChange={(e) => setDecisionMaker(e.target.value)}
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg px-3 py-2 focus:ring-2 focus:ring-teal-500 focus:outline-none transition-all"
                      >
                        <option value="">Select Option...</option>
                        <option value="Myself">Myself</option>
                        <option value="Consult with others">Consult with others</option>
                      </select>
                    </div>

                    {/* Field 6: First Response Comment / Notes */}
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                        <span className="flex items-center space-x-1">
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                          <span>6. First Response Comment / Call Notes</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-normal">Optional remarks</span>
                      </label>
                      <textarea
                        rows={2}
                        value={firstResponseComment}
                        onChange={(e) => setFirstResponseComment(e.target.value)}
                        placeholder="Add client remarks, call observations, or specific requirements discussed during this first response..."
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all placeholder:text-slate-400 resize-y"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ====== MULTI-SELECT ADDITIONAL ACTION SECTIONS ====== */}
            {/* Render each selected action's form in the defined order */}
            {ACTION_ORDER.filter(action => isActionSelected(action)).map((action) => (
              <div key={action}>

                {/* 2. Follow-Up Schedule Card */}
                {action === 'FOLLOW_UP' && (
                  <div className="bg-amber-50/80 rounded-xl p-4 border border-amber-200 space-y-4 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                      <h3 className="text-xs font-extrabold text-amber-900 uppercase tracking-wider flex items-center space-x-1.5">
                        <Calendar className="w-4 h-4 text-amber-700" />
                        <span>Configure Follow-Up Schedule</span>
                      </h3>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 bg-amber-200 text-amber-900 text-[10px] font-extrabold rounded-full">
                          Follow-Up Mode
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAction('FOLLOW_UP')}
                          className="p-1 rounded-full text-amber-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove Follow Up"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>Select Follow-Up Date & Time</span>
                      </label>
                      <input
                        type="datetime-local"
                        value={followUpDate}
                        onChange={(e) => setFollowUpDate(e.target.value)}
                        className="w-full bg-white border border-slate-300 text-slate-900 text-xs font-semibold rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all"
                      />
                    </div>

                    {/* Preset Shortcuts */}
                    <div>
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                        Quick Shortcuts:
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPresetHours(48)}
                          className="px-2 py-1.5 bg-white hover:bg-amber-100 text-amber-800 text-[10px] font-bold rounded border border-amber-300 transition-colors text-center cursor-pointer"
                        >
                          ⚡ Auto 48h
                        </button>
                        <button
                          type="button"
                          onClick={() => setPresetHours(24)}
                          className="px-2 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold rounded border border-slate-200 transition-colors text-center cursor-pointer"
                        >
                          24h
                        </button>
                        <button
                          type="button"
                          onClick={() => setPresetHours(72)}
                          className="px-2 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold rounded border border-slate-200 transition-colors text-center cursor-pointer"
                        >
                          3 Days
                        </button>
                        <button
                          type="button"
                          onClick={() => setPresetHours(168)}
                          className="px-2 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold rounded border border-slate-200 transition-colors text-center cursor-pointer"
                        >
                          1 Week
                        </button>
                      </div>
                    </div>

                    {/* Reminder Notes */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1.5">
                        <FileText className="w-3.5 h-3.5 text-slate-500" />
                        <span>Follow-Up Notes / Reminders</span>
                      </label>
                      <textarea
                        value={followUpNotes}
                        onChange={(e) => setFollowUpNotes(e.target.value)}
                        placeholder="Add reminder notes for this follow-up call..."
                        rows={2}
                        className="w-full bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg px-3 py-2 focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* 3. Site Visit Configuration Card */}
                {action === 'SITE_VISIT' && (
                  <div className="bg-sky-50/80 rounded-xl p-4 border border-sky-200 space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-sky-200 pb-2">
                      <h3 className="text-xs font-extrabold text-sky-900 uppercase tracking-wider flex items-center space-x-1.5">
                        <Building2 className="w-4 h-4 text-sky-700" />
                        <span>Configure Site Visit (Stage: SITE VISIT)</span>
                      </h3>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 bg-sky-200 text-sky-900 text-[10px] font-extrabold rounded-full">
                          Site Visit Mode
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAction('SITE_VISIT')}
                          className="p-1 rounded-full text-sky-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove Site Visit"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Property / Project Name
                        </label>
                        <input
                          type="text"
                          value={siteVisitProperty}
                          onChange={(e) => setSiteVisitProperty(e.target.value)}
                          placeholder="e.g. Bahria Town Overseas"
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Site Visit Status
                        </label>
                        <select
                          value={siteVisitStatus}
                          onChange={(e) => setSiteVisitStatus(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none cursor-pointer"
                        >
                          <option value="DUE">Due (Scheduled)</option>
                          <option value="PENDING">Pending (Awaiting Action)</option>
                          <option value="COMPLETED">Complete (Visit Done)</option>
                          <option value="NOT_DONE">Not Done (Visit Cancelled)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Scheduled Date <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={siteVisitDate}
                          onChange={(e) => setSiteVisitDate(e.target.value)}
                          required={isActionSelected('SITE_VISIT')}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Scheduled Time
                        </label>
                        <input
                          type="time"
                          value={siteVisitTime}
                          onChange={(e) => setSiteVisitTime(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Site Visit Notes
                      </label>
                      <input
                        type="text"
                        value={siteVisitNotes}
                        onChange={(e) => setSiteVisitNotes(e.target.value)}
                        placeholder="e.g. Meeting client at main gate..."
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* 4. Active Negotiation Card */}
                {action === 'ACTIVE_NEGOTIATION' && (
                  <div className="bg-indigo-50/80 rounded-xl p-4 border border-indigo-200 space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-indigo-200 pb-2">
                      <h3 className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider flex items-center space-x-1.5">
                        <Handshake className="w-4 h-4 text-indigo-700" />
                        <span>Pipeline Stage: ACTIVE NEGOTIATION</span>
                      </h3>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 bg-indigo-200 text-indigo-900 text-[10px] font-extrabold rounded-full">
                          Active Negotiation
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAction('ACTIVE_NEGOTIATION')}
                          className="p-1 rounded-full text-indigo-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove Active Negotiation"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-indigo-800 font-medium">
                      This lead will be moved to the <strong className="font-bold">Active Negotiation</strong> pipeline stage upon submitting response.
                    </p>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1.5">
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Negotiation Remarks / Discussion Notes</span>
                      </label>
                      <textarea
                        value={negotiationNotes}
                        onChange={(e) => setNegotiationNotes(e.target.value)}
                        placeholder="Add remarks about negotiation terms, client counter-offers, proposed discounts, or payment plan discussion..."
                        rows={3}
                        className="w-full bg-white border border-indigo-200 rounded-lg p-2.5 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder:text-slate-400 resize-none shadow-xs"
                      />
                    </div>
                  </div>
                )}

                {/* 5. Closed Deal Card */}
                {action === 'CLOSED_DEAL' && (
                  <div className="bg-emerald-50/80 rounded-xl p-4 border border-emerald-200 space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                      <h3 className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider flex items-center space-x-1.5">
                        <Trophy className="w-4 h-4 text-emerald-700" />
                        <span>Configure Closed Deal Details</span>
                      </h3>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 bg-emerald-200 text-emerald-900 text-[10px] font-extrabold rounded-full">
                          Closed Deal
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAction('CLOSED_DEAL')}
                          className="p-1 rounded-full text-emerald-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove Closed Deal"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Final Deal Value (PKR)
                        </label>
                        <input
                          type="number"
                          value={dealValue}
                          onChange={(e) => setDealValue(e.target.value)}
                          placeholder="e.g. 35000000"
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Closing Date
                        </label>
                        <input
                          type="date"
                          value={closingDate}
                          onChange={(e) => setClosingDate(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center space-x-1.5">
                        <FileText className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Closing Remarks / Deal Notes</span>
                      </label>
                      <textarea
                        value={closedDealNotes}
                        onChange={(e) => setClosedDealNotes(e.target.value)}
                        placeholder="Add remarks about finalized agreement, token payment received, commission terms, or handover details..."
                        rows={3}
                        className="w-full bg-white border border-emerald-200 rounded-lg p-2.5 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder:text-slate-400 resize-none shadow-xs"
                      />
                    </div>
                  </div>
                )}

                {/* 6. Request Assistance Card */}
                {action === 'REQUEST_ASSISTANCE' && (
                  <div className="bg-rose-50/90 rounded-xl p-4 sm:p-5 border-2 border-rose-300 shadow-sm space-y-4 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-rose-200 pb-3">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-lg bg-rose-200 text-rose-800 flex items-center justify-center">
                          <LifeBuoy className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-rose-950 uppercase tracking-wider">
                            Request Admin / Manager Assistance
                          </h3>
                          <p className="text-[10px] text-rose-700 font-medium">
                            Escalate or request guidance/approval for this lead
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2.5 py-1 bg-rose-200 text-rose-900 text-[10px] font-extrabold rounded-md uppercase tracking-wider">
                          Needs Help
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAction('REQUEST_ASSISTANCE')}
                          className="p-1 rounded-full text-rose-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove Request Assistance"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Target recipient buttons */}
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">
                        Request Assistance From: <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {[
                          { id: 'ALL', label: 'Admin & Manager' },
                          { id: 'ADMIN', label: 'Admin Only' },
                          { id: 'MANAGER', label: 'Manager Only' },
                        ].map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => setAssistanceTarget(target.id)}
                            className={`py-2 px-1 sm:px-2 text-[10px] sm:text-xs font-bold rounded-lg border transition-all text-center cursor-pointer ${assistanceTarget === target.id
                                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-rose-50 hover:border-rose-300'
                              }`}
                          >
                            {target.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Notes / Reason for Assistance */}
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">
                        Assistance Reason / Query Details: <span className="text-rose-500">*</span>
                      </label>
                      <textarea
                        rows="3"
                        value={assistanceNotes}
                        onChange={(e) => setAssistanceNotes(e.target.value)}
                        placeholder="Describe the assistance needed (e.g. Price discount authorization, client objections, custom payment terms, site visit supervision)..."
                        className="w-full bg-white border border-rose-200 rounded-lg p-3 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-rose-500 focus:outline-none placeholder:text-slate-400"
                      />
                    </div>

                    <div className="p-2.5 bg-rose-100/70 border border-rose-200 rounded-lg flex items-start space-x-2">
                      <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-rose-900 font-medium leading-relaxed">
                        Submitting will flag this lead for urgent review and immediately dispatch notifications to the selected Admin/Manager.
                      </p>
                    </div>
                  </div>
                )}

              </div>
            ))}

          </div>

          {/* Fixed Action Footer Outside Scroll Area */}
          <div className="p-3 sm:px-6 sm:py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 shrink-0 relative z-30">

            {/* Action Dropdown Menu Button */}
            <div className="relative w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setIsActionDropdownOpen(!isActionDropdownOpen)}
                className={`w-full sm:w-auto justify-between sm:justify-start px-3.5 py-2 text-xs font-bold rounded-lg border transition-all flex items-center space-x-2 cursor-pointer shadow-xs ${selectedActions.length > 0
                    ? 'bg-blue-900 text-white border-blue-900 ring-2 ring-blue-500/20'
                    : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  }`}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <Layers className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="truncate max-w-[200px] sm:max-w-[180px]">
                    {getActionLabel()}
                  </span>
                  {selectedActions.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 bg-blue-500/30 text-blue-200 text-[10px] font-extrabold rounded-full shrink-0">
                      {selectedActions.length}
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-300 transition-transform duration-200 shrink-0 ml-auto sm:ml-0 ${isActionDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Action Dropdown Options Popover - Multi-Select */}
              {isActionDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsActionDropdownOpen(false)}
                  />
                  <div className="absolute bottom-full left-0 right-0 sm:right-auto mb-2 w-full sm:w-80 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-2xl border border-slate-200 z-50 overflow-y-auto max-h-[280px] sm:max-h-[320px] p-1.5 space-y-1 animate-fadeIn">
                    <div className="px-2.5 py-1 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Select Next Actions / Stages
                      </span>
                      <span className="text-[10px] font-bold text-blue-600">
                        Multi-select
                      </span>
                    </div>

                    {/* Option 0: First Response */}
                    <button
                      type="button"
                      onClick={() => toggleAction('FIRST_RESPONSE')}
                      className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer ${isActionSelected('FIRST_RESPONSE') ? 'bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-200' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isActionSelected('FIRST_RESPONSE') ? 'bg-emerald-600 border-emerald-600' : 'border-slate-300'
                        }`}>
                        {isActionSelected('FIRST_RESPONSE') && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <PhoneCall className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 leading-snug">First Response</p>
                        <p className="text-[10px] text-slate-500 truncate">Call details & qualification questions</p>
                      </div>
                    </button>

                    {/* Option 1: Follow up */}
                    <button
                      type="button"
                      onClick={() => toggleAction('FOLLOW_UP')}
                      className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer ${isActionSelected('FOLLOW_UP') ? 'bg-amber-50 text-amber-900 font-bold ring-1 ring-amber-200' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isActionSelected('FOLLOW_UP') ? 'bg-amber-600 border-amber-600' : 'border-slate-300'
                        }`}>
                        {isActionSelected('FOLLOW_UP') && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <CalendarClock className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 leading-snug">Follow Up</p>
                        <p className="text-[10px] text-slate-500 truncate">Schedule follow-up call & reminder</p>
                      </div>
                    </button>

                    {/* Option 3: Site visits */}
                    <button
                      type="button"
                      onClick={() => toggleAction('SITE_VISIT')}
                      className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer ${isActionSelected('SITE_VISIT') ? 'bg-sky-50 text-sky-900 font-bold ring-1 ring-sky-200' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isActionSelected('SITE_VISIT') ? 'bg-sky-600 border-sky-600' : 'border-slate-300'
                        }`}>
                        {isActionSelected('SITE_VISIT') && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                        <Building2 className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 leading-snug">Site Visits</p>
                        <p className="text-[10px] text-slate-500 truncate">Set property visit date & time</p>
                      </div>
                    </button>

                    {/* Option 4: Active negotiations */}
                    <button
                      type="button"
                      onClick={() => toggleAction('ACTIVE_NEGOTIATION')}
                      className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer ${isActionSelected('ACTIVE_NEGOTIATION') ? 'bg-indigo-50 text-indigo-900 font-bold ring-1 ring-indigo-200' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isActionSelected('ACTIVE_NEGOTIATION') ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'
                        }`}>
                        {isActionSelected('ACTIVE_NEGOTIATION') && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <Handshake className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 leading-snug">Active Negotiations</p>
                        <p className="text-[10px] text-slate-500 truncate">Move lead to Negotiation stage</p>
                      </div>
                    </button>

                    {/* Option 5: Closed deal */}
                    <button
                      type="button"
                      onClick={() => toggleAction('CLOSED_DEAL')}
                      className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer ${isActionSelected('CLOSED_DEAL') ? 'bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-200' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isActionSelected('CLOSED_DEAL') ? 'bg-emerald-600 border-emerald-600' : 'border-slate-300'
                        }`}>
                        {isActionSelected('CLOSED_DEAL') && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <Trophy className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 leading-snug">Closed Deal</p>
                        <p className="text-[10px] text-slate-500 truncate">Finalize sale & mark deal closed</p>
                      </div>
                    </button>

                    {/* Option 6: Request assistance */}
                    <button
                      type="button"
                      onClick={() => toggleAction('REQUEST_ASSISTANCE')}
                      className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer border-t border-slate-100 ${isActionSelected('REQUEST_ASSISTANCE') ? 'bg-rose-50 text-rose-900 font-bold ring-1 ring-rose-200' : 'hover:bg-rose-50/60 text-slate-700'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${isActionSelected('REQUEST_ASSISTANCE') ? 'bg-rose-600 border-rose-600' : 'border-slate-300'
                        }`}>
                        {isActionSelected('REQUEST_ASSISTANCE') && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </div>
                      <div className="w-6 h-6 rounded-md bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <LifeBuoy className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-rose-900 leading-snug">Request Assistance</p>
                        <p className="text-[10px] text-slate-500 truncate">Request help from Admin or Manager</p>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-end">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  disabled={submitting}
                  className="px-3 sm:px-3.5 py-2 sm:py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-1.5 border border-slate-200 shrink-0"
                  title="Move one step back"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-3.5 py-2 sm:py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-500 text-xs font-medium rounded-lg transition-colors cursor-pointer shrink-0 text-center"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 sm:flex-initial px-5 sm:px-6 py-2 sm:py-2.5 bg-crm-accent hover:bg-crm-accentHover text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-2 shadow-md shrink-0"
              >
                {submitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0"></div>
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Submit</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
};
