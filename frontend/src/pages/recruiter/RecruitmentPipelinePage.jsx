import React, { useState, useEffect } from 'react';
import {
  Layers,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  ChevronRight,
  Plus,
  Send,
  Download,
  AlertCircle,
  FileCheck
} from 'lucide-react';
import api, { downloadApiFile } from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function RecruitmentPipelinePage() {
  const { showToast } = useNotification();
  const [drives, setDrives] = useState([]);
  const [selectedDriveId, setSelectedDriveId] = useState('');
  const [rounds, setRounds] = useState([]);
  const [selectedRound, setSelectedRound] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Scoring Modal
  const [scoreModal, setScoreModal] = useState({ open: false, candidate: null });
  const [scoreForm, setScoreForm] = useState({
    marksObtained: '',
    technicalScore: '',
    communicationScore: '',
    feedback: '',
    decisionRemarks: '',
    isQualified: true
  });
  const [evaluating, setEvaluating] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Load drives
  useEffect(() => {
    async function loadDrives() {
      try {
        const res = await api.get('/recruiters/dashboard');
        if (res.data.success && res.data.data.drives) {
          setDrives(res.data.data.drives);
          if (res.data.data.drives.length > 0) {
            setSelectedDriveId(res.data.data.drives[0].id);
          }
        }
      } catch (err) {
        showToast('Failed to load placement drives.', 'error');
      } finally {
        setLoading(false);
      }
    }
    loadDrives();
  }, []);

  // Load rounds when drive selected
  const loadRounds = async (driveId) => {
    if (!driveId) return;
    try {
      const res = await api.get(`/rounds/drive/${driveId}`);
      if (res.data.success) {
        setRounds(res.data.data);
        if (res.data.data.length > 0) {
          setSelectedRound(res.data.data[0]);
          loadRoundCandidates(res.data.data[0].id);
        } else {
          setSelectedRound(null);
          setCandidates([]);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (selectedDriveId) loadRounds(selectedDriveId);
  }, [selectedDriveId]);

  const loadRoundCandidates = async (roundId) => {
    try {
      const res = await api.get(`/rounds/${roundId}/candidates`);
      if (res.data.success) {
        setCandidates(res.data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectRound = (round) => {
    setSelectedRound(round);
    loadRoundCandidates(round.id);
  };

  const handleResumeDownload = async (candidate) => {
    try {
      await downloadApiFile(
        `/students/resumes/download/${candidate.resumeId}`,
        candidate.resumeTitle || 'resume.pdf'
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not download this resume.', 'error');
    }
  };

  const openScoreModal = (cand) => {
    setScoreModal({ open: true, candidate: cand });
    setScoreForm({
      marksObtained: cand.marks_obtained !== null ? cand.marks_obtained : '',
      technicalScore: cand.technical_score !== null ? cand.technical_score : '',
      communicationScore: cand.communication_score !== null ? cand.communication_score : '',
      feedback: cand.feedback || '',
      decisionRemarks: cand.decision_remarks || '',
      isQualified: cand.is_qualified !== null ? Boolean(cand.is_qualified) : true
    });
  };

  const handleScoreSubmit = async (e) => {
    e.preventDefault();
    if (!scoreModal.candidate || !selectedRound) return;

    const marks = parseFloat(scoreForm.marksObtained);
    if (isNaN(marks) || marks < 0 || marks > selectedRound.max_marks) {
      showToast(`Marks must be between 0 and ${selectedRound.max_marks}.`, 'error');
      return;
    }

    setEvaluating(true);
    try {
      const res = await api.post(`/rounds/${selectedRound.id}/evaluate`, {
        roundCandidateId: scoreModal.candidate.roundCandidateId,
        applicationId: scoreModal.candidate.applicationId,
        marksObtained: marks,
        technicalScore: scoreForm.technicalScore ? parseFloat(scoreForm.technicalScore) : undefined,
        communicationScore: scoreForm.communicationScore ? parseFloat(scoreForm.communicationScore) : undefined,
        feedback: scoreForm.feedback,
        decisionRemarks: scoreForm.decisionRemarks,
        isQualified: scoreForm.isQualified
      });

      if (res.data.success) {
        showToast('Candidate evaluation saved successfully.', 'success');
        setScoreModal({ open: false, candidate: null });
        loadRoundCandidates(selectedRound.id);
        loadRounds(selectedDriveId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to record candidate score.', 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const handlePublishResults = async () => {
    if (!selectedRound) return;
    setPublishing(true);
    try {
      const res = await api.post(`/rounds/${selectedRound.id}/publish-results`);
      if (res.data.success) {
        showToast(res.data.message || 'Results published and candidates progressed!', 'success');
        loadRounds(selectedDriveId);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to publish results.', 'error');
    } finally {
      setPublishing(false);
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
      {/* Header & Drive Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Recruitment Selection Pipeline</h2>
          <p className="text-xs text-slate-500 mt-1">
            Dynamic, multi-round candidate progression engine with transactional integrity.
          </p>
        </div>

        {drives.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Active Drive:</span>
            <select
              value={selectedDriveId}
              onChange={(e) => setSelectedDriveId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-none"
            >
              {drives.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.job_title})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Sequential Round Cards Pipeline */}
      {rounds.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <p className="text-sm font-bold text-slate-700">No recruitment rounds configured for this placement drive.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {rounds.map((round) => {
            const isSelected = selectedRound?.id === round.id;
            return (
              <div
                key={round.id}
                onClick={() => handleSelectRound(round)}
                className={`p-5 rounded-3xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xl shadow-blue-600/20 border-blue-600 scale-[1.02]'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-blue-300 hover:shadow-md'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-blue-800 text-blue-200' : 'bg-slate-100 text-slate-500'
                  }`}>
                    Stage {round.round_number}
                  </span>
                  <Badge status={round.is_completed ? 'APPROVED' : round.is_active ? 'ACTIVE' : 'PENDING'}>
                    {round.is_completed ? 'Completed' : round.is_active ? 'In Progress' : 'Pending'}
                  </Badge>
                </div>

                <h4 className="font-bold text-sm leading-snug mb-1">{round.name}</h4>
                <p className={`text-[11px] mb-4 ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                  Type: {round.round_type.replace('_', ' ')}
                </p>

                <div className={`pt-3 border-t text-xs flex justify-between ${
                  isSelected ? 'border-blue-500/50 text-blue-100' : 'border-slate-100 text-slate-500'
                }`}>
                  <span>Candidates: <strong className={isSelected ? 'text-white' : 'text-slate-900'}>{round.total_candidates || 0}</strong></span>
                  <span>Qualifying: <strong className={isSelected ? 'text-white' : 'text-slate-900'}>{round.qualifying_marks}/{round.max_marks}</strong></span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Round Candidate Management */}
      {selectedRound && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-black uppercase tracking-wider text-blue-600">
                  Round {selectedRound.round_number}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900">{selectedRound.name}</h3>
              </div>
              <p className="text-xs text-slate-500">
                Max Marks: <strong className="text-slate-800">{selectedRound.max_marks}</strong> • 
                Qualifying: <strong className="text-slate-800">{selectedRound.qualifying_marks}</strong> • 
                Venue / Link: <strong className="text-slate-800">{selectedRound.venue_or_link || 'Scheduled per candidate'}</strong>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handlePublishResults}
                disabled={publishing || candidates.length === 0}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center gap-2"
              >
                <FileCheck className="w-4 h-4" />
                <span>{publishing ? 'Publishing...' : 'Publish Results & Advance'}</span>
              </button>
            </div>
          </div>

          {/* Candidates in Round Table */}
          {candidates.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No candidates currently enrolled in this round. Shortlist candidates from the applicants pool to invite them.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Candidate</th>
                    <th className="py-3 px-4">USN</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Marks Obtained</th>
                    <th className="py-3 px-4">Qualified?</th>
                    <th className="py-3 px-4">Interviewer Feedback</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {candidates.map((c) => (
                    <tr key={c.roundCandidateId} className="hover:bg-slate-50/50">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{c.full_name}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">{c.usn}</td>
                      <td className="py-3.5 px-4">{c.department_code}</td>
                      <td className="py-3.5 px-4 font-extrabold text-slate-900">
                        {c.marks_obtained !== null ? `${c.marks_obtained} / ${selectedRound.max_marks}` : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        {c.is_qualified !== null ? (
                          c.is_qualified ? (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Yes
                            </span>
                          ) : (
                            <span className="text-rose-700 font-bold flex items-center gap-1">
                              <XCircle className="w-4 h-4 text-rose-600" /> No
                            </span>
                          )
                        ) : (
                          <span className="text-slate-400">Unevaluated</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs truncate text-slate-600 italic">
                        {c.feedback || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge status={c.roundCandidateStatus}>{c.roundCandidateStatus}</Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        {c.resumeId && (
                          <button
                            type="button"
                            onClick={() => handleResumeDownload(c)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 inline-block"
                            title="Download Resume"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openScoreModal(c)}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white font-bold text-[11px] transition-colors"
                        >
                          Score & Evaluate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Candidate Evaluation Modal */}
      <Modal
        isOpen={scoreModal.open}
        onClose={() => setScoreModal({ open: false, candidate: null })}
        title={`Evaluate Candidate – ${scoreModal.candidate?.full_name}`}
      >
        <form onSubmit={handleScoreSubmit} className="space-y-4">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-slate-900">{scoreModal.candidate?.full_name}</span>
              <p className="text-slate-500 font-mono">{scoreModal.candidate?.usn} • {scoreModal.candidate?.department_code}</p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block uppercase font-bold">Round Limits</span>
              <span className="font-bold text-slate-800">Pass: {selectedRound?.qualifying_marks} / Max: {selectedRound?.max_marks}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Marks Obtained *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={selectedRound?.max_marks}
                required
                value={scoreForm.marksObtained}
                onChange={(e) => setScoreForm({ ...scoreForm, marksObtained: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Technical Score (100)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={scoreForm.technicalScore}
                onChange={(e) => setScoreForm({ ...scoreForm, technicalScore: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Communication Score</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={scoreForm.communicationScore}
                onChange={(e) => setScoreForm({ ...scoreForm, communicationScore: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Qualifying Status *</label>
            <div className="flex gap-4 text-xs font-semibold">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={scoreForm.isQualified === true}
                  onChange={() => setScoreForm({ ...scoreForm, isQualified: true })}
                />
                <span className="text-emerald-700">Qualified (Pass & Advance)</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={scoreForm.isQualified === false}
                  onChange={() => setScoreForm({ ...scoreForm, isQualified: false })}
                />
                <span className="text-rose-700">Not Qualified (Eliminate)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Interviewer Feedback</label>
            <textarea
              rows={2}
              value={scoreForm.feedback}
              onChange={(e) => setScoreForm({ ...scoreForm, feedback: e.target.value })}
              placeholder="Candidate's technical depth, problem-solving, code cleanliness..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Internal Decision Remarks</label>
            <input
              type="text"
              value={scoreForm.decisionRemarks}
              onChange={(e) => setScoreForm({ ...scoreForm, decisionRemarks: e.target.value })}
              placeholder="e.g. Strong hire for Backend / Recommended for leadership round"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setScoreModal({ open: false, candidate: null })}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={evaluating}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs shadow-md"
            >
              {evaluating ? 'Saving...' : 'Save Evaluation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
