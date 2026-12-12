import React, { useState, useEffect } from 'react';
import {
  User,
  GraduationCap,
  Award,
  FileText,
  Upload,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Download,
  Star
} from 'lucide-react';
import api, { downloadApiFile } from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import Badge from '../../components/Badge';

export default function StudentProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const { showToast } = useNotification();

  // Personal form
  const [personalForm, setPersonalForm] = useState({
    fullName: '',
    phone: '',
    dob: '',
    gender: 'MALE',
    address: ''
  });

  // Skill form
  const [newSkill, setNewSkill] = useState({ skillName: '', proficiencyLevel: 'INTERMEDIATE' });

  // Cert form
  const [newCert, setNewCert] = useState({ title: '', issuingOrganization: '', issueDate: '' });

  // Resume file
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeTitle, setResumeTitle] = useState('');

  const loadProfile = async () => {
    try {
      const res = await api.get('/students/profile');
      if (res.data.success) {
        setProfile(res.data.data);
        setPersonalForm({
          fullName: res.data.data.full_name || '',
          phone: res.data.data.phone || '',
          dob: res.data.data.dob ? res.data.data.dob.split('T')[0] : '',
          gender: res.data.data.gender || 'MALE',
          address: res.data.data.address || ''
        });
      }
    } catch (err) {
      showToast('Failed to load profile details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handlePersonalUpdate = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const res = await api.put('/students/profile', personalForm);
      if (res.data.success) {
        showToast('Personal details updated successfully.', 'success');
        loadProfile();
      }
    } catch (err) {
      showToast('Failed to update profile.', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkill.skillName) return;
    try {
      const res = await api.post('/students/skills', newSkill);
      if (res.data.success) {
        showToast('Skill added.', 'success');
        setNewSkill({ skillName: '', proficiencyLevel: 'INTERMEDIATE' });
        loadProfile();
      }
    } catch (err) {
      showToast('Failed to add skill.', 'error');
    }
  };

  const handleRemoveSkill = async (skillId) => {
    try {
      await api.delete(`/students/skills/${skillId}`);
      showToast('Skill removed.', 'info');
      loadProfile();
    } catch (err) {
      showToast('Failed to remove skill.', 'error');
    }
  };

  const handleAddCert = async (e) => {
    e.preventDefault();
    if (!newCert.title || !newCert.issuingOrganization) return;
    try {
      const res = await api.post('/students/certifications', newCert);
      if (res.data.success) {
        showToast('Certification added.', 'success');
        setNewCert({ title: '', issuingOrganization: '', issueDate: '' });
        loadProfile();
      }
    } catch (err) {
      showToast('Failed to add certification.', 'error');
    }
  };

  const handleRemoveCert = async (id) => {
    try {
      await api.delete(`/students/certifications/${id}`);
      showToast('Certification removed.', 'info');
      loadProfile();
    } catch (err) {
      showToast('Failed to delete certification.', 'error');
    }
  };

  const handleUploadResume = async (e) => {
    e.preventDefault();
    if (!resumeFile) return;

    const data = new FormData();
    data.append('resume', resumeFile);
    data.append('title', resumeTitle || resumeFile.name);

    try {
      const res = await api.post('/students/resumes', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.success) {
        showToast('Resume uploaded successfully.', 'success');
        setResumeFile(null);
        setResumeTitle('');
        loadProfile();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Resume upload failed.', 'error');
    }
  };

  const handleSetPrimaryResume = async (id) => {
    try {
      await api.put(`/students/resumes/${id}/primary`);
      showToast('Primary resume updated.', 'success');
      loadProfile();
    } catch (err) {
      showToast('Failed to set primary resume.', 'error');
    }
  };

  const handleDeleteResume = async (id) => {
    try {
      await api.delete(`/students/resumes/${id}`);
      showToast('Resume deleted.', 'info');
      loadProfile();
    } catch (err) {
      showToast('Failed to delete resume.', 'error');
    }
  };

  const handleDownloadResume = async (resume) => {
    try {
      await downloadApiFile(`/students/resumes/download/${resume.id}`, resume.title || 'resume.pdf');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not download this resume.', 'error');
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
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header Profile Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-2xl shadow-lg shadow-blue-500/20">
            {profile.full_name ? profile.full_name[0] : 'S'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{profile.full_name}</h2>
              <Badge status={profile.is_verified ? 'APPROVED' : 'PENDING'}>
                {profile.is_verified ? 'Verified Profile' : 'Pending Verification'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              USN: <span className="font-semibold text-slate-700">{profile.usn}</span> • {profile.department_name} ({profile.department_code})
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Profile Score</span>
          <span className="text-2xl font-black text-blue-600">{profile.completionPercentage}%</span>
        </div>
      </div>

      {/* Grid: Personal Info & Academic Record */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Personal Details Form */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-blue-600" />
            Personal Details
          </h3>

          <form onSubmit={handlePersonalUpdate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Legal Name</label>
              <input
                type="text"
                value={personalForm.fullName}
                onChange={(e) => setPersonalForm({ ...personalForm, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={personalForm.phone}
                  onChange={(e) => setPersonalForm({ ...personalForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={personalForm.dob}
                  onChange={(e) => setPersonalForm({ ...personalForm, dob: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Residential Address</label>
              <textarea
                rows={2}
                value={personalForm.address}
                onChange={(e) => setPersonalForm({ ...personalForm, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={updating}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition-all"
            >
              {updating ? 'Saving Changes...' : 'Save Profile Details'}
            </button>
          </form>
        </div>

        {/* Academic Details (Locked/Verified) */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-600" />
                Academic Records (Verified by College)
              </h3>
              <Badge status={profile.academicRecord?.verified_by_admin ? 'APPROVED' : 'PENDING'}>
                {profile.academicRecord?.verified_by_admin ? 'Verified' : 'Pending Verification'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Degree CGPA</span>
                <span className="text-2xl font-black text-slate-900">{profile.academicRecord?.degree_cgpa || '0.00'}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Scale of 10.0</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Active Backlogs</span>
                <span className={`text-2xl font-black ${profile.academicRecord?.active_backlogs === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {profile.academicRecord?.active_backlogs ?? 0}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Total History: {profile.academicRecord?.total_backlogs ?? 0}</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">10th Standard</span>
                <span className="text-xl font-bold text-slate-800">{profile.academicRecord?.tenth_percentage}%</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">12th Standard</span>
                <span className="text-xl font-bold text-slate-800">
                  {profile.academicRecord?.twelfth_percentage ? `${profile.academicRecord.twelfth_percentage}%` : 'N/A'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-100 text-[11px] text-blue-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Academic records are automatically verified by the placement coordinator to ensure tamper-proof eligibility evaluations.</span>
          </div>
        </div>

      </div>

      {/* Skills & Certifications Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Skills Management */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600" />
            Technical & Soft Skills
          </h3>

          <form onSubmit={handleAddSkill} className="flex gap-2 mb-4">
            <input
              type="text"
              placeholder="Skill name (e.g. Python, React, SQL)"
              value={newSkill.skillName}
              onChange={(e) => setNewSkill({ ...newSkill, skillName: e.target.value })}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
            <select
              value={newSkill.proficiencyLevel}
              onChange={(e) => setNewSkill({ ...newSkill, proficiencyLevel: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none"
            >
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
              <option value="EXPERT">Expert</option>
            </select>
            <button type="submit" className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold">
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {profile.skills?.length === 0 ? (
              <p className="text-xs text-slate-400">No skills added yet.</p>
            ) : (
              profile.skills.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-200">
                  <span>{s.name}</span>
                  <span className="text-[10px] text-blue-600 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                    {s.proficiency_level}
                  </span>
                  <button onClick={() => handleRemoveSkill(s.id)} className="text-slate-400 hover:text-rose-600 ml-1">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Certifications Management */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Licenses & Certifications
          </h3>

          <form onSubmit={handleAddCert} className="space-y-2 mb-4">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Certification Title"
                value={newCert.title}
                onChange={(e) => setNewCert({ ...newCert, title: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
              />
              <input
                type="text"
                placeholder="Issuing Organization"
                value={newCert.issuingOrganization}
                onChange={(e) => setNewCert({ ...newCert, issuingOrganization: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
              />
            </div>
            <button type="submit" className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add Certification
            </button>
          </form>

          <div className="space-y-2">
            {profile.certifications?.length === 0 ? (
              <p className="text-xs text-slate-400">No certifications recorded yet.</p>
            ) : (
              profile.certifications.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{c.title}</p>
                    <p className="text-[11px] text-slate-500">{c.issuing_organization}</p>
                  </div>
                  <button onClick={() => handleRemoveCert(c.id)} className="text-slate-400 hover:text-rose-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Multi-Resume Management */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Resume Document Management
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          Upload and manage multiple specialized resumes (e.g. SDE, Cloud, Data Science). Select which resume to present for each job application.
        </p>

        {/* Upload form */}
        <form onSubmit={handleUploadResume} className="mb-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
          <input
            type="file"
            accept="application/pdf"
            required
            onChange={(e) => setResumeFile(e.target.files[0])}
            className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500 cursor-pointer"
          />
          <input
            type="text"
            placeholder="Resume Label (e.g. Core SDE Resume)"
            value={resumeTitle}
            onChange={(e) => setResumeTitle(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
          />
          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shrink-0"
          >
            Upload Resume
          </button>
        </form>

        {/* Resumes List */}
        <div className="space-y-3">
          {profile.resumes?.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No resumes uploaded yet. Upload a PDF above.</div>
          ) : (
            profile.resumes.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl border border-slate-200 hover:border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xs">
                    PDF
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-xs text-slate-900">{r.title}</p>
                      {r.is_primary ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200 flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-emerald-600" /> Primary
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Uploaded on {new Date(r.created_at).toLocaleDateString()} • {(r.file_size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadResume(r)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>

                  {!r.is_primary && (
                    <button
                      onClick={() => handleSetPrimaryResume(r.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      Set Primary
                    </button>
                  )}

                  <button
                    onClick={() => handleDeleteResume(r.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
