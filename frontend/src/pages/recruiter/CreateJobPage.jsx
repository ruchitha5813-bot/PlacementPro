import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import {
  Briefcase,
  Layers,
  GraduationCap,
  Calendar,
  DollarSign,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';

export default function CreateJobPage() {
  const navigate = useNavigate();
  const { jobId } = useParams();
  const { showToast } = useNotification();
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(Boolean(jobId));
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    location: '',
    employmentType: 'FULL_TIME',
    ctc: '',
    minSalary: '',
    maxSalary: '',
    vacancies: 5,
    applicationDeadline: '',
    responsibilities: '',

    // Eligibility Criteria
    minCgpa: 7.0,
    maxActiveBacklogs: 0,
    maxHistoryBacklogs: 0,
    minTenthPercentage: 70.0,
    minTwelfthPercentage: 70.0,
    graduationYear: 2026,
    departmentIds: [1, 2], // Default CSE & ISE

    // Placement Drive
    driveTitle: '',
    driveDate: '',
    driveVenue: 'College Placement Hall & Virtual Portal'
  });

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    async function loadJob() {
      try {
        const res = await api.get(`/jobs/${jobId}`);
        if (!res.data.success || cancelled) return;
        const job = res.data.data;
        const criteria = job.eligibility || {};
        const drive = job.drive || {};
        setFormData((current) => ({
          ...current,
          title: job.title || '',
          description: job.description || '',
          location: job.location || '',
          employmentType: job.employment_type || 'FULL_TIME',
          ctc: job.ctc ?? '',
          minSalary: job.min_salary ?? '',
          maxSalary: job.max_salary ?? '',
          vacancies: job.vacancies ?? 1,
          applicationDeadline: String(job.application_deadline || '').replace(' ', 'T').slice(0, 16),
          responsibilities: job.responsibilities || '',
          minCgpa: criteria.min_cgpa ?? 0,
          maxActiveBacklogs: criteria.max_active_backlogs ?? 0,
          maxHistoryBacklogs: criteria.max_history_backlogs ?? 0,
          minTenthPercentage: criteria.min_tenth_percentage ?? 0,
          minTwelfthPercentage: criteria.min_twelfth_percentage ?? 0,
          graduationYear: criteria.graduation_year ?? new Date().getFullYear(),
          departmentIds: criteria.departments?.map((department) => department.id) || [],
          driveTitle: drive.title || '',
          driveDate: String(drive.drive_date || '').slice(0, 10),
          driveVenue: drive.venue || ''
        }));
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Could not load this job for editing.');
          setLoadFailed(true);
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    }
    loadJob();
    return () => { cancelled = true; };
  }, [jobId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: ['vacancies', 'maxActiveBacklogs', 'maxHistoryBacklogs', 'graduationYear'].includes(name)
        ? parseInt(value, 10)
        : ['ctc', 'minSalary', 'maxSalary', 'minCgpa', 'minTenthPercentage', 'minTwelfthPercentage'].includes(name)
        ? parseFloat(value) || value
        : value
    }));
  };

  const handleDeptToggle = (deptId) => {
    setFormData(prev => {
      const exists = prev.departmentIds.includes(deptId);
      return {
        ...prev,
        departmentIds: exists
          ? prev.departmentIds.filter(id => id !== deptId)
          : [...prev.departmentIds, deptId]
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        location: formData.location,
        employmentType: formData.employmentType,
        ctc: parseFloat(formData.ctc),
        minSalary: formData.minSalary ? parseFloat(formData.minSalary) : undefined,
        maxSalary: formData.maxSalary ? parseFloat(formData.maxSalary) : undefined,
        vacancies: parseInt(formData.vacancies, 10),
        applicationDeadline: formData.applicationDeadline.replace('T', ' ') + ':00',
        responsibilities: formData.responsibilities,
        eligibility: {
          minCgpa: parseFloat(formData.minCgpa),
          maxActiveBacklogs: parseInt(formData.maxActiveBacklogs, 10),
          maxHistoryBacklogs: parseInt(formData.maxHistoryBacklogs, 10),
          minTenthPercentage: parseFloat(formData.minTenthPercentage),
          minTwelfthPercentage: parseFloat(formData.minTwelfthPercentage),
          graduationYear: parseInt(formData.graduationYear, 10),
          departmentIds: formData.departmentIds
        },
        drive: {
          title: formData.driveTitle || `${formData.title} Campus Drive`,
          driveDate: formData.driveDate || formData.applicationDeadline.split('T')[0],
          venue: formData.driveVenue
        }
      };

      const res = jobId
        ? await api.put(`/recruiters/jobs/${jobId}`, payload)
        : await api.post('/recruiters/jobs', payload);
      if (res.data.success) {
        showToast(jobId ? 'Job saved and submitted for administrator review.' : 'Job posting submitted for administrator approval.', 'success');
        navigate('/recruiter/jobs');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create job posting.');
    } finally {
      setLoading(false);
    }
  };

  if (initializing) {
    return <div className="flex min-h-[60vh] items-center justify-center"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (loadFailed) {
    return <div className="max-w-2xl mx-auto rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800"><p>{error}</p><Link to="/recruiter/jobs" className="mt-4 inline-block font-bold underline">Return to job postings</Link></div>;
  }

  const departmentsList = [
    { id: 1, code: 'CSE', name: 'Computer Science' },
    { id: 2, code: 'ISE', name: 'Information Science' },
    { id: 3, code: 'ECE', name: 'Electronics & Communication' },
    { id: 4, code: 'EEE', name: 'Electrical & Electronics' },
    { id: 5, code: 'MECH', name: 'Mechanical Engineering' },
    { id: 6, code: 'CIVIL', name: 'Civil Engineering' }
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <Link to="/recruiter/dashboard" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-2">
          <ArrowLeft className="w-4 h-4" /> Back to Recruiter Dashboard
        </Link>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{jobId ? 'Edit Campus Job Opening' : 'Create Campus Job Opening'}</h2>
        <p className="text-xs text-slate-500 mt-1">
          Configure job information, automatic eligibility conditions, and placement drive workflow.
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Section 1: Job Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-blue-600" />
              1. Job Role Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Job Designation / Title *</label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Software Development Engineer (SDE-1)"
                  value={formData.title}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Job Location *</label>
                <input
                  type="text"
                  name="location"
                  required
                  placeholder="e.g. Bengaluru, Karnataka"
                  value={formData.location}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Employment Type *</label>
                <select
                  name="employmentType"
                  value={formData.employmentType}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none"
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="INTERNSHIP">Internship</option>
                  <option value="INTERN_TO_FTE">Intern to FTE</option>
                  <option value="CONTRACT">Contract</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">CTC Package (LPA) *</label>
                <input
                  type="number"
                  step="0.01"
                  name="ctc"
                  required
                  placeholder="e.g. 18.5"
                  value={formData.ctc}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Vacancies / Headcount *</label>
                <input
                  type="number"
                  min="1"
                  name="vacancies"
                  required
                  value={formData.vacancies}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Application Deadline *</label>
                <input
                  type="datetime-local"
                  name="applicationDeadline"
                  required
                  value={formData.applicationDeadline}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Job Description *</label>
                <textarea
                  name="description"
                  rows={4}
                  required
                  placeholder="Overview of the role, engineering challenges, tech stack, and benefits..."
                  value={formData.description}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Key Responsibilities (optional)</label>
                <textarea
                  name="responsibilities"
                  rows={3}
                  placeholder="Day-to-day deliverables and core technical responsibilities..."
                  value={formData.responsibilities}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Automated Eligibility Rules */}
          <div className="space-y-4 pt-6 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              2. Automatic Eligibility Criteria Rules
            </h3>
            <p className="text-xs text-slate-500">
              PlacementPro's backend rules engine will automatically filter candidates against these benchmarks.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Minimum Degree CGPA *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  name="minCgpa"
                  required
                  value={formData.minCgpa}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Max Active Backlogs Allowed *</label>
                <input
                  type="number"
                  min="0"
                  name="maxActiveBacklogs"
                  required
                  value={formData.maxActiveBacklogs}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Graduation Year *</label>
                <input
                  type="number"
                  name="graduationYear"
                  required
                  value={formData.graduationYear}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Min 10th Percentage (%)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  name="minTenthPercentage"
                  value={formData.minTenthPercentage}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Min 12th Percentage (%)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  name="minTwelfthPercentage"
                  value={formData.minTwelfthPercentage}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Department Multi-Select */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">Eligible Academic Departments *</label>
              <div className="flex flex-wrap gap-2">
                {departmentsList.map((d) => {
                  const selected = formData.departmentIds.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleDeptToggle(d.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {d.code} – {d.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 3: Placement Drive Setup */}
          <div className="space-y-4 pt-6 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              3. Placement Drive Coordination
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Drive Title (optional)</label>
                <input
                  type="text"
                  name="driveTitle"
                  placeholder="e.g. 2026 Campus Drive"
                  value={formData.driveTitle}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Drive Commencement Date</label>
                <input
                  type="date"
                  name="driveDate"
                  value={formData.driveDate}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Drive Venue / Assessment Platform</label>
                <input
                  type="text"
                  name="driveVenue"
                  value={formData.driveVenue}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
            <Link
              to="/recruiter/dashboard"
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs shadow-lg shadow-blue-600/30 flex items-center gap-2"
            >
              <span>{loading ? (jobId ? 'Saving Changes...' : 'Creating Job & Drive...') : (jobId ? 'Save Job Changes' : 'Publish Job Opportunity')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
