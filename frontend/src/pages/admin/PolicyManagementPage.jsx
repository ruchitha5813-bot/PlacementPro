import React, { useState, useEffect } from 'react';
import { Sliders, CheckCircle, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';

export default function PolicyManagementPage() {
  const { showToast } = useNotification();
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPolicies = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/policies');
      if (res.data.success) {
        setPolicies(res.data.data);
      }
    } catch (err) {
      showToast('Failed to load placement policies.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolicies();
  }, []);

  const startEdit = (p) => {
    setEditingId(p.id);
    setEditValue(p.policy_value);
  };

  const saveEdit = async (p) => {
    setSaving(true);
    try {
      const res = await api.put(`/admin/policies/${p.id}`, { policyValue: editValue });
      if (res.data.success) {
        showToast('Policy updated successfully.', 'success');
        setEditingId(null);
        loadPolicies();
      }
    } catch (err) {
      showToast('Failed to update policy.', 'error');
    } finally {
      setSaving(false);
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
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Institutional Placement Policies</h2>
        <p className="text-xs text-slate-500 mt-1">
          Configure college placement guidelines, offer retention caps, withdrawal permissions, and profile completion rules.
        </p>
      </div>

      <div className="space-y-4">
        {policies.map((p) => {
          const isEditing = editingId === p.id;
          return (
            <div key={p.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-bold text-slate-900">{p.policy_name}</h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                    {p.policy_key}
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{p.description}</p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-28 px-3 py-1.5 rounded-xl border border-blue-500 text-xs font-bold text-slate-900 focus:outline-none"
                    />
                    <button
                      onClick={() => saveEdit(p)}
                      disabled={saving}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-base font-black text-blue-600 px-3 py-1 bg-blue-50 rounded-xl border border-blue-200">
                      {p.policy_value}
                    </span>
                    <button
                      onClick={() => startEdit(p)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                    >
                      Modify
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
