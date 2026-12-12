import React, { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Eye, Layers } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';
import { useNotification } from '../../context/NotificationContext';

export default function ApplicationManagementPage({ pipeline = false }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const { showToast } = useNotification();

  const load = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/applications', { params: { search, status, page, limit: 20 } });
      setRows(response.data.data || []);
      setPages(Math.max(1, response.data.pagination?.pages || 1));
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not load applications.', 'error');
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [status, page]);

  const openDetail = async id => {
    setDetailLoading(true);
    setDetail({ loading: true });
    try {
      const response = await api.get(`/admin/applications/${id}`);
      setDetail(response.data.data);
    } catch (error) {
      setDetail(null);
      showToast(error.response?.data?.message || 'Could not load application details.', 'error');
    } finally { setDetailLoading(false); }
  };

  const statusOptions = ['ALL', 'APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'IN_PROGRESS', 'SELECTED', 'REJECTED', 'OFFERED', 'OFFER_ACCEPTED', 'OFFER_DECLINED'];
  return <section className="space-y-5">
    <header className="flex items-start gap-3"><div className="rounded-xl bg-blue-50 p-3 text-blue-700"><Layers className="h-5 w-5" /></div><div><h1 className="text-2xl font-extrabold text-slate-900">{pipeline ? 'Selection Pipeline' : 'Application Management'}</h1><p className="mt-1 text-xs text-slate-500">Live applications, round progress, interview results, and offers.</p></div></header>
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
      <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input aria-label="Search applications" className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm" value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => event.key === 'Enter' && (setPage(1), load())} placeholder="Search student, USN, company, or job" /></div>
      <select aria-label="Filter application status" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" value={status} onChange={event => { setPage(1); setStatus(event.target.value); }}>
        {statusOptions.map(option => <option key={option} value={option}>{option === 'ALL' ? 'All statuses' : option.replaceAll('_', ' ')}</option>)}
      </select>
      <button onClick={() => { setPage(1); load(); }} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">Search</button>
    </div>
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="p-4">Student</th><th className="p-4">Job / Company</th><th className="p-4">Current round</th><th className="p-4">Status</th><th className="p-4">Applied</th><th className="p-4">Details</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.application_id} className="hover:bg-slate-50"><td className="p-4"><div className="font-semibold text-slate-900">{row.student_name}</div><div className="text-xs text-slate-500">{row.usn} · {row.student_email}</div></td><td className="p-4"><div className="font-semibold">{row.job_title}</div><div className="text-xs text-slate-500">{row.company_name}</div></td><td className="p-4 text-xs">{row.round_name ? `${row.round_number}. ${row.round_name}` : 'Not started'}</td><td className="p-4"><Badge status={row.status}>{row.status?.replaceAll('_', ' ')}</Badge></td><td className="p-4 text-xs text-slate-600">{new Date(row.applied_at).toLocaleDateString()}</td><td className="p-4"><button onClick={() => openDetail(row.application_id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold"><Eye className="h-3.5 w-3.5" /> View</button></td></tr>)}</tbody></table></div>
      {!loading && rows.length === 0 && <p className="p-10 text-center text-sm text-slate-500">No applications match these filters.</p>}
      {loading && <p className="p-10 text-center text-sm text-slate-500">Loading applications…</p>}
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500"><span>Page {page} of {pages}</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage(value => value - 1)} className="rounded-lg border p-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button><button disabled={page >= pages} onClick={() => setPage(value => value + 1)} className="rounded-lg border p-2 disabled:opacity-40" aria-label="Next page"><ChevronRight className="h-4 w-4" /></button></div></div>
    </div>
    <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.loading || detailLoading ? 'Loading application…' : `Application #${detail?.id}`} maxWidth="max-w-4xl">
      {detail && !detail.loading && <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Student</p><p className="font-semibold">{detail.student_name} ({detail.usn})</p><p className="text-xs text-slate-600">{detail.student_email}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Opportunity</p><p className="font-semibold">{detail.job_title}</p><p className="text-xs text-slate-600">{detail.company_name}</p></div></div>
        <div><h3 className="mb-2 font-bold">Round results</h3>{detail.rounds?.length ? <div className="space-y-2">{detail.rounds.map(round => <div key={round.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"><span>{round.round_number}. {round.name}</span><span className="text-xs text-slate-500">{round.candidate_status || 'Not reached'}{round.is_published && round.marks_obtained !== null ? ` · ${round.marks_obtained} marks · ${round.is_qualified ? 'Passed' : 'Not passed'}` : ''}</span></div>)}</div> : <p className="text-sm text-slate-500">No selection rounds configured.</p>}</div>
        <div><h3 className="mb-2 font-bold">Interviews and offers</h3><div className="space-y-2">{detail.interviews?.map(item => <p key={item.id} className="rounded-xl bg-slate-50 p-3 text-sm">{item.round_name} · {item.scheduled_date} {item.start_time} · {item.status}</p>)}{detail.offers?.map(item => <p key={item.id} className="rounded-xl bg-emerald-50 p-3 text-sm">Offer · {item.designation} · {item.ctc} LPA · {item.status}</p>)}{!detail.interviews?.length && !detail.offers?.length && <p className="text-sm text-slate-500">No interviews or offers recorded.</p>}</div></div>
      </div>}
    </Modal>
  </section>;
}
