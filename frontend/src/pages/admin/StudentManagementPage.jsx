import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  UserCheck,
  Building2
} from 'lucide-react';
import api from '../../services/api';
import { downloadApiFile } from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function StudentManagementPage() {
  const { showToast } = useNotification();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [studentDetail, setStudentDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadStudents = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (departmentId) params.departmentId = departmentId;
      if (verificationFilter !== '') params.isVerified = verificationFilter;

      const res = await api.get('/admin/students', { params });
      if (res.data.success) {
        setStudents(res.data.data);
      }
    } catch (err) {
      showToast('Failed to load students directory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [departmentId, verificationFilter]);

  const handleToggleVerification = async (studentId, currentStatus, studentName) => {
    try {
      const res = await api.put(`/admin/students/${studentId}/verify`, { isVerified: !currentStatus });
      if (res.data.success) {
        showToast(`${studentName} ${!currentStatus ? 'verified officially' : 'marked unverified'}.`, 'success');
        loadStudents();
      }
    } catch (err) {
      showToast('Failed to update verification status.', 'error');
    }
  };

  const handleToggleAccount = async (userId, currentActive, studentName) => {
    try {
      const res = await api.put(`/admin/users/${userId}/status`, { isActive: !currentActive });
      if (res.data.success) {
        showToast(`Account for ${studentName} ${!currentActive ? 'activated' : 'deactivated'}.`, 'info');
        loadStudents();
      }
    } catch (err) {
      showToast('Failed to update account status.', 'error');
    }
  };

  const openStudent = async studentId => {
    setStudentDetail({ loading: true });
    setDetailLoading(true);
    try {
      const response = await api.get(`/admin/students/${studentId}`);
      setStudentDetail(response.data.data);
    } catch (error) {
      setStudentDetail(null);
      showToast(error.response?.data?.message || 'Could not load this student profile.', 'error');
    } finally { setDetailLoading(false); }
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
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Student Accounts & Academic Verification</h2>
          <p className="text-xs text-slate-500 mt-1">
            Institutional verification of student credentials, CGPA records, and active account standing.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by student name, USN, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadStudents()}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
        >
          <option value="">All Departments</option>
          <option value="1">CSE</option>
          <option value="2">ISE</option>
          <option value="3">ECE</option>
          <option value="4">EEE</option>
          <option value="5">MECH</option>
          <option value="6">CIVIL</option>
        </select>

        <select
          value={verificationFilter}
          onChange={(e) => setVerificationFilter(e.target.value)}
          className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none"
        >
          <option value="">All Verification Status</option>
          <option value="1">Verified Only</option>
          <option value="0">Unverified Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">USN</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Degree CGPA</th>
                <th className="py-3.5 px-4">Backlogs</th>
                <th className="py-3.5 px-4">10th / 12th</th>
                <th className="py-3.5 px-4">Verification</th>
                <th className="py-3.5 px-4">Account</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50">
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{s.full_name}</p>
                    <p className="text-[11px] text-slate-400">{s.email}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{s.usn}</td>
                  <td className="py-3.5 px-4">{s.department_code}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">{s.degree_cgpa}</td>
                  <td className="py-3.5 px-4">
                    <span className={s.active_backlogs === 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                      {s.active_backlogs}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">
                    {s.tenth_percentage}% / {s.twelfth_percentage ? `${s.twelfth_percentage}%` : 'N/A'}
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge status={s.is_verified ? 'APPROVED' : 'PENDING'}>
                      {s.is_verified ? 'Verified' : 'Unverified'}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${s.user_active ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    <span>{s.user_active ? 'Active' : 'Suspended'}</span>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-2">
                    <button onClick={() => openStudent(s.id)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-blue-700">View</button>
                    <button
                      onClick={() => handleToggleVerification(s.id, s.is_verified, s.full_name)}
                      className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-colors ${
                        s.is_verified
                          ? 'border border-slate-200 text-slate-600 hover:bg-slate-100'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                      }`}
                    >
                      {s.is_verified ? 'Revoke' : 'Verify'}
                    </button>

                    <button
                      onClick={() => handleToggleAccount(s.user_id, s.user_active, s.full_name)}
                      className={`px-3 py-1.5 rounded-lg font-bold text-[11px] transition-colors ${
                        s.user_active
                          ? 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                          : 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm'
                      }`}
                    >
                      {s.user_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Modal isOpen={Boolean(studentDetail)} onClose={() => setStudentDetail(null)} title={studentDetail?.loading || detailLoading ? 'Loading student…' : studentDetail?.full_name || 'Student details'} maxWidth="max-w-4xl">
        {studentDetail && !studentDetail.loading && <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[
            ['Email', studentDetail.email], ['USN', studentDetail.usn], ['Department', `${studentDetail.department_code} · ${studentDetail.department_name}`],
            ['Graduation year', studentDetail.graduation_year], ['CGPA', studentDetail.degree_cgpa ?? 'Not provided'],
            ['Active / total backlogs', `${studentDetail.active_backlogs ?? 0} / ${studentDetail.total_backlogs ?? 0}`]
          ].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-900">{value}</p></div>)}</div>
          <div><h3 className="mb-2 font-bold text-slate-900">Uploaded resumes</h3>{studentDetail.resumes?.length ? <div className="flex flex-wrap gap-2">{studentDetail.resumes.map(resume => <button key={resume.id} onClick={() => downloadApiFile(`/students/resumes/download/${resume.id}`, resume.title || 'resume.pdf').catch(() => showToast('Resume download failed.', 'error'))} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-700">{resume.title}{resume.is_primary ? ' · Primary' : ''}</button>)}</div> : <p className="text-sm text-slate-500">No resumes uploaded.</p>}</div>
          <div><h3 className="mb-2 font-bold text-slate-900">Application history</h3>{studentDetail.applications?.length ? <div className="space-y-2">{studentDetail.applications.map(application => <div key={application.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"><span>{application.job_title} · {application.company_name}</span><Badge status={application.status}>{application.status?.replaceAll('_', ' ')}</Badge></div>)}</div> : <p className="text-sm text-slate-500">No applications recorded.</p>}</div>
        </div>}
      </Modal>
    </div>
  );
}
