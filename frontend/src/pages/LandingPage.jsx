import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Briefcase,
  ShieldCheck,
  CheckCircle,
  ArrowRight,
  TrendingUp,
  FileCheck,
  Award,
  ChevronRight,
  Sparkles,
  Layers,
  CalendarCheck
} from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';

export default function LandingPage() {
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    async function loadData() {
      try {
        const jobsRes = await api.get('/jobs');
        if (jobsRes.data.success) {
          setJobs(jobsRes.data.data.slice(0, 3));
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadData();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-950 text-white pt-16 pb-24 lg:pt-24 lg:pb-32">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-900/40 border border-blue-700/60 text-blue-300 text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>Campus Recruitment Multi-Round Selection Pipeline</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Smarter Campus Placements. <br />
              <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-300 bg-clip-text text-transparent">
                End-to-End Pipeline Control.
              </span>
            </h1>

            <p className="mt-6 text-base sm:text-lg text-slate-300 leading-relaxed">
              PlacementPro bridges college placement officers, graduating students, and global recruiters through automated eligibility checks, dynamic round progression, conflict-free interview scheduling, and verified offer management.
            </p>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/register-student"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-bold text-sm text-white shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
              >
                <span>Student Registration</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/login"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-navy-900 hover:bg-navy-800 font-bold text-sm text-slate-200 border border-navy-700 transition-all flex items-center justify-center gap-2"
              >
                <span>Sign In to Dashboard</span>
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* 3 Pillars Role Overview */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Unified Recruitment Ecosystem</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-2">Designed for Every Placement Stakeholder</h2>
            <p className="text-sm text-slate-500 mt-3">Three synchronized portals operating on a single high-integrity MySQL relational core.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Student Card */}
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 hover:border-blue-300 hover:shadow-xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-6">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Student Portal</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-6">
                Manage academic records, upload verified resumes, check eligibility with instant criteria breakdown, track recruitment rounds live, and securely accept offers.
              </p>
              <ul className="space-y-2.5 text-xs text-slate-700 mb-6">
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-emerald-500" /> Automated Eligibility Evaluation</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-emerald-500" /> Visual Round Progress Tracker</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-emerald-500" /> Multi-Version Resume Management</li>
              </ul>
              <Link to="/register-student" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800">
                Join as Student <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Recruiter Card */}
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 hover:border-blue-300 hover:shadow-xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-6">
                <Briefcase className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Recruiter Portal</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-6">
                Publish job openings, configure custom multi-round assessment workflows, score candidates, assign interviewers, publish marks, and release formal campus offers.
              </p>
              <ul className="space-y-2.5 text-xs text-slate-700 mb-6">
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-blue-500" /> Dynamic Custom Recruitment Rounds</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-blue-500" /> Automated Next-Round Progression</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-blue-500" /> Interview Conflict Detection</li>
              </ul>
              <Link to="/register-recruiter" className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-800">
                Register Company <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Admin Card */}
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 hover:border-blue-300 hover:shadow-xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-6">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Placement Admin</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-6">
                Institutional oversight of college placement drives. Approve companies, verify student credentials, enforce institutional placement policies, and generate real-time analytics.
              </p>
              <ul className="space-y-2.5 text-xs text-slate-700 mb-6">
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-amber-500" /> Department-wise Placement Analytics</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-amber-500" /> Company Verification & Approvals</li>
                <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-amber-500" /> System Audit Logs & CSV Reports</li>
              </ul>
              <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-800">
                Admin Console <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Job Opportunities Spotlight */}
      {jobs.length > 0 && (
        <section className="py-20 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Live Campus Drives</span>
                <h2 className="text-3xl font-extrabold text-slate-900 mt-1">Featured Placement Opportunities</h2>
              </div>
              <Link to="/jobs" className="mt-4 sm:mt-0 inline-flex items-center gap-2 text-xs font-bold text-blue-600 hover:text-blue-800">
                Browse All Openings <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {jobs.map((job) => (
                <div key={job.id} className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <img src={job.company_logo || 'https://via.placeholder.com/40'} alt={job.company_name} className="w-10 h-10 rounded-xl object-cover border border-slate-100" />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{job.company_name}</p>
                          <p className="text-[11px] text-slate-500">{job.location}</p>
                        </div>
                      </div>
                      <Badge status="PUBLISHED">{job.employment_type?.replace('_', ' ')}</Badge>
                    </div>

                    <h4 className="font-bold text-slate-900 text-sm mb-2">{job.title}</h4>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-4">{job.description}</p>
                  </div>

                  <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Package CTC</span>
                      <span className="text-sm font-extrabold text-emerald-600">₹{job.ctc} LPA</span>
                    </div>
                    <Link
                      to={`/jobs/${job.id}`}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-xs font-bold transition-colors"
                    >
                      View & Apply
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
