import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Briefcase,
  Users,
  Award,
  Layers,
  PlusCircle,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';

export default function RecruiterDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await api.get('/recruiters/dashboard');
        if (res.data.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { company, stats, jobs = [], drives = [] } = data || {};
  const isApproved = company?.status === 'APPROVED';

  return (
    <div className="space-y-8">
      {/* Welcome & Company Status Banner */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-blue-950 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Authorized Recruiter Console</span>
              <Badge status={company?.status}>{company?.status}</Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {company?.name || 'Recruiter Workspace'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              {company?.location} • {company?.industry}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/recruiter/jobs/create"
              className={`px-5 py-3 rounded-xl font-bold text-xs shadow-lg transition-all flex items-center gap-2 ${
                isApproved
                  ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30 hover:scale-[1.02]'
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post New Opening</span>
            </Link>
          </div>
        </div>

        {!isApproved && (
          <div className="mt-6 p-4 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Company registration is pending administrative approval. Once approved by the Placement Officer, you can publish job openings and recruitment drives.
            </span>
          </div>
        )}
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Jobs</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats?.total_jobs || jobs.length}</p>
            <span className="text-[11px] text-blue-600 font-semibold">Active Openings</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Briefcase className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Applicants</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats?.total_applications || 0}</p>
            <span className="text-[11px] text-amber-600 font-semibold">Submitted Applications</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Selected Candidates</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats?.total_selected || 0}</p>
            <span className="text-[11px] text-indigo-600 font-semibold">Qualified Pipeline</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Offers Accepted</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats?.total_offers_accepted || 0}</p>
            <span className="text-[11px] text-emerald-600 font-semibold">Offers Confirmed</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Job Postings Table */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Company Job Openings</h3>
            <p className="text-xs text-slate-500 mt-0.5">Manage job postings, review applicants, and control recruitment pipelines</p>
          </div>
          <Link to="/recruiter/jobs/create" className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">
            <PlusCircle className="w-3.5 h-3.5" /> Post Job
          </Link>
        </div>

        {jobs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
            No job postings created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Job Designation</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">CTC Package</th>
                  <th className="py-3 px-4">Vacancies</th>
                  <th className="py-3 px-4">Applicants</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{job.title}</td>
                    <td className="py-3.5 px-4 text-slate-600">{job.location}</td>
                    <td className="py-3.5 px-4 font-bold text-emerald-600">₹{job.ctc} LPA</td>
                    <td className="py-3.5 px-4 text-slate-600">{job.vacancies}</td>
                    <td className="py-3.5 px-4 font-bold text-blue-600">{job.total_applicants || 0}</td>
                    <td className="py-3.5 px-4">
                      <Badge status={job.status}>{job.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <Link
                        to={`/recruiter/jobs/${job.id}/applicants`}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white font-bold transition-colors"
                      >
                        Applicants
                      </Link>
                      <Link
                        to="/recruiter/pipeline"
                        className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold transition-colors"
                      >
                        Pipeline
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
