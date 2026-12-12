import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  Briefcase,
  Layers,
  Calendar,
  Award,
  PlusCircle,
  Users,
  CheckCircle2,
  Building2,
  Sliders,
  BarChart3,
  Megaphone,
  History,
  FileText,
  BriefcaseBusiness,
  UserCog,
  CalendarCog,
  ClipboardList,
  Bell
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ isOpen, onClose }) {
  const { role } = useAuth();

  const studentLinks = [
    { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/student/profile', label: 'My Profile & Resumes', icon: User },
    { to: '/jobs', label: 'Explore Campus Jobs', icon: Briefcase },
    { to: '/student/applications', label: 'Applications & Pipeline', icon: Layers },
    { to: '/student/interviews', label: 'Interview Schedules', icon: Calendar },
    { to: '/student/offers', label: 'My Placement Offers', icon: Award }
  ];

  const recruiterLinks = [
    { to: '/recruiter/dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
    { to: '/recruiter/company', label: 'Company Profile', icon: Building2 },
    { to: '/recruiter/jobs/create', label: 'Post New Opportunity', icon: PlusCircle },
    { to: '/recruiter/jobs', label: 'Manage Job Postings', icon: Briefcase },
    { to: '/recruiter/pipeline', label: 'Selection Pipeline', icon: Layers },
    { to: '/recruiter/interviews', label: 'Interview Scheduler', icon: Calendar },
    { to: '/recruiter/offers', label: 'Offer Management', icon: Award }
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
    { to: '/admin/students', label: 'Student Accounts', icon: Users },
    { to: '/admin/companies', label: 'Company Approvals', icon: CheckCircle2 },
    { to: '/admin/jobs', label: 'Job Approvals', icon: BriefcaseBusiness },
    { to: '/admin/recruiters', label: 'Recruiter Access', icon: UserCog },
    { to: '/admin/drives', label: 'Placement Drives', icon: CalendarCog },
    { to: '/admin/applications', label: 'Applications', icon: ClipboardList },
    { to: '/admin/pipeline', label: 'Selection Pipeline', icon: Layers },
    { to: '/admin/departments', label: 'Departments & Branches', icon: Building2 },
    { to: '/admin/policies', label: 'Placement Policies', icon: Sliders },
    { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    { to: '/admin/profile', label: 'Admin Profile', icon: User },
    { to: '/admin/audit-logs', label: 'System Audit Logs', icon: History }
  ];

  let links = [];
  if (role === 'STUDENT') links = studentLinks;
  else if (role === 'RECRUITER') links = recruiterLinks;
  else if (role === 'ADMIN') links = adminLinks;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-16 bottom-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 flex-1 overflow-y-auto custom-scrollbar">
          <div className="mb-4 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Navigation Mode</span>
            <p className="text-xs font-bold text-slate-800 capitalize mt-0.5">
              {role ? `${role.toLowerCase()} workspace` : 'Guest Mode'}
            </p>
          </div>

          <nav className="space-y-1">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Footer info in sidebar */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-400">
          <p className="font-semibold text-slate-600">PlacementPro v2.0</p>
          <p>Campus Multi-Round Selection System</p>
        </div>
      </aside>
    </>
  );
}
