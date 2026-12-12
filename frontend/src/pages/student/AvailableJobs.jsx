import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Filter, MapPin, Briefcase, Calendar, DollarSign, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/Badge';

export default function AvailableJobs() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [minCtc, setMinCtc] = useState('');
  const [employmentType, setEmploymentType] = useState('');

  const loadJobs = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (minCtc) params.minCtc = minCtc;
      if (employmentType) params.employmentType = employmentType;

      const res = await api.get('/jobs', { params });
      if (res.data.success) {
        setJobs(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [minCtc, employmentType]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadJobs();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Explore Campus Placements</h2>
          <p className="text-xs text-slate-500 mt-1">
            Browse verified job postings and check automated eligibility rules against your academic profile.
          </p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center">
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by job title, company name, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={minCtc}
            onChange={(e) => setMinCtc(e.target.value)}
            className="w-full md:w-auto px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
          >
            <option value="">Any Salary Package</option>
            <option value="6">Min ₹6.0 LPA</option>
            <option value="10">Min ₹10.0 LPA</option>
            <option value="15">Min ₹15.0 LPA</option>
            <option value="20">Min ₹20.0 LPA</option>
          </select>

          <select
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value)}
            className="w-full md:w-auto px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="FULL_TIME">Full Time</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="INTERN_TO_FTE">Intern to FTE</option>
          </select>
        </div>
      </div>

      {/* Jobs Grid */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <p className="text-sm font-bold text-slate-700">No matching campus jobs found.</p>
          <p className="text-xs text-slate-500 mt-1">Try resetting your filters or search keywords.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                {/* Header: Company & Eligibility Badge */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={job.company_logo || 'https://via.placeholder.com/48'}
                      alt={job.company_name}
                      className="w-12 h-12 rounded-2xl object-cover border border-slate-100 shadow-sm"
                    />
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 leading-snug">{job.title}</h4>
                      <p className="text-xs text-slate-500">{job.company_name}</p>
                    </div>
                  </div>

                  {/* Backend Evaluated Eligibility Badge */}
                  {job.hasApplied ? (
                    <Badge status="SHORTLISTED">Applied</Badge>
                  ) : job.isEligible !== undefined ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        job.isEligible
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                      title={job.eligibilityReasons?.join(', ')}
                    >
                      {job.isEligible ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Eligible
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-rose-600" /> Ineligible
                        </>
                      )}
                    </span>
                  ) : null}
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-4 text-xs">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {job.location}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                    <Briefcase className="w-3 h-3 text-slate-400" />
                    {job.employment_type?.replace('_', ' ')}
                  </span>
                </div>

                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-4">
                  {job.description}
                </p>

                {/* Key Criteria Preview */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 space-y-1 mb-4">
                  <div className="flex justify-between">
                    <span>Min CGPA:</span>
                    <span className="font-bold text-slate-800">{job.min_cgpa || 'None'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Max Backlogs:</span>
                    <span className="font-bold text-slate-800">{job.max_active_backlogs ?? '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Deadline:</span>
                    <span className="font-semibold text-amber-700">
                      {new Date(job.application_deadline).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Footer: Package & Action */}
              <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Package CTC</span>
                  <span className="text-base font-extrabold text-emerald-600">₹{job.ctc} LPA</span>
                </div>

                <Link
                  to={`/jobs/${job.id}`}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all flex items-center gap-1"
                >
                  <span>{job.hasApplied ? 'View Details' : 'Check & Apply'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
