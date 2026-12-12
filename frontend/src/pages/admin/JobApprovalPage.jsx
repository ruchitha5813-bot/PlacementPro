import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, XCircle } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';
import { useNotification } from '../../context/NotificationContext';

export default function JobApprovalPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('PENDING_APPROVAL');
  const [busyId, setBusyId] = useState(null);
  const { showToast } = useNotification();

  const load = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/jobs', { params: { status } });
      setJobs(response.data.data || []);
    } catch {
      showToast('Could not load job postings awaiting review.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [status]);

  const review = async (job, decision) => {
    let remarks = '';
    if (decision === 'REJECT') {
      remarks = window.prompt(`Give ${job.company_name} a reason for rejecting “${job.title}”:`, '') ?? null;
      if (remarks === null) return;
      if (!remarks.trim()) {
        showToast('Add a reason before rejecting this job.', 'error');
        return;
      }
    } else if (!window.confirm(`Approve and publish “${job.title}” for ${job.company_name}?`)) return;
    try {
      setBusyId(job.id);
      await api.put(`/admin/jobs/${job.id}/review`, { decision, remarks });
      showToast(decision === 'APPROVE' ? 'Job approved and published.' : 'Job returned to recruiter drafts.', 'success');
      await load();
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not update this job review.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const visibleJobs = jobs.filter(job => `${job.title} ${job.company_name} ${job.recruiter_email}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900">Job Posting Approvals</h1>
        <p className="mt-1 text-xs text-slate-500">Review job details before they become visible to students.</p>
      </header>
      <div className="relative rounded-2xl border border-slate-200 bg-white p-4">
        <Search className="absolute left-7 top-7 h-4 w-4 text-slate-400" />
        <input aria-label="Search pending jobs" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search title, company, or recruiter" className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm" />
        <select aria-label="Filter jobs by review status" value={status} onChange={event => setStatus(event.target.value)} className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:mt-0 sm:ml-3 sm:w-auto">
          <option value="PENDING_APPROVAL">Pending review</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="ALL">All job postings</option>
        </select>
      </div>
      {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading job postings…</p> : visibleJobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No job postings match this filter.</div>
      ) : <div className="grid gap-4 lg:grid-cols-2">
        {visibleJobs.map(job => <article key={job.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-blue-700">{job.company_name}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{job.title}</h2><p className="text-xs text-slate-500">{job.location} · {job.employment_type?.replaceAll('_', ' ')}</p></div><Badge status={job.review_status || job.status}>{(job.review_status || job.status)?.replaceAll('_', ' ')}</Badge></div>
          <p className="line-clamp-4 whitespace-pre-line text-sm text-slate-600">{job.description}</p>
          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs"><div><dt className="text-slate-500">Recruiter</dt><dd className="font-semibold text-slate-800">{job.recruiter_email}</dd></div><div><dt className="text-slate-500">CTC</dt><dd className="font-semibold text-slate-800">{job.ctc} LPA</dd></div><div><dt className="text-slate-500">Deadline</dt><dd className="font-semibold text-slate-800">{new Date(job.application_deadline).toLocaleDateString()}</dd></div><div><dt className="text-slate-500">Vacancies</dt><dd className="font-semibold text-slate-800">{job.vacancies}</dd></div></dl>
          <dl className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 p-3 text-xs"><div><dt className="text-slate-500">Minimum CGPA</dt><dd>{job.min_cgpa ?? 'Not specified'}</dd></div><div><dt className="text-slate-500">Max active backlogs</dt><dd>{job.max_active_backlogs ?? 'Not specified'}</dd></div><div><dt className="text-slate-500">Max past backlogs</dt><dd>{job.max_history_backlogs ?? 'Not specified'}</dd></div><div><dt className="text-slate-500">Minimum 10th / 12th</dt><dd>{job.min_tenth_percentage ?? '—'}% / {job.min_twelfth_percentage ?? '—'}%</dd></div></dl>
          {job.status === 'PENDING_APPROVAL' && <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button disabled={busyId === job.id} onClick={() => review(job, 'REJECT')} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50"><XCircle className="h-4 w-4" /> Reject with note</button><button disabled={busyId === job.id} onClick={() => review(job, 'APPROVE')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><CheckCircle2 className="h-4 w-4" /> Approve & publish</button></div>}
        </article>)}
      </div>}
    </section>
  );
}
