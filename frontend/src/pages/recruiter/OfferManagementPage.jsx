import React, { useState, useEffect } from 'react';
import {
  Award,
  PlusCircle,
  CheckCircle,
  XCircle,
  Clock,
  Send,
  Download,
  AlertTriangle,
  DollarSign
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function OfferManagementPage() {
  const { showToast } = useNotification();
  const [offers, setOffers] = useState([]);
  const [selectedCandidates, setSelectedCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Release offer modal
  const [modalOpen, setModalOpen] = useState(false);
  const [offerForm, setOfferForm] = useState({
    applicationId: '',
    designation: 'Software Development Engineer - I',
    ctc: '',
    baseSalary: '',
    joiningBonus: '',
    esops: '',
    acceptanceDeadline: ''
  });
  const [releasing, setReleasing] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [offerRes, dashRes] = await Promise.all([
        api.get('/offers/company'),
        api.get('/recruiters/dashboard')
      ]);

      if (offerRes.data.success) {
        setOffers(offerRes.data.data);
      }

      // Check candidates ready for offers across company jobs
      if (dashRes.data.success && dashRes.data.data.jobs) {
        const candidateList = [];
        for (const job of dashRes.data.data.jobs) {
          const appRes = await api.get(`/recruiters/jobs/${job.id}/applicants?status=SELECTED`);
          if (appRes.data.success) {
            candidateList.push(...appRes.data.data.map((candidate) => ({
              ...candidate,
              jobTitle: job.title,
              jobCtc: job.ctc
            })));
          }
        }
        setSelectedCandidates(candidateList);
        if (candidateList.length > 0) {
          setOfferForm(prev => ({
            ...prev,
            applicationId: candidateList[0].applicationId,
            ctc: candidateList[0].jobCtc ?? ''
          }));
        }
      }
    } catch (err) {
      showToast('Failed to load offer records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    if (!offerForm.applicationId || !offerForm.ctc) {
      showToast('Please fill all mandatory offer details.', 'error');
      return;
    }

    setReleasing(true);
    try {
      const payload = {
        applicationId: parseInt(offerForm.applicationId, 10),
        designation: offerForm.designation,
        ctc: parseFloat(offerForm.ctc),
        salaryBreakdown: Object.fromEntries([
          ['base', offerForm.baseSalary],
          ['joiningBonus', offerForm.joiningBonus],
          ['esops', offerForm.esops]
        ].filter(([, value]) => value !== '').map(([key, value]) => [key, `${value} LPA`])),
        acceptanceDeadline: offerForm.acceptanceDeadline || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
        status: 'ISSUED'
      };

      const res = await api.post('/offers', payload);
      if (res.data.success) {
        showToast('Campus placement offer released successfully!', 'success');
        setModalOpen(false);
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to release offer.', 'error');
    } finally {
      setReleasing(false);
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
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Offer Management & Acceptance</h2>
          <p className="text-xs text-slate-500 mt-1">
            Extend formal placement offers to finally selected candidates and monitor acceptance in real time.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" /> Release New Offer
        </button>
      </div>

      {/* Offers Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {offers.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No placement offers released yet. Move candidates through the final selection round and click "Release New Offer".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Candidate Student</th>
                  <th className="py-3.5 px-4">USN</th>
                  <th className="py-3.5 px-4">Designation</th>
                  <th className="py-3.5 px-4">Offered CTC</th>
                  <th className="py-3.5 px-4">Issue Date</th>
                  <th className="py-3.5 px-4">Acceptance Window</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Student Response Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {offers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{o.student_name}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">{o.usn}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{o.designation}</td>
                    <td className="py-3.5 px-4 font-black text-emerald-600">₹{o.ctc} LPA</td>
                    <td className="py-3.5 px-4 text-slate-600">{new Date(o.issue_date).toLocaleDateString()}</td>
                    <td className="py-3.5 px-4 font-semibold text-amber-800">
                      {new Date(o.acceptance_deadline).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge status={o.status}>{o.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 italic max-w-xs truncate">
                      {o.decision_remarks || 'Awaiting response'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Release Offer Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Extend Campus Placement Offer"
      >
        <form onSubmit={handleCreateOffer} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Select Finally Selected Candidate *</label>
            <select
              value={offerForm.applicationId}
              required
              onChange={(e) => {
                const candidate = selectedCandidates.find((item) => String(item.applicationId) === e.target.value);
                setOfferForm({
                  ...offerForm,
                  applicationId: e.target.value,
                  ctc: candidate?.jobCtc ?? ''
                });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none"
            >
              <option value="">Choose candidate...</option>
              {selectedCandidates.map((c) => (
                <option key={c.applicationId} value={c.applicationId}>
                  {c.full_name} ({c.usn}) – {c.department_code} (CGPA: {c.degree_cgpa})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Offered Designation *</label>
              <input
                type="text"
                required
                value={offerForm.designation}
                onChange={(e) => setOfferForm({ ...offerForm, designation: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Annual CTC (LPA) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={offerForm.ctc}
                onChange={(e) => setOfferForm({ ...offerForm, ctc: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Base Salary Component (LPA)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 14.0"
                value={offerForm.baseSalary}
                onChange={(e) => setOfferForm({ ...offerForm, baseSalary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Joining Bonus / Perks (LPA)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 2.0"
                value={offerForm.joiningBonus}
                onChange={(e) => setOfferForm({ ...offerForm, joiningBonus: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Student Acceptance Deadline *</label>
              <input
                type="date"
                required
                value={offerForm.acceptanceDeadline}
                onChange={(e) => setOfferForm({ ...offerForm, acceptanceDeadline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={releasing}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs shadow-md"
            >
              {releasing ? 'Releasing Offer...' : 'Release Formal Offer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
