import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Users,
  Building2,
  Briefcase,
  Award,
  CheckCircle2,
  AlertTriangle,
  History,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  UserCheck,
  Calendar
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useNotification();

  const loadOverview = async () => {
    try {
      setLoading(true);
      const [overviewResult, analyticsResult] = await Promise.allSettled([
        api.get('/admin/overview'), api.get('/analytics/dashboard')
      ]);
      if (overviewResult.status === 'fulfilled' && overviewResult.value.data.success) setData(overviewResult.value.data.data);
      else throw overviewResult.status === 'rejected' ? overviewResult.reason : new Error('Overview unavailable');
      if (analyticsResult.status === 'fulfilled' && analyticsResult.value.data.success) setAnalytics(analyticsResult.value.data.data);
    } catch (err) {
      showToast('Failed to load administrative overview.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleReviewCompany = async (companyId, status) => {
    try {
      const res = await api.put(`/admin/companies/${companyId}/review`, { status, remarks: `Approved by admin` });
      if (res.data.success) {
        showToast(`Company has been ${status.toLowerCase()}!`, 'success');
        loadOverview();
      }
    } catch (err) {
      showToast('Failed to update company review.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { summary = {}, recentActivities = [], pendingCompanies = [] } = data || {};
  const metricCards = [
    ['Registered students', summary.totalStudents, Users],
    ['Recruiters', summary.totalRecruiters, UserCheck],
    ['Companies', summary.totalCompanies, Building2],
    ['Job postings', summary.totalJobs, Briefcase],
    ['Jobs awaiting review', summary.pendingJobApprovals, AlertTriangle],
    ['Approved jobs', summary.approvedJobs, CheckCircle2],
    ['Active placement drives', summary.activeDrives, Calendar],
    ['Applications', summary.totalApplications, FileSpreadsheet],
    ['Shortlisted students', summary.totalShortlisted, Users],
    ['Selected students', summary.totalSelected, Award],
    ['Offers accepted', summary.acceptedOffers, CheckCircle2]
  ];

  return (
    <div className="space-y-8">
      {/* Admin Header */}
      <div className="bg-gradient-to-r from-navy-950 via-slate-900 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold mb-3">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>Campus Placement Administration Console</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Institutional Placement Overview</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              Complete oversight across academic departments, student accounts, company credentials, and selection round audits.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/admin/analytics"
              className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Analytics & Reports</span>
            </Link>
          </div>
        </div>
      </div>

      {/* High Level Stats Grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {metricCards.map(([label, value, Icon]) => <div key={label} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-2xl font-black text-slate-900">{Number(value || 0).toLocaleString()}</p></div><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><Icon className="h-5 w-5" /></span></div>)}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="mb-4 font-extrabold text-slate-900">Department placement summary</h3>{analytics?.departments?.length ? <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.departments}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="department_code" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="placed_students_count" fill="#2563eb" radius={[5, 5, 0, 0]} name="Placed students" /></BarChart></ResponsiveContainer></div> : <p className="py-12 text-center text-sm text-slate-500">No department placement data yet.</p>}</div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="mb-4 font-extrabold text-slate-900">Application progress</h3>{analytics?.funnel?.length ? <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.funnel}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="stage" interval={0} angle={-18} textAnchor="end" height={65} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#0f766e" radius={[5, 5, 0, 0]} name="Applications" /></BarChart></ResponsiveContainer></div> : <p className="py-12 text-center text-sm text-slate-500">Application activity will appear here.</p>}</div>
      </div>

      {/* Main Grid: Pending Approvals & Recent Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Pending Company Approvals */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-amber-500" />
              Company Registrations Awaiting Verification
            </h3>
            <Link to="/admin/companies" className="text-xs font-bold text-blue-600 hover:text-blue-800">
              View All ({summary.pendingCompanies || 0}) →
            </Link>
          </div>

          {pendingCompanies.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 rounded-2xl bg-slate-50 border border-dashed border-slate-200">
              No pending company approvals right now. All companies are reviewed!
            </div>
          ) : (
            <div className="space-y-3">
              {pendingCompanies.map((c) => (
                <div key={c.id} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-xs text-slate-900">{c.name}</h4>
                    <p className="text-[11px] text-slate-500">{c.industry} • {c.location}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{c.official_email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleReviewCompany(c.id, 'APPROVED')}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-sm"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleReviewCompany(c.id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-[11px]"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Audit Trail */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-blue-600" />
              Recent System Audit Trail
            </h3>
            <Link to="/admin/audit-logs" className="text-xs font-bold text-blue-600 hover:text-blue-800">
              View Full Log →
            </Link>
          </div>

          <div className="space-y-2.5 max-h-96 overflow-y-auto custom-scrollbar">
            {recentActivities.map((act) => (
              <div key={act.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-800">{act.action.replace(/_/g, ' ')}</span>
                  <p className="text-[11px] text-slate-500">
                    Table: <span className="font-mono text-slate-700">{act.entity}</span> • By: {act.user_email || act.user_role || 'System'}
                  </p>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
