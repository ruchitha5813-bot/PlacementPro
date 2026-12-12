import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserRound } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function AdminProfilePage() {
  const { user: sessionUser } = useAuth();
  const [profile, setProfile] = useState(sessionUser);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.get('/auth/me').then(response => { if (active) setProfile(response.data.data); })
      .catch(() => { if (active) setProfile(sessionUser); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <section className="mx-auto max-w-3xl space-y-6"><header><h1 className="text-2xl font-extrabold text-slate-900">Administrator Profile</h1><p className="mt-1 text-xs text-slate-500">Your signed-in administrator account details.</p></header><div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><div className="flex items-center gap-4 border-b border-slate-100 pb-6"><div className="rounded-2xl bg-amber-50 p-4 text-amber-700"><UserRound className="h-7 w-7" /></div><div><p className="text-lg font-bold text-slate-900">{loading ? 'Loading profile…' : profile?.email || 'Administrator'}</p><p className="text-sm text-slate-500">PlacementPro administrator</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Role</p><p className="mt-1 font-semibold">{profile?.role || 'ADMIN'}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Account status</p><p className="mt-1 inline-flex items-center gap-2 font-semibold text-emerald-700"><ShieldCheck className="h-4 w-4" /> Active and authenticated</p></div><div className="rounded-xl bg-slate-50 p-4 sm:col-span-2"><p className="text-xs text-slate-500">Security</p><p className="mt-1 text-sm text-slate-700">Your password is never shown here. Use the sign-out menu to revoke this session.</p></div></div></div></section>;
}
