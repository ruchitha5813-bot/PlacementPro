import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Layers,
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function MyApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawModal, setWithdrawModal] = useState({ open: false, jobId: null, jobTitle: '' });
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const { showToast } = useNotification();

  const loadApplications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/students/applications');
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      showToast('Failed to load applications.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const handleWithdraw = async () => {
    if (!withdrawModal.jobId) return;
    setWithdrawing(true);
    try {
      const res = await api.post(`/jobs/${withdrawModal.jobId}/withdraw`, { reason: withdrawReason });
      if (res.data.success) {
        showToast('Application withdrawn successfully.', 'info');
        setWithdrawModal({ open: false, jobId: null, jobTitle: '' });
        setWithdrawReason('');
        loadApplications();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to withdraw application.', 'error');
    } finally {
      setWithdrawing(false);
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
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Job Applications & Pipeline</h2>
        <p className="text-xs text-slate-500 mt-1">
          Monitor your recruitment progress across assessment rounds, interview evaluations, and formal offers.
        </p>
      </div>

      {applications.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <p className="text-sm font-bold text-slate-700">No applications submitted yet.</p>
          <Link to="/jobs" className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold">
            Explore Open Jobs
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {applications.map((app) => (
            <div key={app.applicationId} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
              
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-4">
                  <img
                    src={app.companyLogo || 'https://via.placeholder.com/48'}
                    alt={app.companyName}
                    className="w-12 h-12 rounded-2xl object-cover border border-slate-100 shadow-sm"
                  />
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{app.jobTitle}</h3>
                    <p className="text-xs text-slate-500">{app.companyName} • ₹{app.ctc} LPA • {app.location}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Badge status={app.applicationStatus}>{app.applicationStatus.replace('_', ' ')}</Badge>

                  {/* Withdraw application button if not final */}
                  {!['SELECTED', 'REJECTED', 'WITHDRAWN', 'OFFER_ACCEPTED'].includes(app.applicationStatus) && (
                    <button
                      onClick={() => setWithdrawModal({ open: true, jobId: app.jobId, jobTitle: app.jobTitle })}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-500 transition-colors"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>

              {/* Dynamic Multi-Round Visual Pipeline */}
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-600" />
                  Recruitment Round Selection Progress
                </p>

                {app.rounds && app.rounds.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {app.rounds.map((round) => {
                      const isShortlisted = round.candidateRoundStatus === 'SHORTLISTED';
                      const isRejected = round.candidateRoundStatus === 'REJECTED';
                      const isInvited = round.candidateRoundStatus === 'INVITED' || round.candidateRoundStatus === 'ATTENDED';

                      return (
                        <div
                          key={round.roundId}
                          className={`p-4 rounded-2xl border transition-all ${
                            isShortlisted
                              ? 'bg-emerald-50/50 border-emerald-200'
                              : isRejected
                              ? 'bg-rose-50/50 border-rose-200'
                              : isInvited
                              ? 'bg-blue-50/50 border-blue-200 ring-2 ring-blue-500/20'
                              : 'bg-slate-50 border-slate-200 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                              Round {round.round_number}
                            </span>
                            {isShortlisted && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                            {isRejected && <XCircle className="w-4 h-4 text-rose-600" />}
                            {isInvited && <Clock className="w-4 h-4 text-blue-600 animate-pulse" />}
                          </div>

                          <h4 className="font-bold text-xs text-slate-900 mb-1">{round.roundName}</h4>
                          <p className="text-[10px] font-semibold text-slate-500 uppercase">{round.round_type.replace('_', ' ')}</p>

                          {/* Published Marks & Evaluation */}
                          {round.is_published === 1 && round.marks_obtained !== null && (
                            <div className="mt-3 pt-2.5 border-t border-slate-200/60 text-xs">
                              <div className="flex justify-between font-bold">
                                <span>Score:</span>
                                <span className={round.is_qualified ? 'text-emerald-700' : 'text-rose-700'}>
                                  {round.marks_obtained} / {round.max_marks}
                                </span>
                              </div>
                              {round.feedback && (
                                <p className="text-[11px] text-slate-600 italic mt-1 leading-snug">
                                  "{round.feedback}"
                                </p>
                              )}
                            </div>
                          )}

                          <div className="mt-2.5">
                            <Badge status={round.candidateRoundStatus || 'PENDING'}>
                              {round.candidateRoundStatus || 'Upcoming'}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No recruitment rounds published for this placement drive.</p>
                )}
              </div>

              {/* Offer release alert if offered */}
              {app.offerId && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-emerald-950">Campus Placement Offer Extended!</h4>
                      <p className="text-[11px] text-emerald-700">Official package offer released: ₹{app.offeredCtc || app.ctc} LPA</p>
                    </div>
                  </div>
                  <Link
                    to="/student/offers"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 shrink-0"
                  >
                    <span>Review & Accept Offer</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {/* Rejection / Withdrawal notes */}
              {app.rejection_reason && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  <span className="font-bold">Remarks: </span> {app.rejection_reason}
                </div>
              )}

              {app.withdrawal_reason && (
                <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs">
                  <span className="font-bold">Withdrawal Note: </span> {app.withdrawal_reason}
                </div>
              )}

              <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2">
                <span>Application ID: #{app.applicationId}</span>
                <span>Applied on: {new Date(app.applied_at).toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Withdrawal Confirmation Modal */}
      <Modal
        isOpen={withdrawModal.open}
        onClose={() => setWithdrawModal({ open: false, jobId: null, jobTitle: '' })}
        title={`Withdraw Application – ${withdrawModal.jobTitle}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you wish to withdraw your application? This action is irrevocable according to college placement policy guidelines.
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Reason for withdrawal (optional)</label>
            <textarea
              rows={3}
              value={withdrawReason}
              onChange={(e) => setWithdrawReason(e.target.value)}
              placeholder="e.g. Higher studies, accepted another off-campus offer, personal reasons..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              onClick={() => setWithdrawModal({ open: false, jobId: null, jobTitle: '' })}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              onClick={handleWithdraw}
              disabled={withdrawing}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold shadow-md"
            >
              {withdrawing ? 'Withdrawing...' : 'Confirm Withdrawal'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
