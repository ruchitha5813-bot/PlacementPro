import React from 'react';
import { Shield, Sparkles, Database, CheckCircle } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-400 border-t border-navy-900 mt-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-black">P</div>
            <span className="font-extrabold text-white text-lg tracking-tight">PlacementPro</span>
          </div>
          <p className="text-xs text-slate-400 max-w-md leading-relaxed">
            The next-generation campus placement automation and multi-round recruitment pipeline management system. Powered by high-integrity MySQL 8 normalization and real-time eligibility evaluation.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Key Features</h4>
          <ul className="space-y-2 text-xs">
            <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Dynamic Multi-Round Progression</li>
            <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Automated Eligibility Engine</li>
            <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Interview Conflict Detection</li>
            <li className="flex items-center gap-2"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Offer Tracking & Policy Limits</li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">System Architecture</h4>
          <ul className="space-y-2 text-xs">
            <li className="flex items-center gap-2"><Database className="w-3.5 h-3.5 text-blue-400" /> MySQL 8 (3NF & Stored Procs)</li>
            <li className="flex items-center gap-2"><Shield className="w-3.5 h-3.5 text-amber-400" /> Role-Based Access Control (RBAC)</li>
            <li className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 text-indigo-400" /> Real-time Audit & Progression</li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto border-t border-navy-900 mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
        <p>© {new Date().getFullYear()} PlacementPro – Campus Recruitment System. All rights reserved.</p>
        <p className="mt-2 sm:mt-0">Designed for College Placement Departments, Students & Corporate Recruiters.</p>
      </div>
    </footer>
  );
}
