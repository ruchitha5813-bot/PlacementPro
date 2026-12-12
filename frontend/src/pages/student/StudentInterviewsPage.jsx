import React, { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, Video, User, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';

export default function StudentInterviewsPage() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadInterviews() {
      try {
        const res = await api.get('/students/interviews');
        if (res.data.success) {
          setInterviews(res.data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadInterviews();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Interview Schedules</h2>
        <p className="text-xs text-slate-500 mt-1">
          Review upcoming and historical interview appointments, assigned panels, and join virtual rooms.
        </p>
      </div>

      {interviews.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">No interview appointments found.</p>
          <p className="text-xs text-slate-400 mt-1">Interviews will appear here once scheduled by recruiters for upcoming rounds.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {interviews.map((itv) => (
            <div key={itv.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-900">{itv.companyName}</span>
                  <Badge status={itv.status}>{itv.status}</Badge>
                </div>

                <h3 className="text-base font-extrabold text-blue-600 mb-1">{itv.roundName}</h3>
                <p className="text-xs font-semibold text-slate-500 mb-4">{itv.jobTitle}</p>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span className="font-semibold text-slate-800">{itv.scheduled_date}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>{itv.start_time} - {itv.end_time}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {itv.mode === 'ONLINE' ? (
                      <Video className="w-4 h-4 text-blue-500" />
                    ) : (
                      <MapPin className="w-4 h-4 text-amber-500" />
                    )}
                    <span>Mode: <strong className="text-slate-800">{itv.mode}</strong></span>
                  </div>

                  {itv.interviewerName && (
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Interviewer: <strong>{itv.interviewerName}</strong> ({itv.interviewerDesignation || 'Evaluator'})</span>
                    </div>
                  )}

                  {itv.venue && (
                    <div className="pt-1 text-[11px] text-slate-500">
                      <strong>Venue:</strong> {itv.venue}
                    </div>
                  )}

                  {itv.meeting_link && (
                    <div className="pt-2">
                      <a
                        href={itv.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition-all"
                      >
                        <Video className="w-3.5 h-3.5" /> Join Virtual Meeting Room
                      </a>
                    </div>
                  )}
                </div>

                {itv.notes && (
                  <p className="text-[11px] text-slate-500 mt-3 italic">
                    Note: "{itv.notes}"
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-400">Attendance:</span>
                <Badge status={itv.attendance === 'PRESENT' ? 'APPROVED' : itv.attendance === 'ABSENT' ? 'REJECTED' : 'PENDING'}>
                  {itv.attendance}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
