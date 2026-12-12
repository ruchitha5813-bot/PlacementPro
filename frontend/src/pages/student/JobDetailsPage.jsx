import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  MapPin,
  Briefcase,
  DollarSign,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  ArrowLeft,
  Send,
  Layers
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';

export default function JobDetailsPage() {
  const { id } = useParams();
  const { user, role } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [eligibilityData, setEligibilityData] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    async function loadJobDetails() {
      try {
        const [jobRes, eligRes] = await Promise.all([
          api.get(`/jobs/${id}`),
          role === 'STUDENT' ? api.get(`/jobs/${id}/check-eligibility`) : Promise.resolve({ data: { success: false } })
        ]);

        if (jobRes.data.success) {
          setJob(jobRes.data.data);
        }

        if (eligRes.data && eligRes.data.success) {
          setEligibilityData(eligRes.data.data);
        }

        if (role === 'STUDENT') {
          const profRes = await api.get('/students/profile');
          if (profRes.data.success && profRes.data.data.resumes) {
            setResumes(profRes.data.data.resumes);
            const primary = profRes.data.data.resumes.find(r => r.is_primary);
            if (primary) setSelectedResumeId(primary.id);
            else if (profRes.data.data.resumes.length > 0) setSelectedResumeId(profRes.data.data.resumes[0].id);
          }
        }
      } catch (err) {
        showToast('Failed to load job details.', 'error');
      } finally {
        setLoading(false);
      }
    }
    loadJobDetails();
  }, [id, role]);

  const handleApply = async () => {
    if (!eligibilityData?.isEligible) {
      showToast('You do not meet the mandatory criteria for this opening.', 'error');
      return;
    }

    if (!selectedResumeId) {
      showToast('Please select or upload a resume before applying.', 'error');
      return;
    }

    setApplying(true);
    try {
      const res = await api.post(`/jobs/${id}/apply`, { resumeId: selectedResumeId });
      if (res.data.success) {
        showToast(res.data.message || 'Application submitted successfully!', 'success');
        navigate('/student/applications');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit application.', 'error');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
        <p className="text-sm font-bold text-slate-700">Job posting not found.</p>
        <Link to="/jobs" className="mt-4 inline-block text-xs font-bold text-blue-600">
          ← Back to Jobs
        </Link>
      </div>
    );
  }

  const isEligible = eligibilityData?.isEligible;
  const hasApplied = !!job.studentApplication;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Back button */}
      <div>
        <Link to="/jobs" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800">
          <ArrowLeft className="w-4 h-4" /> Back to Available Jobs
        </Link>
      </div>

      {/* Main Job Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <img
            src={job.company_logo || 'https://via.placeholder.com/64'}
            alt={job.company_name}
            className="w-16 h-16 rounded-2xl object-cover border border-slate-100 shadow-sm"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">{job.title}</h1>
              <Badge status={job.status}>{job.status}</Badge>
            </div>
            <p className="text-xs font-semibold text-slate-500">{job.company_name} • {job.industry}</p>

            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-slate-600">
              <span className="flex items-center gap-1 font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                <DollarSign className="w-3.5 h-3.5" /> ₹{job.ctc} LPA CTC
              </span>
              <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                <MapPin className="w-3.5 h-3.5 text-slate-400" /> {job.location}
              </span>
              <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" /> {job.employment_type?.replace('_', ' ')}
              </span>
              <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Deadline: {new Date(job.application_deadline).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Action Button on Right */}
        {role === 'STUDENT' && (
          <div className="text-right shrink-0">
            {hasApplied ? (
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-center">
                <Badge status="SHORTLISTED">Applied</Badge>
                <p className="text-[11px] text-blue-700 font-semibold mt-1">Status: {job.studentApplication.status}</p>
                <Link to="/student/applications" className="text-xs font-bold text-blue-800 hover:underline mt-2 block">
                  Track in Pipeline →
                </Link>
              </div>
            ) : isEligible ? (
              <button
                onClick={handleApply}
                disabled={applying}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>{applying ? 'Submitting Application...' : 'Apply for Opening'}</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-center">
                <XCircle className="w-5 h-5 mx-auto mb-1 text-rose-600" />
                <span>Ineligible to Apply</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* AUTOMATIC ELIGIBILITY VERIFICATION ENGINE SECTION */}
      {role === 'STUDENT' && eligibilityData && (
        <div className={`p-6 sm:p-8 rounded-3xl border shadow-sm transition-all ${
          isEligible ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/40 border-rose-200'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isEligible ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}>
                {isEligible ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Automatic Eligibility Evaluation</h3>
                <p className="text-xs text-slate-500">
                  {isEligible
                    ? 'Congratulations! You satisfy all academic & departmental criteria for this drive.'
                    : 'You do not meet one or more mandatory eligibility requirements.'}
                </p>
              </div>
            </div>

            <Badge status={isEligible ? 'APPROVED' : 'REJECTED'}>
              {isEligible ? 'Eligible' : 'Ineligible'}
            </Badge>
          </div>

          {/* Breakdown Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Evaluation Condition</th>
                  <th className="py-3 px-4">Company Requirement</th>
                  <th className="py-3 px-4">Your Academic Record</th>
                  <th className="py-3 px-4 text-center">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {eligibilityData.breakdown.map((b, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-bold text-slate-800">{b.criterion}</td>
                    <td className="py-3 px-4 text-slate-600">{b.required}</td>
                    <td className="py-3 px-4 text-slate-800 font-semibold">{b.actual}</td>
                    <td className="py-3 px-4 text-center">
                      {b.satisfied ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                          <XCircle className="w-4 h-4 text-rose-600" /> Fail
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Resume Selection for Application */}
          {!hasApplied && isEligible && (
            <div className="mt-6 pt-6 border-t border-emerald-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">Select Resume to Submit:</label>
                <div className="flex items-center gap-3">
                  <select
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none"
                  >
                    {resumes.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.title} {r.is_primary ? '(Primary)' : ''}
                      </option>
                    ))}
                  </select>
                  <Link to="/student/profile" className="text-xs text-blue-600 font-bold hover:underline">
                    Manage Resumes
                  </Link>
                </div>
              </div>

              <button
                onClick={handleApply}
                disabled={applying}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-blue-600/30 flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>{applying ? 'Submitting...' : 'Submit Verified Application'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Job Details & Drive Pipeline Structure */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column (2 cols): Responsibilities & Description */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Job Description</h3>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{job.description}</p>
            </div>

            {job.responsibilities && (
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-2">Key Responsibilities</h3>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{job.responsibilities}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Recruitment Rounds Pipeline */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              Recruitment Drive Pipeline
            </h3>

            {job.drive && job.drive.rounds && job.drive.rounds.length > 0 ? (
              <div className="space-y-3">
                {job.drive.rounds.map((round) => (
                  <div key={round.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center justify-between font-bold text-slate-800 mb-1">
                      <span>Round {round.round_number}: {round.name}</span>
                      <span className="text-[10px] uppercase font-bold text-blue-600">{round.round_type.replace('_', ' ')}</span>
                    </div>
                    {round.description && <p className="text-[11px] text-slate-500 mb-2 leading-relaxed">{round.description}</p>}
                    <div className="flex justify-between text-[11px] text-slate-400 border-t border-slate-200/50 pt-2">
                      <span>Max Marks: {round.max_marks}</span>
                      <span>Qualifying: {round.qualifying_marks}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Recruitment round details will be announced soon.</p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
