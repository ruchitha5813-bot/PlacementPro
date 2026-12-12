import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Users,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Download,
  ArrowLeft,
  FileText,
  UserCheck
} from 'lucide-react';
import api, { downloadApiFile } from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function JobApplicantsPage() {
  const { jobId } = useParams();
  const { showToast } = useNotification();
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Reject modal
  const [rejectModal, setRejectModal] = useState({ open: false, appId: null, name: '' });
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadApplicants = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter !== 'ALL') params.status = statusFilter;

      const res = await api.get(`/recruiters/jobs/${jobId}/applicants`, { params });
      if (res.data.success) {
        setApplicants(res.data.data);
      }
    } catch (err) {
      showToast('Failed to load applicants list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplicants();
  }, [jobId, statusFilter]);

  const handleShortlist = async (applicationId, studentName) => {
    try {
      const res = await api.post(`/recruiters/applications/${applicationId}/shortlist`);
      if (res.data.success) {
        showToast(`${studentName} shortlisted and enrolled into Round 1!`, 'success');
        loadApplicants();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to shortlist candidate.', 'error');
    }
  };

  const handleResumeDownload = async (resumeId, resumeTitle) => {
    try {
      await downloadApiFile(`/students/resumes/download/${resumeId}`, resumeTitle || 'resume.pdf');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not download this resume.', 'error');
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectModal.appId) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/recruiters/applications/${rejectModal.appId}/reject`, { reason: rejectReason });
      if (res.data.success) {
        showToast('Candidate marked as rejected.', 'info');
        setRejectModal({ open: false, appId: null, name: '' });
        setRejectReason('');
        loadApplicants();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to reject candidate.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/recruiter/jobs" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-2">
          <ArrowLeft className="w-4 h-4" /> Back to Company Openings
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Applicant Management</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review verified candidate profiles, download resumes, and shortlist into the recruitment pipeline.
            </p>
          </div>
          <Link to="/recruiter/pipeline" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md">
            Go to Selection Pipeline →
          </Link>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search applicants by name, USN, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadApplicants()}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
        >
          <option value="ALL">All Application Statuses</option>
          <option value="APPLIED">Applied (Pending Review)</option>
          <option value="SHORTLISTED">Shortlisted (In Pipeline)</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="SELECTED">Selected</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {/* Applicants Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {applicants.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No applicants found matching current filter parameters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Student Candidate</th>
                  <th className="py-3.5 px-4">USN</th>
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4">Degree CGPA</th>
                  <th className="py-3.5 px-4">Backlogs</th>
                  <th className="py-3.5 px-4">Resume</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {applicants.map((a) => (
                  <tr key={a.applicationId} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{a.full_name}</p>
                      <p className="text-[11px] text-slate-400">{a.email}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-800">{a.usn}</td>
                    <td className="py-3.5 px-4">{a.department_code}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{a.degree_cgpa}</td>
                    <td className="py-3.5 px-4">
                      <span className={a.active_backlogs === 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                        {a.active_backlogs}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {a.resumeId ? (
                        <button
                          type="button"
                          onClick={() => handleResumeDownload(a.resumeId, a.resumeTitle)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold"
                        >
                          <Download className="w-3 h-3" /> Download Resume
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge status={a.applicationStatus}>{a.applicationStatus.replace('_', ' ')}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {a.applicationStatus === 'APPLIED' && (
                        <>
                          <button
                            onClick={() => handleShortlist(a.applicationId, a.full_name)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-sm"
                          >
                            Shortlist
                          </button>
                          <button
                            onClick={() => setRejectModal({ open: true, appId: a.applicationId, name: a.full_name })}
                            className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-[11px]"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModal.open}
        onClose={() => setRejectModal({ open: false, appId: null, name: '' })}
        title={`Reject Candidate – ${rejectModal.name}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Please record a brief evaluation reason for rejecting {rejectModal.name}'s application.
          </p>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Profile does not meet technical criteria..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              onClick={() => setRejectModal({ open: false, appId: null, name: '' })}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              onClick={handleRejectConfirm}
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
            >
              {submitting ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
