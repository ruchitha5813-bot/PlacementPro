import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';

const toDateInput = value => value ? String(value).slice(0, 10) : '';
const toTimeInput = value => value ? String(value).slice(0, 5) : '';

export default function DriveManagementPage() {
  const [drives, setDrives] = useState([]);
  const [availableJobs, setAvailableJobs] = useState([]);
  const [newDrive, setNewDrive] = useState({ jobId: '', title: '', driveDate: '', startTime: '', endTime: '', venue: '', instructions: '' });
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const { showToast } = useNotification();

  const load = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/drives');
      const rows = response.data.data || [];
      setDrives(rows);
      const jobsResponse = await api.get('/admin/jobs', { params: { status: 'ALL' } });
      setAvailableJobs((jobsResponse.data.data || []).filter(job => ['PUBLISHED', 'APPROVED'].includes(job.status) && !job.drive_id));
      setDrafts(Object.fromEntries(rows.map(d => [d.id, {
        title: d.title || '', driveDate: toDateInput(d.drive_date), startTime: toTimeInput(d.start_time), endTime: toTimeInput(d.end_time),
        venue: d.venue || '', instructions: d.instructions || '', status: d.status
      }])));
    } catch { showToast('Could not load placement drives.', 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const change = (id, field, value) => setDrafts(current => ({ ...current, [id]: { ...current[id], [field]: value } }));
  const save = async id => {
    try {
      setBusyId(id);
      await api.put(`/admin/drives/${id}`, drafts[id]);
      showToast('Placement drive updated.', 'success');
      await load();
    } catch (error) { showToast(error.response?.data?.message || 'Could not update placement drive.', 'error'); }
    finally { setBusyId(null); }
  };

  const create = async event => {
    event.preventDefault();
    try {
      setBusyId('new');
      await api.post('/admin/drives', newDrive);
      showToast('Placement drive created.', 'success');
      setNewDrive({ jobId: '', title: '', driveDate: '', startTime: '', endTime: '', venue: '', instructions: '' });
      await load();
    } catch (error) { showToast(error.response?.data?.message || 'Could not create placement drive.', 'error'); }
    finally { setBusyId(null); }
  };

  return <section className="space-y-6">
    <header><h1 className="text-2xl font-extrabold text-slate-900">Placement Drives</h1><p className="mt-1 text-xs text-slate-500">Edit campus drive schedule, venue, instructions, and operational status.</p></header>
    <form onSubmit={create} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="text-lg font-bold sm:col-span-2">Create a drive for an approved job</h2>
      <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Job posting<select required value={newDrive.jobId} onChange={e => setNewDrive(v => ({ ...v, jobId: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="">Choose job</option>{availableJobs.map(job => <option key={job.id} value={job.id}>{job.title} · {job.company_name}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Drive title<input required value={newDrive.title} onChange={e => setNewDrive(v => ({ ...v, title: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Date<input type="date" required min={new Date().toISOString().slice(0, 10)} value={newDrive.driveDate} onChange={e => setNewDrive(v => ({ ...v, driveDate: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Start time<input type="time" value={newDrive.startTime} onChange={e => setNewDrive(v => ({ ...v, startTime: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">End time<input type="time" value={newDrive.endTime} onChange={e => setNewDrive(v => ({ ...v, endTime: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Venue<input required value={newDrive.venue} onChange={e => setNewDrive(v => ({ ...v, venue: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Instructions<textarea value={newDrive.instructions} onChange={e => setNewDrive(v => ({ ...v, instructions: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
      <p className="text-xs text-slate-500 sm:col-span-2">The application deadline and eligibility rules are managed on the selected job posting.</p>
      <button disabled={!availableJobs.length || busyId === 'new'} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">Create drive</button>
      {!availableJobs.length && <p className="text-xs text-amber-700 sm:col-span-2">There are no approved jobs without a drive.</p>}
    </form>
    {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading placement drives…</p> : drives.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No placement drives are registered.</div> : <div className="grid gap-5 xl:grid-cols-2">{drives.map(d => {
      const v = drafts[d.id] || {};
      return <form key={d.id} onSubmit={event => { event.preventDefault(); save(d.id); }} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div><p className="text-xs font-semibold text-blue-700">{d.company_name}</p><h2 className="text-lg font-bold text-slate-900">{d.job_title}</h2></div>
        <label className="block text-xs font-semibold text-slate-600">Drive title<input required value={v.title || ''} onChange={e => change(d.id, 'title', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><label className="text-xs font-semibold text-slate-600">Date<input type="date" required value={v.driveDate || ''} onChange={e => change(d.id, 'driveDate', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm" /></label><label className="text-xs font-semibold text-slate-600">Start<input type="time" value={v.startTime || ''} onChange={e => change(d.id, 'startTime', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm" /></label><label className="text-xs font-semibold text-slate-600">End<input type="time" value={v.endTime || ''} onChange={e => change(d.id, 'endTime', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm" /></label></div>
        <label className="block text-xs font-semibold text-slate-600">Venue<input required value={v.venue || ''} onChange={e => change(d.id, 'venue', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="block text-xs font-semibold text-slate-600">Instructions<textarea rows={2} value={v.instructions || ''} onChange={e => change(d.id, 'instructions', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <div className="flex items-center justify-between border-t border-slate-100 pt-3"><label className="text-xs font-semibold text-slate-600">Status<select value={v.status || 'UPCOMING'} onChange={e => change(d.id, 'status', e.target.value)} className="ml-2 rounded-lg border border-slate-200 px-2 py-1.5"><option>UPCOMING</option><option>ONGOING</option><option>COMPLETED</option><option>CANCELLED</option></select></label><button disabled={busyId === d.id} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" /> Save</button></div>
      </form>;
    })}</div>}
  </section>;
}
