async function evaluateStudentEligibility(executor, studentId, jobId) {
  const [students] = await executor.query(
    `SELECT s.id, s.usn, s.full_name, s.department_id, d.code AS department_code,
            s.graduation_year, ar.degree_cgpa, ar.active_backlogs, ar.total_backlogs,
            ar.tenth_percentage, ar.twelfth_percentage
     FROM students s
     JOIN departments d ON d.id = s.department_id
     LEFT JOIN academic_records ar ON ar.student_id = s.id
     WHERE s.id = ?`,
    [studentId]
  );
  if (!students.length) return { error: 'STUDENT_NOT_FOUND' };

  const [jobs] = await executor.query(
    `SELECT jp.id, jp.title, ec.id AS eligibility_id, ec.min_cgpa,
            ec.max_active_backlogs, ec.max_history_backlogs,
            ec.min_tenth_percentage, ec.min_twelfth_percentage, ec.graduation_year,
            c.name AS company_name
     FROM job_postings jp
     JOIN companies c ON c.id = jp.company_id
     LEFT JOIN eligibility_criteria ec ON ec.job_id = jp.id
     WHERE jp.id = ?`,
    [jobId]
  );
  if (!jobs.length) return { error: 'JOB_NOT_FOUND' };

  const student = students[0];
  const job = jobs[0];
  const [departments] = job.eligibility_id
    ? await executor.query(
      `SELECT d.id, d.code FROM eligibility_departments ed
       JOIN departments d ON d.id = ed.department_id
       WHERE ed.eligibility_id = ?`,
      [job.eligibility_id]
    )
    : [[]];
  const allowedDepartmentCodes = departments.map((department) => department.code);

  // Match sp_evaluate_student_eligibility: absent academic values count as zero,
  // no department rows means all departments, and verified status is not a rule.
  const cgpa = Number(student.degree_cgpa || 0);
  const activeBacklogs = Number(student.active_backlogs || 0);
  const totalBacklogs = Number(student.total_backlogs || 0);
  const tenth = Number(student.tenth_percentage || 0);
  const twelfth = Number(student.twelfth_percentage || 0);
  const reasons = [];

  if (job.min_cgpa !== null && job.min_cgpa !== undefined && cgpa < Number(job.min_cgpa)) {
    reasons.push(`CGPA below requirement (Required: ${job.min_cgpa}, Student: ${cgpa})`);
  }
  if (job.max_active_backlogs !== null && job.max_active_backlogs !== undefined && activeBacklogs > Number(job.max_active_backlogs)) {
    reasons.push(`Active backlogs exceed limit (Allowed: ${job.max_active_backlogs}, Student: ${activeBacklogs})`);
  }
  if (job.max_history_backlogs !== null && job.max_history_backlogs !== undefined && totalBacklogs > Number(job.max_history_backlogs)) {
    reasons.push(`Total history backlogs exceed limit (Allowed: ${job.max_history_backlogs}, Student: ${totalBacklogs})`);
  }
  if (job.min_tenth_percentage !== null && job.min_tenth_percentage !== undefined && tenth < Number(job.min_tenth_percentage)) {
    reasons.push(`10th percentage below requirement (Required: ${job.min_tenth_percentage}%, Student: ${tenth}%)`);
  }
  if (job.min_twelfth_percentage !== null && job.min_twelfth_percentage !== undefined && twelfth < Number(job.min_twelfth_percentage)) {
    reasons.push(`12th percentage below requirement (Required: ${job.min_twelfth_percentage}%, Student: ${twelfth}%)`);
  }
  if (job.graduation_year !== null && job.graduation_year !== undefined && Number(student.graduation_year) !== Number(job.graduation_year)) {
    reasons.push(`Graduation year mismatch (Eligible: ${job.graduation_year}, Student: ${student.graduation_year})`);
  }
  if (allowedDepartmentCodes.length > 0 && !allowedDepartmentCodes.includes(student.department_code)) {
    reasons.push('Department is not eligible for this job opportunity');
  }

  const breakdown = [
    { criterion: 'Degree CGPA', required: job.min_cgpa ? `>= ${job.min_cgpa}` : 'None', actual: student.degree_cgpa, satisfied: job.min_cgpa == null || cgpa >= Number(job.min_cgpa) },
    { criterion: 'Active Backlogs', required: job.max_active_backlogs != null ? `<= ${job.max_active_backlogs}` : 'None', actual: student.active_backlogs, satisfied: job.max_active_backlogs == null || activeBacklogs <= Number(job.max_active_backlogs) },
    { criterion: 'Total History Backlogs', required: job.max_history_backlogs != null ? `<= ${job.max_history_backlogs}` : 'None', actual: student.total_backlogs, satisfied: job.max_history_backlogs == null || totalBacklogs <= Number(job.max_history_backlogs) },
    { criterion: '10th Percentage', required: job.min_tenth_percentage ? `>= ${job.min_tenth_percentage}%` : 'None', actual: `${student.tenth_percentage}%`, satisfied: job.min_tenth_percentage == null || tenth >= Number(job.min_tenth_percentage) },
    { criterion: '12th Percentage', required: job.min_twelfth_percentage ? `>= ${job.min_twelfth_percentage}%` : 'None', actual: student.twelfth_percentage ? `${student.twelfth_percentage}%` : 'N/A', satisfied: job.min_twelfth_percentage == null || twelfth >= Number(job.min_twelfth_percentage) },
    { criterion: 'Eligible Branch / Department', required: allowedDepartmentCodes.length ? allowedDepartmentCodes.join(', ') : 'All Branches', actual: student.department_code, satisfied: !allowedDepartmentCodes.length || allowedDepartmentCodes.includes(student.department_code) },
    { criterion: 'Graduation Year', required: job.graduation_year || 'Any', actual: student.graduation_year, satisfied: job.graduation_year == null || Number(student.graduation_year) === Number(job.graduation_year) }
  ];

  return {
    isEligible: reasons.length === 0,
    reasons,
    breakdown,
    studentDetails: student,
    jobDetails: { id: job.id, title: job.title, company: job.company_name }
  };
}

module.exports = { evaluateStudentEligibility };
