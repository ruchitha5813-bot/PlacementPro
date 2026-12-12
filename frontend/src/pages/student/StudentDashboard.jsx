import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Layers,
  Calendar,
  Award,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  TrendingUp,
  FileText,
  UserCheck
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/Badge';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [offers, setOffers] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStudentData() {
      try {
        const [profRes, appRes, itvRes, offRes, annRes] = await Promise.all([
          api.get('/students/profile'),
          api.get('/students/applications'),
          api.get('/students/interviews'),
          api.get('/students/offers'),
          api.get('/announcements')
        ]);

        if (profRes.data.success) setProfile(profRes.data.data);
        if (appRes.data.success) setApplications(appRes.data.data);
        if (itvRes.data.success) setInterviews(itvRes.data.data);
        if (offRes.data.success) setOffers(offRes.data.data);
        if (annRes.data.success) setAnnouncements(annRes.data.data);
      } catch (err) {
        console.error('Failed to load student dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStudentData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const activeApps = applications.filter(a => ['APPLIED', 'SHORTLISTED', 'IN_PROGRESS'].includes(a.applicationStatus));
  const acceptedOffers = offers.filter(o => o.status === 'ACCEPTED');

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-blue-950 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/60 border border-blue-700/50 text-blue-300 text-xs font-semibold mb-3">
            <UserCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>USN: {profile?.usn || user?.usn} • {profile?.department_code} Department</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {profile?.full_name || user?.fullName || 'Student'}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
            Track your recruitment drive progression, interview schedules, and release offers in real-time.
          </p>

          {/* Profile Completion Meter */}
          <div className="mt-6 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 max-w-md">
            <div className="flex items-center justify-between text-xs font-bold mb-2">
              <span className="text-slate-200">Profile Completion</span>
              <span className="text-blue-300">{Number.isFinite(profile?.completionPercentage) ? `${profile.completionPercentage}%` : '—'}</span>
            </div>
            <div className="w-full bg-slate-700/50 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-400 to-emerald-400 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Number.isFinite(profile?.completionPercentage) ? profile.completionPercentage : 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Applications</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{applications.length}</p>
            <span className="text-[11px] text-blue-600 font-semibold">{activeApps.length} In Progress</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Interviews</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{interviews.length}</p>
            <span className="text-[11px] text-amber-600 font-semibold">Scheduled / Past</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Placement Offers</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{offers.length}</p>
            <span className="text-[11px] text-emerald-600 font-semibold">{acceptedOffers.length} Accepted</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Degree CGPA</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{profile?.academicRecord?.degree_cgpa ?? '—'}</p>
            <span className="text-[11px] text-slate-500 font-semibold">
              {profile?.academicRecord?.active_backlogs === 0 ? 'Zero Backlogs' : `${profile?.academicRecord?.active_backlogs} Backlog`}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Grid: Active Applications & Upcoming Interviews */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Applications Tracker (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-blue-600" />
              My Active Applications
            </h3>
            <Link to="/jobs" className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">
              Browse More Jobs <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {applications.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center">
              <p className="text-sm font-bold text-slate-700">No job applications submitted yet.</p>
              <p className="text-xs text-slate-500 mt-1">Explore available campus openings and apply with your verified resume.</p>
              <Link to="/jobs" className="mt-4 inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
                View Available Jobs
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {applications.slice(0, 4).map((app) => (
                <div key={app.applicationId} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-blue-200 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <img src={app.companyLogo || 'https://via.placeholder.com/40'} alt={app.companyName} className="w-10 h-10 rounded-xl object-cover border border-slate-100" />
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{app.jobTitle}</h4>
                        <p className="text-xs text-slate-500">{app.companyName} • ₹{app.ctc} LPA</p>
                      </div>
                    </div>
                    <Badge status={app.applicationStatus}>{app.applicationStatus.replace('_', ' ')}</Badge>
                  </div>

                  {/* Multi-Round Pipeline Preview */}
                  {app.rounds && app.rounds.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Recruitment Pipeline Stages</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {app.rounds.map((r, i) => (
                          <div key={r.roundId} className="flex items-center gap-1.5">
                            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 ${
                              r.candidateRoundStatus === 'SHORTLISTED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : r.candidateRoundStatus === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : r.candidateRoundStatus === 'ATTENDED' || r.candidateRoundStatus === 'INVITED'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}>
                              <span>R{r.round_number}: {r.roundName}</span>
                              {r.marks_obtained !== null && r.is_published === 1 && (
                                <span className="font-bold text-slate-900">({r.marks_obtained}/{r.max_marks})</span>
                              )}
                            </span>
                            {i < app.rounds.length - 1 && <span className="text-slate-300">→</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                    <span>Applied on: {new Date(app.applied_at).toLocaleDateString()}</span>
                    <Link to="/student/applications" className="font-bold text-blue-600 hover:text-blue-800">
                      View Full Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Scheduled Interviews & Announcements */}
        <div className="space-y-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-500" />
              Scheduled Interviews
            </h3>

            {interviews.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                No active interview schedules right now.
              </div>
            ) : (
              <div className="space-y-3">
                {interviews.slice(0, 3).map((itv) => (
                  <div key={itv.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
                      <span>{itv.companyName}</span>
                      <Badge status={itv.status}>{itv.status}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-blue-600">{itv.roundName}</p>
                    <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                      <p>Date: {itv.scheduled_date} ({itv.start_time} - {itv.end_time})</p>
                      <p>Mode: <span className="font-semibold text-slate-700">{itv.mode}</span></p>
                      {itv.meeting_link && (
                        <a href={itv.meeting_link} target="_blank" rel="noreferrer" className="text-blue-600 font-bold hover:underline block truncate">
                          Join Link: {itv.meeting_link}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Announcements */}
          <div>
            <h3 className="text-base font-extrabold text-slate-900 mb-4">College Notices</h3>
            <div className="space-y-3">
              {announcements.slice(0, 3).map((ann) => (
                <div key={ann.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-900">{ann.title}</p>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{ann.content}</p>
                  <span className="text-[10px] text-slate-400 mt-2 block">
                    {new Date(ann.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
