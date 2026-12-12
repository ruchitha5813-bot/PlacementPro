import React, { useState, useEffect } from 'react';
import { Building2, Search, CheckCircle, XCircle, ExternalLink, MapPin } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function CompanyApprovalPage() {
  const { showToast } = useNotification();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Review modal
  const [reviewModal, setReviewModal] = useState({ open: false, company: null, targetStatus: 'APPROVED' });
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [companyDetail, setCompanyDetail] = useState(null);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter !== 'ALL') params.status = statusFilter;

      const res = await api.get('/admin/companies', { params });
      if (res.data.success) {
        setCompanies(res.data.data);
      }
    } catch (err) {
      showToast('Failed to load companies list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, [statusFilter]);

  const openReview = (company, targetStatus) => {
    setReviewModal({ open: true, company, targetStatus });
    setRemarks(targetStatus === 'APPROVED' ? 'Verified official campus recruitment partner' : 'Registration rejected');
  };

  const openCompany = async companyId => {
    setCompanyDetail({ loading: true });
    try { const response = await api.get(`/admin/companies/${companyId}`); setCompanyDetail(response.data.data); }
    catch (error) { setCompanyDetail(null); showToast(error.response?.data?.message || 'Could not load company details.', 'error'); }
  };

  const handleReviewSubmit = async () => {
    if (!reviewModal.company) return;
    setSubmitting(true);
    try {
      const res = await api.put(`/admin/companies/${reviewModal.company.id}/review`, {
        status: reviewModal.targetStatus,
        remarks
      });
      if (res.data.success) {
        showToast(`Company registration ${reviewModal.targetStatus.toLowerCase()}!`, 'success');
        setReviewModal({ open: false, company: null, targetStatus: 'APPROVED' });
        loadCompanies();
      }
    } catch (err) {
      showToast('Failed to update company review.', 'error');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Company Registrations & Approvals</h2>
          <p className="text-xs text-slate-500 mt-1">
            Authorize corporate recruiters to publish campus opportunities and host selection rounds.
          </p>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search company by name, industry, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCompanies()}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved Active</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {/* Companies List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {companies.map((c) => (
          <div key={c.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={c.logo || 'https://via.placeholder.com/48'}
                    alt={c.name}
                    className="w-12 h-12 rounded-2xl object-cover border border-slate-100 shadow-sm"
                  />
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm leading-snug">{c.name}</h3>
                    <p className="text-xs text-slate-500">{c.industry}</p>
                  </div>
                </div>
                <Badge status={c.status}>{c.status}</Badge>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 mb-4 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="flex justify-between">
                  <span>Location:</span>
                  <span className="font-bold text-slate-800">{c.location}</span>
                </div>
                <div className="flex justify-between">
                  <span>Official Email:</span>
                  <span className="font-mono text-slate-700 truncate max-w-[150px]">{c.official_email}</span>
                </div>
                <div className="flex justify-between">
                  <span>Active Jobs:</span>
                  <span className="font-bold text-blue-600">{c.total_jobs || 0}</span>
                </div>
              </div>

              {c.description && (
                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-4">{c.description}</p>
              )}

              {c.rejection_reason && (
                <div className="mb-4 p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-[11px]">
                  <strong>Remarks: </strong> {c.rejection_reason}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button onClick={() => openCompany(c.id)} className="mr-auto rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-700">View details</button>
              {c.status !== 'APPROVED' && (
                <button
                  onClick={() => openReview(c, 'APPROVED')}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm"
                >
                  Approve Company
                </button>
              )}

              {c.status !== 'REJECTED' && (
                <button
                  onClick={() => openReview(c, 'REJECTED')}
                  className="px-3.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs"
                >
                  Reject
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Review Modal */}
      <Modal
        isOpen={reviewModal.open}
        onClose={() => setReviewModal({ open: false, company: null, targetStatus: 'APPROVED' })}
        title={`${reviewModal.targetStatus === 'APPROVED' ? 'Approve' : 'Reject'} Company – ${reviewModal.company?.name}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            {reviewModal.targetStatus === 'APPROVED'
              ? `Approving ${reviewModal.company?.name} grants the recruiter permissions to post campus opportunities and conduct recruitment rounds.`
              : `Specify a reason for rejecting ${reviewModal.company?.name}'s campus registration request.`}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Administrative Remarks</label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              onClick={() => setReviewModal({ open: false, company: null, targetStatus: 'APPROVED' })}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              onClick={handleReviewSubmit}
              disabled={submitting}
              className={`px-5 py-2 rounded-xl text-white font-bold text-xs shadow-md ${
                reviewModal.targetStatus === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {submitting ? 'Updating...' : `Confirm ${reviewModal.targetStatus}`}
            </button>
          </div>
        </div>
      </Modal>
      <Modal isOpen={Boolean(companyDetail)} onClose={() => setCompanyDetail(null)} title={companyDetail?.loading ? 'Loading company…' : companyDetail?.name || 'Company details'} maxWidth="max-w-4xl">
        {companyDetail && !companyDetail.loading && <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">{[['Status', companyDetail.status], ['Industry', companyDetail.industry], ['Location', companyDetail.location], ['Official email', companyDetail.official_email], ['Recruiters', companyDetail.recruiters?.length || 0], ['Job postings', companyDetail.jobs?.length || 0]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold">{value || '—'}</p></div>)}</div>
          <div><h4 className="mb-2 font-bold">Associated recruiters</h4>{companyDetail.recruiters?.length ? <div className="space-y-2">{companyDetail.recruiters.map(item => <p key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm">{item.email} · {item.designation} · {item.is_authorized ? 'Authorized' : 'Awaiting authorization'}</p>)}</div> : <p className="text-sm text-slate-500">No recruiters registered.</p>}</div>
          <div><h4 className="mb-2 font-bold">Associated jobs</h4>{companyDetail.jobs?.length ? <div className="space-y-2">{companyDetail.jobs.map(item => <p key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm">{item.title} · {item.status} · {item.ctc} LPA</p>)}</div> : <p className="text-sm text-slate-500">No jobs posted.</p>}</div>
        </div>}
      </Modal>
    </div>
  );
}
