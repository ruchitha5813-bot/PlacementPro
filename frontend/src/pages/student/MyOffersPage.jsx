import React, { useState, useEffect } from 'react';
import {
  Award,
  Building2,
  Calendar,
  DollarSign,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  FileText
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function MyOffersPage() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [decisionType, setDecisionType] = useState('ACCEPTED'); // or 'DECLINED'
  const [decisionModalOpen, setDecisionModalOpen] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useNotification();

  const loadOffers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/students/offers');
      if (res.data.success) {
        setOffers(res.data.data);
      }
    } catch (err) {
      showToast('Failed to load offers.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const openDecisionModal = (offer, decision) => {
    setSelectedOffer(offer);
    setDecisionType(decision);
    setRemarks('');
    setDecisionModalOpen(true);
  };

  const handleDecisionSubmit = async () => {
    if (!selectedOffer) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/students/offers/${selectedOffer.id}/decision`, {
        decision: decisionType,
        remarks: remarks || `Offer formally ${decisionType.toLowerCase()} via student portal.`
      });
      if (res.data.success) {
        showToast(res.data.message || `Offer successfully ${decisionType.toLowerCase()}!`, 'success');
        setDecisionModalOpen(false);
        loadOffers();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit offer response.', 'error');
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
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Placement Offers</h2>
        <p className="text-xs text-slate-500 mt-1">
          Review formal campus placement offer letters, breakdown packages, and accept or decline before deadlines.
        </p>
      </div>

      {offers.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <p className="text-sm font-bold text-slate-700">No placement offers received yet.</p>
          <p className="text-xs text-slate-500 mt-1">Complete your recruitment rounds to receive verified campus offers.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {offers.map((offer) => {
            const isAccepted = offer.status === 'ACCEPTED';
            const isDeclined = offer.status === 'DECLINED';
            const isIssued = offer.status === 'ISSUED';
            const isExpired = new Date(offer.acceptance_deadline) < new Date();

            let breakdownObj = {};
            try {
              breakdownObj = typeof offer.salary_breakdown === 'string'
                ? JSON.parse(offer.salary_breakdown)
                : offer.salary_breakdown || {};
            } catch {
              breakdownObj = {};
            }

            return (
              <div
                key={offer.id}
                className={`bg-white rounded-3xl p-6 sm:p-8 border shadow-sm flex flex-col justify-between transition-all ${
                  isAccepted ? 'border-emerald-300 ring-2 ring-emerald-500/10' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={offer.companyLogo || 'https://via.placeholder.com/48'}
                        alt={offer.companyName}
                        className="w-12 h-12 rounded-2xl object-cover border border-slate-100 shadow-sm"
                      />
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{offer.designation}</h3>
                        <p className="text-xs text-slate-500">{offer.companyName} • {offer.companyLocation}</p>
                      </div>
                    </div>
                    <Badge status={offer.status}>{offer.status}</Badge>
                  </div>

                  {/* CTC Highlight Box */}
                  <div className="p-4 rounded-2xl bg-gradient-to-tr from-emerald-50 to-teal-50 border border-emerald-200 mb-6 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-emerald-800 tracking-wider block">Total CTC Package</span>
                      <span className="text-2xl font-black text-emerald-600">₹{offer.ctc} LPA</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-600/20">
                      <Award className="w-5 h-5" />
                    </div>
                  </div>

                  {/* Salary Breakdown Pills */}
                  {Object.keys(breakdownObj).length > 0 && (
                    <div className="mb-6">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">Salary Component Breakdown</span>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {Object.entries(breakdownObj).map(([key, val]) => (
                          <div key={key} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] text-slate-400 capitalize block">{key}</span>
                            <span className="font-bold text-slate-800">{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dates & Deadlines */}
                  <div className="space-y-1.5 text-xs text-slate-500 mb-6 border-t border-slate-100 pt-4">
                    <div className="flex justify-between">
                      <span>Offer Release Date:</span>
                      <span className="font-semibold text-slate-700">{new Date(offer.issue_date).toLocaleDateString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Acceptance Deadline:</span>
                      <span className={`font-bold ${isExpired ? 'text-rose-600' : 'text-amber-700'}`}>
                        {new Date(offer.acceptance_deadline).toLocaleDateString()} {isExpired ? '(Expired)' : ''}
                      </span>
                    </div>
                    {offer.decision_timestamp && (
                      <div className="flex justify-between">
                        <span>Decision Timestamp:</span>
                        <span className="font-semibold text-slate-700">{new Date(offer.decision_timestamp).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Offer Action Buttons */}
                <div className="border-t border-slate-100 pt-4">
                  {isIssued && !isExpired ? (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => openDecisionModal(offer, 'ACCEPTED')}
                        className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle className="w-4 h-4" /> Accept Offer
                      </button>

                      <button
                        onClick={() => openDecisionModal(offer, 'DECLINED')}
                        className="py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" /> Decline
                      </button>
                    </div>
                  ) : isAccepted ? (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center flex items-center justify-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span>Offer Formally Accepted</span>
                    </div>
                  ) : isDeclined ? (
                    <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold text-center">
                      Offer Declined
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-center">
                      Acceptance Window Expired
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Decision Confirmation Modal */}
      <Modal
        isOpen={decisionModalOpen}
        onClose={() => setDecisionModalOpen(false)}
        title={`${decisionType === 'ACCEPTED' ? 'Accept' : 'Decline'} Placement Offer – ${selectedOffer?.companyName}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            {decisionType === 'ACCEPTED'
              ? `You are about to accept the campus placement offer for ${selectedOffer?.designation} with an annual CTC of ₹${selectedOffer?.ctc} LPA. Note: College placement policy rules on maximum active offers apply.`
              : `Are you sure you wish to decline this offer from ${selectedOffer?.companyName}? This action cannot be reversed once confirmed.`}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Remarks or Formal Note (optional)</label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Delighted to join the team / Declining due to other commitments..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              onClick={() => setDecisionModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              onClick={handleDecisionSubmit}
              disabled={submitting}
              className={`px-6 py-2 rounded-xl text-white text-xs font-bold shadow-md ${
                decisionType === 'ACCEPTED' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {submitting ? 'Processing Decision...' : `Confirm ${decisionType === 'ACCEPTED' ? 'Acceptance' : 'Decline'}`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
