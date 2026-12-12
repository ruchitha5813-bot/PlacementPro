import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';

export default function AdminNotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useNotification();
  const load = async () => {
    try { setLoading(true); const response = await api.get('/notifications'); setItems(response.data.data || []); }
    catch { showToast('Could not load administrator notifications.', 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const markAll = async () => { try { await api.put('/notifications/mark-all-read'); await load(); } catch { showToast('Could not mark notifications as read.', 'error'); } };
  const markRead = async id => { try { await api.put(`/notifications/${id}/read`); setItems(current => current.map(item => item.id === id ? { ...item, is_read: 1 } : item)); } catch { showToast('Could not update this notification.', 'error'); } };
  return <section className="space-y-5"><header className="flex items-center justify-between"><div><h1 className="text-2xl font-extrabold text-slate-900">Notifications</h1><p className="mt-1 text-xs text-slate-500">Administrator account alerts and activity updates.</p></div><button onClick={markAll} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"><CheckCheck className="h-4 w-4" /> Mark all read</button></header>{loading ? <p className="py-10 text-center text-sm text-slate-500">Loading notifications…</p> : items.length ? <div className="space-y-3">{items.map(item => <article key={item.id} className={`flex items-start gap-3 rounded-2xl border bg-white p-4 ${item.is_read ? 'border-slate-200' : 'border-blue-200 shadow-sm'}`}><Bell className="mt-0.5 h-4 w-4 text-blue-600" /><div className="min-w-0 flex-1"><p className="font-semibold text-slate-900">{item.title}</p><p className="mt-1 text-sm text-slate-600">{item.message}</p><p className="mt-2 text-xs text-slate-400">{new Date(item.created_at).toLocaleString()}</p></div>{!item.is_read && <button onClick={() => markRead(item.id)} className="text-xs font-semibold text-blue-700">Mark read</button>}</article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No notifications yet.</div>}</section>;
}
