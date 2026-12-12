import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, ShieldOff, UserRoundCheck, UserRoundX } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';
import { useNotification } from '../../context/NotificationContext';
import Modal from '../../components/Modal';

export default function RecruiterManagementPage() {
  const [recruiters, setRecruiters] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [detail, setDetail] = useState(null);
  const { showToast } = useNotification();

  const load = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/recruiters', { params: { search, status } });
      setRecruiters(response.data.data || []);
    } catch {
      showToast('Could not load recruiter accounts.', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [status]);

  const update = async (recruiter, key, value) => {
    try {
      setBusyId(recruiter.id);
      await api.put(`/admin/recruiters/${recruiter.id}/access`, { [key]: value });
      showToast('Recruiter access updated.', 'success');
      await load();
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not update recruiter access.', 'error');
    } finally { setBusyId(null); }
  };

  const openDetails = async recruiterId => {
    setDetail({ loading: true });
    try { const response = await api.get(`/admin/recruiters/${recruiterId}`); setDetail(response.data.data); }
    catch (error) { setDetail(null); showToast(error.response?.data?.message || 'Could not load recruiter activity.', 'error'); }
  };

  const filtered = recruiters.filter(r => `${r.email} ${r.company_name} ${r.designation}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="space-y-6">
    <header><h1 className="text-2xl font-extrabold text-slate-900">Recruiter Access</h1><p className="mt-1 text-xs text-slate-500">Authorize recruiter profiles and suspend or restore account access.</p></header>
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
      <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input aria-label="Search recruiter accounts" className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search email, company, or title" /></div>
      <select aria-label="Filter recruiter access" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" value={status} onChange={event => setStatus(event.target.value)}><option value="ALL">All recruiters</option><option value="ACTIVE">Active and authorized</option><option value="SUSPENDED">Suspended</option><option value="UNAUTHORIZED">Unauthorized</option></select>
    </div>
    {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading recruiters…</p> : <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Recruiter</th><th className="p-4">Company</th><th className="p-4">Company status</th><th className="p-4">Account</th><th className="p-4">Authorization</th><th className="p-4">Details and actions</th></tr></thead><tbody className="divide-y divide-slate-100">{filtered.map(r => <tr key={r.id}><td className="p-4"><div className="font-semibold text-slate-900">{r.email}</div><div className="text-xs text-slate-500">{r.designation}</div></td><td className="p-4">{r.company_name}</td><td className="p-4"><Badge status={r.company_status}>{r.company_status}</Badge></td><td className="p-4"><Badge status={r.is_active ? 'ACTIVE' : 'SUSPENDED'}>{r.is_active ? 'Active' : 'Suspended'}</Badge></td><td className="p-4"><Badge status={r.is_authorized ? 'APPROVED' : 'REJECTED'}>{r.is_authorized ? 'Authorized' : 'Disabled'}</Badge></td><td className="p-4"><div className="flex flex-wrap gap-2"><button onClick={() => openDetails(r.id)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">View</button><button disabled={busyId === r.id} onClick={() => update(r, 'isActive', !Boolean(r.is_active))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs disabled:opacity-50">{r.is_active ? <UserRoundX className="h-3.5 w-3.5" /> : <UserRoundCheck className="h-3.5 w-3.5" />}{r.is_active ? 'Suspend' : 'Restore'}</button><button disabled={busyId === r.id} onClick={() => update(r, 'isAuthorized', !Boolean(r.is_authorized))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs disabled:opacity-50">{r.is_authorized ? <ShieldOff className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}{r.is_authorized ? 'Disable authorization' : 'Authorize'}</button></div></td></tr>)}</tbody></table>{filtered.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No matching recruiter accounts.</p>}</div></div>}
    <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.loading ? 'Loading recruiter…' : detail?.email || 'Recruiter activity'} maxWidth="max-w-4xl">
      {detail && !detail.loading && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-3">{[['Company', detail.company_name], ['Company status', detail.company_status], ['Designation', detail.designation], ['Account', detail.is_active ? 'Active' : 'Suspended'], ['Authorization', detail.is_authorized ? 'Authorized' : 'Disabled']].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold">{value}</p></div>)}</div><div><h3 className="mb-2 font-bold">Job postings</h3>{detail.jobs?.length ? detail.jobs.map(job => <p key={job.id} className="mb-2 rounded-lg border border-slate-200 p-3 text-sm">{job.title} · {job.status} · {job.ctc} LPA</p>) : <p className="text-sm text-slate-500">No job postings.</p>}</div><div><h3 className="mb-2 font-bold">Recent activity</h3>{detail.activity?.length ? detail.activity.map((activity, index) => <p key={`${activity.action}-${index}`} className="mb-2 rounded-lg bg-slate-50 p-3 text-sm">{activity.action.replaceAll('_', ' ')} · {new Date(activity.created_at).toLocaleString()}</p>) : <p className="text-sm text-slate-500">No audit activity recorded.</p>}</div></div>}
    </Modal>
  </section>;
}
