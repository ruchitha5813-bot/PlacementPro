import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Users, PlusCircle, ExternalLink, Calendar, MapPin, Pencil } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';

export default function ManageJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadJobs() {
      try {
        const res = await api.get('/recruiters/dashboard');
        if (res.data.success) {
          setJobs(res.data.data.jobs || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadJobs();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Manage Company Job Postings</h2>
          <p className="text-xs text-slate-500 mt-1">Review active openings, application volume, and drive pipelines.</p>
        </div>
        <Link
          to="/recruiter/jobs/create"
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" /> Post New Job
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {jobs.map((job) => (
          <div key={job.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <Badge status={job.status}>{job.status}</Badge>
                <span className="text-xs font-bold text-emerald-600">₹{job.ctc} LPA</span>
              </div>

              <h3 className="font-extrabold text-slate-900 text-base mb-1">{job.title}</h3>
              <p className="text-xs text-slate-500 mb-4">{job.location} • {job.employment_type?.replace('_', ' ')}</p>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs text-slate-600 mb-4">
                <div className="flex justify-between">
                  <span>Total Applicants:</span>
                  <span className="font-bold text-blue-600">{job.total_applicants || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shortlisted:</span>
                  <span className="font-bold text-slate-800">{job.shortlisted_count || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span>Deadline:</span>
                  <span className="font-semibold text-amber-700">{new Date(job.application_deadline).toLocaleDateString()}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <Link
                to={`/recruiter/jobs/${job.id}/applicants`}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
              >
                View Applicants ({job.total_applicants || 0}) →
              </Link>
              <Link
                to="/recruiter/pipeline"
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Pipeline
              </Link>
              <Link
                to={`/recruiter/jobs/${job.id}/edit`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
