import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  MapPin,
  Handshake,
  Trophy,
  Building2,
  Calendar,
  CheckCircle2,
  MoreVertical,
  TrendingUp,
  FileSpreadsheet,
  UserCheck,
  ArrowRight,
  PhoneCall,
  LifeBuoy
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { getAdminLeads, getCallStatusAnalytics } from '../../services/leadService';
import { getSiteVisits, getNegotiationLeads, getClosedDeals } from '../../services/siteVisitService';
import { formatCurrency } from '../../utils/formatters';

// Sparkline Component
const Sparkline = ({ color = '#10B981' }) => (
  <svg className="w-20 h-8 overflow-visible" viewBox="0 0 80 30" fill="none">
    <path
      d="M2 24 C 15 20, 25 28, 40 14 C 55 2, 65 18, 78 4"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const AdminOverviewPage = () => {
  const navigate = useNavigate();
  const [totalLeadsCount, setTotalLeadsCount] = useState(0);
  const [qualifiedCount, setQualifiedCount] = useState(0);
  const [activeNegoCount, setActiveNegoCount] = useState(0);
  const [closedDealsCount, setClosedDealsCount] = useState(0);
  const [siteVisits, setSiteVisits] = useState([]);
  const [callLeads, setCallLeads] = useState([]);
  const [dynamicProjects, setDynamicProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('ALL');
  const [assistanceCount, setAssistanceCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState('Monthly');
  const [selectedSeries, setSelectedSeries] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [allRes, qualRes, negoRes, closedRes, visitsRes, callStatsRes, assistRes] = await Promise.all([
        getAdminLeads({ limit: 1 }),
        getAdminLeads({ limit: 1, status: 'QUALIFIED' }),
        getAdminLeads({ limit: 1, stage: 'ACTIVE_NEGOTIATION' }),
        getAdminLeads({ limit: 1, stage: 'CLOSED_DEAL' }),
        getSiteVisits({ limit: 100, stage: 'SITE_VISIT' }),
        getCallStatusAnalytics(),
        getAdminLeads({ limit: 1, assistanceRequested: true })
      ]);

      if (allRes?.success) setTotalLeadsCount(allRes.pagination?.total || 0);
      if (qualRes?.success) setQualifiedCount(qualRes.pagination?.total || 0);
      if (negoRes?.success) setActiveNegoCount(negoRes.pagination?.total || 0);
      if (closedRes?.success) setClosedDealsCount(closedRes.pagination?.total || 0);
      if (visitsRes?.success) setSiteVisits(visitsRes.siteVisits || []);
      if (assistRes?.success) setAssistanceCount(assistRes.pagination?.total || 0);
      if (callStatsRes?.success) {
        setCallLeads(callStatsRes.leads || []);
        setDynamicProjects(callStatsRes.projects || []);
      }
    } catch (err) {
      console.error('Failed to load overview data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Site Visits Breakdown & Consistent Total Count by Top-Most Status per Lead
  const latestVisitsByLead = new Map();
  for (const v of siteVisits) {
    if (!latestVisitsByLead.has(v.leadId)) {
      latestVisitsByLead.set(v.leadId, v);
    }
  }
  const uniqueLatestVisits = Array.from(latestVisitsByLead.values());
  const completedVisits = uniqueLatestVisits.filter((v) => v.status === 'COMPLETED').length;
  const dueVisits = uniqueLatestVisits.filter((v) => v.status === 'DUE').length;
  const pendingVisits = uniqueLatestVisits.filter((v) => v.status === 'PENDING').length;
  const notDoneVisits = uniqueLatestVisits.filter((v) => v.status === 'NOT_DONE').length;
  const totalVisitsCount = uniqueLatestVisits.length;

  const completedPct = totalVisitsCount > 0 ? Math.round((completedVisits / totalVisitsCount) * 100) : 0;
  const duePct = totalVisitsCount > 0 ? Math.round((dueVisits / totalVisitsCount) * 100) : 0;
  const pendingPct = totalVisitsCount > 0 ? Math.round((pendingVisits / totalVisitsCount) * 100) : 0;
  const notDonePct = totalVisitsCount > 0 ? Math.max(0, 100 - (completedPct + duePct + pendingPct)) : 0;

  // Upcoming Site Visits Table Data
  const upcomingVisitsList = siteVisits.slice(0, 5);

  // Project-Wise Call Status Analytics Breakdown
  const CALL_STATUS_CONFIG = [
    { key: 'Connected', label: 'Connected', strokeColor: 'text-teal-500', dotBg: 'bg-teal-500', barBg: 'bg-teal-500', badgeBg: 'bg-teal-50 text-teal-700 border-teal-200' },
    { key: 'Interested', label: 'Interested', strokeColor: 'text-emerald-500', dotBg: 'bg-emerald-500', barBg: 'bg-emerald-500', badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { key: 'Not Interested', label: 'Not Interested', strokeColor: 'text-rose-500', dotBg: 'bg-rose-500', barBg: 'bg-rose-500', badgeBg: 'bg-rose-50 text-rose-700 border-rose-200' },
    { key: 'Not Connected', label: 'Not Connected', strokeColor: 'text-amber-500', dotBg: 'bg-amber-500', barBg: 'bg-amber-500', badgeBg: 'bg-amber-50 text-amber-700 border-amber-200' },
    { key: 'Wrong Number', label: 'Wrong Number', strokeColor: 'text-purple-500', dotBg: 'bg-purple-500', barBg: 'bg-purple-500', badgeBg: 'bg-purple-50 text-purple-700 border-purple-200' },
    { key: 'Powered Off', label: 'Powered Off', strokeColor: 'text-slate-500', dotBg: 'bg-slate-500', barBg: 'bg-slate-500', badgeBg: 'bg-slate-50 text-slate-700 border-slate-200' },
    { key: 'Hang Up', label: 'Hang Up', strokeColor: 'text-orange-500', dotBg: 'bg-orange-500', barBg: 'bg-orange-500', badgeBg: 'bg-orange-50 text-orange-700 border-orange-200' },
  ];

  const currentProjectLeads = selectedProject === 'ALL'
    ? callLeads
    : callLeads.filter((l) => (l.property || '').trim().toLowerCase() === selectedProject.trim().toLowerCase());

  const totalCallLeads = currentProjectLeads.length;

  const statusCounts = {
    'Connected': currentProjectLeads.filter((l) => l.callStatus === 'Connected').length,
    'Interested': currentProjectLeads.filter((l) => l.callStatus === 'Interested').length,
    'Not Interested': currentProjectLeads.filter((l) => l.callStatus === 'Not Interested').length,
    'Not Connected': currentProjectLeads.filter((l) => l.callStatus === 'Not Connected').length,
    'Wrong Number': currentProjectLeads.filter((l) => l.callStatus === 'Wrong Number').length,
    'Powered Off': currentProjectLeads.filter((l) => l.callStatus === 'Powered Off').length,
    'Hang Up': currentProjectLeads.filter((l) => l.callStatus === 'Hang Up' || l.callStatus === 'hang up').length,
  };

  const statusPcts = {
    'Connected': totalCallLeads > 0 ? Math.round((statusCounts['Connected'] / totalCallLeads) * 100) : 0,
    'Interested': totalCallLeads > 0 ? Math.round((statusCounts['Interested'] / totalCallLeads) * 100) : 0,
    'Not Interested': totalCallLeads > 0 ? Math.round((statusCounts['Not Interested'] / totalCallLeads) * 100) : 0,
    'Not Connected': totalCallLeads > 0 ? Math.round((statusCounts['Not Connected'] / totalCallLeads) * 100) : 0,
    'Wrong Number': totalCallLeads > 0 ? Math.round((statusCounts['Wrong Number'] / totalCallLeads) * 100) : 0,
    'Powered Off': totalCallLeads > 0 ? Math.round((statusCounts['Powered Off'] / totalCallLeads) * 100) : 0,
    'Hang Up': totalCallLeads > 0 ? Math.round((statusCounts['Hang Up'] / totalCallLeads) * 100) : 0,
  };

  const connectedCount = statusCounts['Connected'];
  const interestedCount = statusCounts['Interested'];
  const reachCount = connectedCount + interestedCount;
  const reachPct = totalCallLeads > 0 ? Math.round((reachCount / totalCallLeads) * 100) : 0;

  let cumulativeOffset = 0;
  const donutSegments = CALL_STATUS_CONFIG.map((st) => {
    const pct = statusPcts[st.key] || 0;
    const offset = cumulativeOffset;
    cumulativeOffset += pct;
    return {
      ...st,
      count: statusCounts[st.key] || 0,
      pct,
      offset
    };
  });

  return (
    <PortalLayout title="Dashboard" breadcrumb="Admin Portal / Overview">
      <div className="space-y-6 select-none">
        {/* Top Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-700/60">
          <div className="z-10">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Dashboard</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 font-medium">Real estate performance overview</p>
          </div>
          <div className="z-10 text-left md:text-right flex items-center gap-3">
            <div>
              <p className="text-sm font-bold text-white">Good morning, Admin</p>
              <p className="text-xs text-slate-300">Here's what's happening across your real estate operations.</p>
            </div>
          </div>
          {/* Decorative Cityscape Background Graphic */}
          <div className="absolute right-0 bottom-0 top-0 opacity-10 pointer-events-none flex items-end">
            <div className="w-64 h-32 bg-gradient-to-t from-blue-400 to-transparent" />
          </div>
        </div>

        {/* Assistance Request High Priority Alert Banner */}
        {assistanceCount > 0 && (
          <div
            onClick={() => navigate('/admin/leads')}
            className="bg-rose-50 hover:bg-rose-100/80 border-2 border-rose-300 text-rose-900 rounded-xl p-4 shadow-sm flex items-center justify-between cursor-pointer transition-all animate-fadeIn"
          >
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <LifeBuoy className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-950">
                  {assistanceCount} Assistance Request{assistanceCount > 1 ? 's' : ''} Pending Review
                </h4>
                <p className="text-[11px] text-rose-700 font-medium">
                  Sales representatives have requested assistance on leads. Click to review.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors">
              View Leads &rarr;
            </span>
          </div>
        )}

        {/* ROW 1: TOP 5 INTERACTIVE SUMMARY CARDS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* 1. New Leads */}
          <div
            onClick={() => navigate('/admin/leads')}
            title="Click to view New Leads"
            className="bg-white rounded-xl p-5 border-2 border-blue-400/70 shadow-sm hover:shadow-xl hover:border-blue-500 hover:-translate-y-1 active:translate-y-0 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-blue-100/90 text-blue-600 border border-blue-200">
                <Users className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">All Leads</span>

                <ArrowRight className="w-3.5 h-3.5 text-blue-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-crm-heading tracking-tight mb-1">
              {totalLeadsCount}
            </div>
          </div>

          {/* 2. Qualified Leads */}
          <div
            onClick={() => navigate('/admin/qualified-leads')}
            title="Click to view Qualified Leads"
            className="bg-white rounded-xl p-5 border-2 border-emerald-400/70 shadow-sm hover:shadow-xl hover:border-emerald-500 hover:-translate-y-1 active:translate-y-0 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-emerald-100/90 text-emerald-600 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Qualified Leads</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-crm-heading tracking-tight mb-1">
              {qualifiedCount}
            </div>
            <p className="text-[10px] text-slate-400 font-medium">budget & preferences defined</p>
          </div>

          {/* 3. Site Visits */}
          <div
            onClick={() => navigate('/admin/site-visits')}
            title="Click to view Site Visits"
            className="bg-white rounded-xl p-5 border-2 border-purple-400/70 shadow-sm hover:shadow-xl hover:border-purple-500 hover:-translate-y-1 active:translate-y-0 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-purple-100/90 text-purple-600 border border-purple-200">
                <Calendar className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Site Visits</span>
                <ArrowRight className="w-3.5 h-3.5 text-purple-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-crm-heading tracking-tight mb-2">
              {totalVisitsCount}
            </div>
            <div className="grid grid-cols-2 gap-1 text-[10px] font-semibold text-slate-600 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                <span>Comp: <strong className="text-slate-800">{completedVisits}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                <span>Due: <strong className="text-slate-800">{dueVisits}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                <span>Pend: <strong className="text-slate-800">{pendingVisits}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                <span>Not Done: <strong className="text-slate-800">{notDoneVisits}</strong></span>
              </div>
            </div>
          </div>

          {/* 4. Active Negotiations */}
          <div
            onClick={() => navigate('/admin/negotiations')}
            title="Click to view Active Negotiations"
            className="bg-white rounded-xl p-5 border-2 border-indigo-400/70 shadow-sm hover:shadow-xl hover:border-indigo-500 hover:-translate-y-1 active:translate-y-0 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-indigo-100/90 text-indigo-600 border border-indigo-200">
                <Handshake className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Negotiations</span>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-crm-heading tracking-tight mb-1">
              {activeNegoCount}
            </div>
          </div>

          {/* 5. Closed Deals */}
          <div
            onClick={() => navigate('/admin/closed-deals')}
            title="Click to view Closed Deals"
            className="bg-white rounded-xl p-5 border-2 border-rose-300 hover:border-rose-500 shadow-sm hover:shadow-xl hover:-translate-y-1 active:translate-y-0 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2.5 rounded-xl bg-rose-100/90 text-rose-600 border border-rose-200">
                <Trophy className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Closed Deals</span>
                <ArrowRight className="w-3.5 h-3.5 text-rose-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-crm-heading tracking-tight mb-1">
              {closedDealsCount}
            </div>
          </div>
        </div>

        {/* ROW 2: LEAD CONVERSION CHART & SITE VISIT ANALYTICS DONUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: Lead Conversion Graph */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-crm-border shadow-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-crm-heading text-base tracking-tight">Lead Conversion Performance</h3>
              </div>
              <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-[10px] font-semibold">
                {['Weekly', 'Monthly', 'Yearly'].map((tf) => (
                  <button
                    key={tf}
                    onClick={() => {
                      setChartTimeframe(tf);
                      setSelectedSeries(null);
                    }}
                    className={`px-2.5 py-1 rounded-md transition-all ${chartTimeframe === tf ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Responsive SVG Multi-Line Chart with Integrated Y-Axis and Aligned X-Axis Labels */}
            <div className="pt-2">
              {(() => {
                const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const now = new Date();

                const getPastDayName = (daysAgo) => {
                  const d = new Date();
                  d.setDate(now.getDate() - daysAgo);
                  return dayNames[d.getDay()];
                };

                const getPastMonthName = (monthsAgo) => {
                  const d = new Date();
                  d.setMonth(now.getMonth() - monthsAgo);
                  return monthNames[d.getMonth()];
                };

                const currentYear = now.getFullYear();

                const chartDatasets = {
                  Weekly: {
                    maxScale: 300,
                    yTicks: [300, 225, 150, 75, 0],
                    data: [
                      { label: getPastDayName(6), newL: 35, qual: 28, visits: 18, nego: 10, closed: 4 },
                      { label: getPastDayName(5), newL: 42, qual: 32, visits: 22, nego: 12, closed: 5 },
                      { label: getPastDayName(4), newL: 50, qual: 38, visits: 25, nego: 15, closed: 6 },
                      { label: getPastDayName(3), newL: 38, qual: 30, visits: 20, nego: 11, closed: 4 },
                      { label: getPastDayName(2), newL: 48, qual: 36, visits: 24, nego: 14, closed: 5 },
                      { label: getPastDayName(1), newL: 25, qual: 18, visits: 12, nego: 7, closed: 2 },
                      {
                        label: getPastDayName(0),
                        newL: totalLeadsCount,
                        qual: qualifiedCount,
                        visits: totalVisitsCount,
                        nego: activeNegoCount,
                        closed: closedDealsCount
                      },
                    ]
                  },
                  Monthly: {
                    maxScale: 300,
                    yTicks: [300, 225, 150, 75, 0],
                    data: [
                      { label: getPastMonthName(5), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: getPastMonthName(4), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: getPastMonthName(3), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: getPastMonthName(2), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: getPastMonthName(1), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      {
                        label: getPastMonthName(0),
                        newL: totalLeadsCount,
                        qual: qualifiedCount,
                        visits: totalVisitsCount,
                        nego: activeNegoCount,
                        closed: closedDealsCount
                      },
                    ]
                  },
                  Yearly: {
                    maxScale: 3000,
                    yTicks: ['3.0k', '2.25k', '1.5k', '750', '0'],
                    data: [
                      { label: String(currentYear - 4), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: String(currentYear - 3), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: String(currentYear - 2), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      { label: String(currentYear - 1), newL: 0, qual: 0, visits: 0, nego: 0, closed: 0 },
                      {
                        label: String(currentYear),
                        newL: totalLeadsCount,
                        qual: qualifiedCount,
                        visits: totalVisitsCount,
                        nego: activeNegoCount,
                        closed: closedDealsCount
                      },
                    ]
                  }

                };

                const currentSet = chartDatasets[chartTimeframe] || chartDatasets.Weekly;
                const data = currentSet.data;
                const maxVal = currentSet.maxScale;

                // Series line configuration
                const seriesConfig = [
                  { key: 'newL', color: '#2563EB', label: 'New Leads', dotBg: 'bg-blue-600' },
                  { key: 'qual', color: '#059669', label: 'Qualified Leads', dotBg: 'bg-emerald-600' },
                  { key: 'visits', color: '#D97706', label: 'Site Visits', dotBg: 'bg-amber-600' },
                  { key: 'nego', color: '#7C3AED', label: 'Negotiations', dotBg: 'bg-purple-600' },
                  { key: 'closed', color: '#E11D48', label: 'Closed Deals', dotBg: 'bg-rose-600' },
                ];

                const visibleSeries = selectedSeries
                  ? seriesConfig.filter((s) => s.key === selectedSeries)
                  : seriesConfig;

                // Layout calculations inside SVG
                const plotLeft = 42;
                const plotRight = 500;
                const plotWidth = plotRight - plotLeft;
                const getX = (i) => plotLeft + (i / (data.length - 1)) * plotWidth;
                const getY = (val) => 135 - ((typeof val === 'number' ? val : 0) / maxVal) * 120;

                // Smooth Path Calculation
                const getLinePath = (key) => {
                  const points = data.map((d, i) => ({
                    x: getX(i),
                    y: getY(d[key])
                  }));

                  return points.reduce((acc, pt, i, a) => {
                    if (i === 0) return `M ${pt.x},${pt.y}`;
                    const prev = a[i - 1];
                    const cx1 = prev.x + (pt.x - prev.x) / 2;
                    const cy1 = prev.y;
                    const cx2 = prev.x + (pt.x - prev.x) / 2;
                    const cy2 = pt.y;
                    return `${acc} C ${cx1},${cy1} ${cx2},${cy2} ${pt.x},${pt.y}`;
                  }, '');
                };

                return (
                  <div className="space-y-3">
                    {/* SVG Viewport Containing Y-Axis, Horizontal Grid, Lines, Dots & Aligned X-Axis Ticks */}
                    <div className="w-full relative">
                      <svg className="w-full h-auto overflow-visible" viewBox="0 0 520 180">
                        {/* Crisp Horizontal Dotted Gridlines & Y-Axis Labels */}
                        {[0, 1, 2, 3, 4].map((index) => {
                          const gridY = 15 + index * 30;
                          return (
                            <g key={`grid-${index}`}>
                              <line
                                x1={plotLeft}
                                y1={gridY}
                                x2={plotRight}
                                y2={gridY}
                                stroke="#CBD5E1"
                                strokeWidth="1"
                                strokeDasharray="4,4"
                              />
                              <text
                                x={plotLeft - 8}
                                y={gridY + 4}
                                textAnchor="end"
                                className="text-[11px] font-bold fill-slate-500 select-none"
                              >
                                {currentSet.yTicks[index]}
                              </text>
                            </g>
                          );
                        })}

                        {/* Baseline Axes */}
                        <line x1={plotLeft} y1="135" x2={plotRight} y2="135" stroke="#94A3B8" strokeWidth="1.5" />
                        <line x1={plotLeft} y1="15" x2={plotLeft} y2="135" stroke="#94A3B8" strokeWidth="1.5" />

                        {/* Series Lines */}
                        {visibleSeries.map((s) => (
                          <path
                            key={s.key}
                            d={getLinePath(s.key)}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={selectedSeries === s.key ? "4" : "3"}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            onClick={() => setSelectedSeries(selectedSeries === s.key ? null : s.key)}
                            className="transition-all duration-300 hover:stroke-width-[5px] cursor-pointer"
                          />
                        ))}

                        {/* Data Node Circles */}
                        {visibleSeries.map((s) =>
                          data.map((d, i) => {
                            const cx = getX(i);
                            const cy = getY(d[s.key]);
                            const val = d[s.key] || 0;
                            return (
                              <circle
                                key={`${s.key}-${i}`}
                                cx={cx}
                                cy={cy}
                                r={selectedSeries === s.key ? "6" : "4.5"}
                                fill="#FFFFFF"
                                stroke={s.color}
                                strokeWidth="2.5"
                                onClick={() => setSelectedSeries(selectedSeries === s.key ? null : s.key)}
                                className="cursor-pointer hover:r-6 transition-all duration-200 shadow-sm"
                              >
                                <title>{`${s.label} (${d.label}): ${val}`}</title>
                              </circle>
                            );
                          })
                        )}

                        {/* X-Axis Tick Labels centered exactly under each Node X position */}
                        {data.map((item, i) => (
                          <text
                            key={`x-label-${i}`}
                            x={getX(i)}
                            y="162"
                            textAnchor="middle"
                            className="text-[11px] font-bold fill-slate-600 select-none"
                          >
                            {item.label}
                          </text>
                        ))}
                      </svg>
                    </div>

                    {/* Single Interactive Legend Box Below */}
                    <div className="bg-slate-50/90 p-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-around gap-2 text-xs font-bold text-slate-700 mt-2 select-none">
                      {seriesConfig.map((s) => {
                        const isSelected = selectedSeries === s.key;
                        const isFiltered = selectedSeries !== null;
                        const isDimmed = isFiltered && !isSelected;

                        return (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() => setSelectedSeries(isSelected ? null : s.key)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all duration-200 cursor-pointer ${isSelected
                              ? 'bg-slate-900 text-white border-slate-900 shadow-md scale-105 ring-2 ring-slate-400/30'
                              : isDimmed
                                ? 'bg-slate-100/70 text-slate-400 border-slate-200/50 hover:border-slate-300 hover:text-slate-800 hover:bg-white opacity-60 hover:opacity-100'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300 shadow-xs'
                              }`}
                            title={isSelected ? "Click to show all graph series" : `Click to show only ${s.label}`}
                          >
                            <span className={`w-3 h-3 rounded-full ${s.dotBg} shadow-xs shrink-0`} />
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                      {selectedSeries && (
                        <button
                          type="button"
                          onClick={() => setSelectedSeries(null)}
                          className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline px-2 py-1 transition-all cursor-pointer"
                          title="Show all series"
                        >
                          Show All
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Right 5 Cols: Call Status Analytics Donut Chart */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-crm-border shadow-card flex flex-col justify-between">
            {/* Header with Project Selector */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-crm-heading text-base tracking-tight">Call Status Analytics</h3>
                  <p className="text-[11px] font-medium text-slate-400">Project-wise real-time breakdown</p>
                </div>
              </div>

              {/* Dynamic Project Dropdown */}
              <div className="w-full sm:w-auto">
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="w-full sm:w-auto px-3 py-1.5 bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 rounded-xl focus:outline-none focus:border-purple-500 cursor-pointer shadow-2xs hover:bg-slate-100 transition-colors"
                >
                  <option value="ALL">All Projects ({callLeads.length})</option>
                  {dynamicProjects.map((proj) => (
                    <option key={proj} value={proj}>
                      {proj} ({callLeads.filter((l) => (l.property || '').trim().toLowerCase() === proj.trim().toLowerCase()).length})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Donut Chart & Detailed Breakdown */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 my-auto py-4">
              {/* Donut SVG Ring */}
              <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  {/* Background Circle */}
                  <path
                    className="text-slate-100"
                    strokeWidth="4"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />

                  {/* Dynamically Mapped Call Status Segments */}
                  {donutSegments.map((st) => (
                    <path
                      key={st.key}
                      className={`${st.strokeColor} transition-all duration-700`}
                      strokeDasharray={`${st.pct}, 100`}
                      strokeDashoffset={-st.offset}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  ))}
                </svg>

                {/* Center Badge */}
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-extrabold text-slate-900 tracking-tight leading-none">
                    {totalCallLeads}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                    All Statuses
                  </span>
                  <span className="mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                    {reachPct}% Connect
                  </span>
                </div>
              </div>

              {/* Status Breakdown Panel */}
              <div className="flex-1 w-full space-y-2">
                {CALL_STATUS_CONFIG.map((st) => {
                  const count = statusCounts[st.key] || 0;
                  const pct = statusPcts[st.key] || 0;

                  return (
                    <div
                      key={st.key}
                      className="p-2 rounded-xl bg-slate-50/80 border border-slate-200/70 hover:border-slate-300 transition-all"
                    >
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <div className="flex items-center space-x-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${st.dotBg}`} />
                          <span className="text-slate-700 text-[11px]">{st.label}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${st.badgeBg}`}>
                          {count} ({pct}%)
                        </span>
                      </div>
                      {/* Mini Progress Bar */}
                      <div className="w-full bg-slate-200/80 h-1 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${st.barBg} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Overall Rate Banner */}
            <div className="bg-slate-900 text-white rounded-xl p-3 flex items-center justify-between text-xs font-semibold shadow-xs">
              <div className="flex items-center space-x-2">
                <PhoneCall className="w-4 h-4 text-teal-400" />
                <span>Call Connect & Interest Rate</span>
              </div>
              <span className="font-bold text-teal-400 font-mono text-sm">
                {reachPct}% ({reachCount}/{totalCallLeads})
              </span>
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
