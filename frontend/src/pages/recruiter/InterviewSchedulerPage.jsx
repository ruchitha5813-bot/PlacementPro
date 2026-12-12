import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Video,
  User,
  PlusCircle,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function InterviewSchedulerPage() {
  const { showToast } = useNotification();
  const [drives, setDrives] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Scheduling Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({
    roundId: '',
    applicationId: '',
    interviewerId: '',
    scheduledDate: '',
    startTime: '10:00',
    endTime: '11:00',
    mode: 'ONLINE',
    meetingLink: 'https://meet.google.com/xyz-placement',
    venue: '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [dashRes, itvRes] = await Promise.all([
        api.get('/recruiters/dashboard'),
        api.get('/recruiters/interviewers')
      ]);

      if (dashRes.data.success) {
        setDrives(dashRes.data.data.drives || []);
        // Load candidates from the first drive's active round
        if (dashRes.data.data.drives?.length > 0) {
          const driveId = dashRes.data.data.drives[0].id;
          const roundsRes = await api.get(`/rounds/drive/${driveId}`);
          if (roundsRes.data.success && roundsRes.data.data.length > 0) {
            const firstRound = roundsRes.data.data[0];
            setSchedForm(prev => ({ ...prev, roundId: firstRound.id }));
            const candRes = await api.get(`/rounds/${firstRound.id}/candidates`);
            if (candRes.data.success) setCandidates(candRes.data.data);
            const itvScheduleRes = await api.get(`/interviews/round/${firstRound.id}`);
            if (itvScheduleRes.data.success) setInterviews(itvScheduleRes.data.data);
          }
        }
      }

      if (itvRes.data.success) {
        setInterviewers(itvRes.data.data);
        if (itvRes.data.data.length > 0) {
          setSchedForm(prev => ({ ...prev, interviewerId: itvRes.data.data[0].id }));
        }
      }
    } catch (err) {
      showToast('Failed to load interview records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    if (!schedForm.applicationId || !schedForm.roundId) {
      showToast('Please select candidate and round.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/interviews/schedule', {
        ...schedForm,
        roundId: parseInt(schedForm.roundId, 10),
        applicationId: parseInt(schedForm.applicationId, 10),
        interviewerId: schedForm.interviewerId ? parseInt(schedForm.interviewerId, 10) : undefined
      });

      if (res.data.success) {
        showToast('Interview scheduled! Conflict check passed.', 'success');
        setModalOpen(false);
        // Refresh interviews
        const itvScheduleRes = await api.get(`/interviews/round/${schedForm.roundId}`);
        if (itvScheduleRes.data.success) setInterviews(itvScheduleRes.data.data);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to schedule interview.', 'error');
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Interview Scheduling & Panel</h2>
          <p className="text-xs text-slate-500 mt-1">
            Allocate candidate interviews, prevent interviewer schedule collisions, and manage attendance.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" /> Schedule Interview
        </button>
      </div>

      {/* Interviews Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {interviews.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No interview schedules created yet. Click "Schedule Interview" to book candidate slots.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Candidate</th>
                  <th className="py-3.5 px-4">USN</th>
                  <th className="py-3.5 px-4">Date & Time</th>
                  <th className="py-3.5 px-4">Interviewer Panel</th>
                  <th className="py-3.5 px-4">Mode / Venue</th>
                  <th className="py-3.5 px-4">Attendance</th>
                  <th className="py-3.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {interviews.map((itv) => (
                  <tr key={itv.id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{itv.student_name}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">{itv.usn}</td>
                    <td className="py-3.5 px-4 text-slate-800">
                      <span className="font-bold">{itv.scheduled_date}</span> ({itv.start_time} - {itv.end_time})
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {itv.interviewer_name ? `${itv.interviewer_name} (${itv.interviewer_designation || 'Panel'})` : 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4">
                      {itv.mode === 'ONLINE' ? (
                        <a href={itv.meeting_link} target="_blank" rel="noreferrer" className="text-blue-600 font-bold hover:underline">
                          Online Meet Link
                        </a>
                      ) : (
                        <span>{itv.venue || 'Placement Office'}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge status={itv.attendance === 'PRESENT' ? 'APPROVED' : itv.attendance === 'ABSENT' ? 'REJECTED' : 'PENDING'}>
                        {itv.attendance}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge status={itv.status}>{itv.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Schedule Interview Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Candidate Interview"
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Select Candidate *</label>
            <select
              value={schedForm.applicationId}
              required
              onChange={(e) => setSchedForm({ ...schedForm, applicationId: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none"
            >
              <option value="">Choose candidate...</option>
              {candidates.map((c) => (
                <option key={c.applicationId} value={c.applicationId}>
                  {c.full_name} ({c.usn}) – {c.department_code}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Assign Interviewer *</label>
            <select
              value={schedForm.interviewerId}
              onChange={(e) => setSchedForm({ ...schedForm, interviewerId: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none"
            >
              <option value="">Select interviewer panel...</option>
              {interviewers.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.designation || 'Interviewer'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Interview Date *</label>
              <input
                type="date"
                required
                value={schedForm.scheduledDate}
                onChange={(e) => setSchedForm({ ...schedForm, scheduledDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Start Time *</label>
              <input
                type="time"
                required
                value={schedForm.startTime}
                onChange={(e) => setSchedForm({ ...schedForm, startTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">End Time *</label>
              <input
                type="time"
                required
                value={schedForm.endTime}
                onChange={(e) => setSchedForm({ ...schedForm, endTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Mode *</label>
            <select
              value={schedForm.mode}
              onChange={(e) => setSchedForm({ ...schedForm, mode: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none"
            >
              <option value="ONLINE">Virtual / Online Meeting</option>
              <option value="OFFLINE">In-Person / Campus Venue</option>
            </select>
          </div>

          {schedForm.mode === 'ONLINE' ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Meeting Link</label>
              <input
                type="url"
                value={schedForm.meetingLink}
                onChange={(e) => setSchedForm({ ...schedForm, meetingLink: e.target.value })}
                placeholder="https://meet.google.com/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Physical Location / Room</label>
              <input
                type="text"
                value={schedForm.venue}
                onChange={(e) => setSchedForm({ ...schedForm, venue: e.target.value })}
                placeholder="Placement Office Room 204"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          )}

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
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs shadow-md"
            >
              {submitting ? 'Checking Conflict & Scheduling...' : 'Schedule Interview'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
