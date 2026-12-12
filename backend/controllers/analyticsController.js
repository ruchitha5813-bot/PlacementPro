const { pool } = require('../config/db');

// 1. Comprehensive Placement Analytics Dashboard
async function getPlacementAnalytics(req, res, next) {
  try {
    // 1. Department Placement Summary from View
    const [deptStats] = await pool.query('SELECT * FROM v_department_placement_summary');

    // 2. Company Recruitment Summary from View
    const [compStats] = await pool.query('SELECT * FROM v_company_recruitment_summary ORDER BY total_applicants DESC LIMIT 8');

    // 3. Selection vs Rejection Counts
    const [selectionStats] = await pool.query(`
      SELECT 
        SUM(CASE WHEN status = 'APPLIED' THEN 1 ELSE 0 END) AS applied,
        SUM(CASE WHEN status = 'UNDER_REVIEW' THEN 1 ELSE 0 END) AS under_review,
        SUM(CASE WHEN status = 'SHORTLISTED' THEN 1 ELSE 0 END) AS shortlisted,
        SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS in_progress,
        SUM(CASE WHEN status = 'SELECTED' THEN 1 ELSE 0 END) AS selected,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN status = 'WITHDRAWN' THEN 1 ELSE 0 END) AS withdrawn,
        SUM(CASE WHEN status = 'OFFERED' THEN 1 ELSE 0 END) AS offered,
        SUM(CASE WHEN status = 'OFFER_ACCEPTED' THEN 1 ELSE 0 END) AS offer_accepted
      FROM applications
    `);

    // 4. Recruitment Funnel
    const s = selectionStats[0] || {};
    const funnel = [
      { stage: 'Total Applications', count: parseInt(s.applied || 0) + parseInt(s.shortlisted || 0) + parseInt(s.in_progress || 0) + parseInt(s.selected || 0) + parseInt(s.rejected || 0) + parseInt(s.offered || 0) + parseInt(s.offer_accepted || 0) },
      { stage: 'Shortlisted / Screened', count: parseInt(s.shortlisted || 0) + parseInt(s.in_progress || 0) + parseInt(s.selected || 0) + parseInt(s.offered || 0) + parseInt(s.offer_accepted || 0) },
      { stage: 'In Selection Rounds', count: parseInt(s.in_progress || 0) + parseInt(s.selected || 0) + parseInt(s.offered || 0) + parseInt(s.offer_accepted || 0) },
      { stage: 'Finally Selected', count: parseInt(s.selected || 0) + parseInt(s.offered || 0) + parseInt(s.offer_accepted || 0) },
      { stage: 'Offers Released', count: parseInt(s.offered || 0) + parseInt(s.offer_accepted || 0) },
      { stage: 'Offers Accepted', count: parseInt(s.offer_accepted || 0) }
    ];

    // 5. Salary Package Distribution
    const [salaryDist] = await pool.query(`
      SELECT 
        SUM(CASE WHEN ctc < 6.0 THEN 1 ELSE 0 END) AS tier_below_6,
        SUM(CASE WHEN ctc >= 6.0 AND ctc < 10.0 THEN 1 ELSE 0 END) AS tier_6_to_10,
        SUM(CASE WHEN ctc >= 10.0 AND ctc < 15.0 THEN 1 ELSE 0 END) AS tier_10_to_15,
        SUM(CASE WHEN ctc >= 15.0 AND ctc < 20.0 THEN 1 ELSE 0 END) AS tier_15_to_20,
        SUM(CASE WHEN ctc >= 20.0 THEN 1 ELSE 0 END) AS tier_above_20
      FROM job_postings
      WHERE status = 'PUBLISHED'
    `);

    const salaryChartData = [
      { range: '< ₹6 LPA', count: parseInt(salaryDist[0]?.tier_below_6 || 0) },
      { range: '₹6 - ₹10 LPA', count: parseInt(salaryDist[0]?.tier_6_to_10 || 0) },
      { range: '₹10 - ₹15 LPA', count: parseInt(salaryDist[0]?.tier_10_to_15 || 0) },
      { range: '₹15 - ₹20 LPA', count: parseInt(salaryDist[0]?.tier_15_to_20 || 0) },
      { range: '> ₹20 LPA', count: parseInt(salaryDist[0]?.tier_above_20 || 0) }
    ];

    // 6. Round Selection Summary from View
    const [roundStats] = await pool.query('SELECT * FROM v_round_selection_summary LIMIT 10');

    // 7. Overall High-Level Metrics
    const [metrics] = await pool.query(`
      SELECT 
        (SELECT COUNT(*) FROM students) AS totalStudents,
        (SELECT COUNT(DISTINCT student_id) FROM applications WHERE status IN ('SELECTED', 'OFFERED', 'OFFER_ACCEPTED')) AS placedStudents,
        (SELECT AVG(ctc) FROM offers WHERE status IN ('ISSUED', 'ACCEPTED')) AS avgSalary,
        (SELECT MAX(ctc) FROM offers WHERE status IN ('ISSUED', 'ACCEPTED')) AS maxSalary,
        (SELECT COUNT(*) FROM companies WHERE status = 'APPROVED') AS participatingCompanies
    `);

    res.json({
      success: true,
      data: {
        metrics: metrics[0] || {},
        departments: deptStats,
        companies: compStats,
        funnel,
        statusDistribution: s,
        salaryDistribution: salaryChartData,
        rounds: roundStats
      }
    });
  } catch (error) {
    next(error);
  }
}

// 2. Export Placement Reports (CSV Format)
async function exportReport(req, res, next) {
  try {
    const { type = 'students' } = req.query;

    if (type === 'students') {
      const [rows] = await pool.query('SELECT * FROM v_student_placement_summary');
      let csv = 'Student ID,USN,Full Name,Email,Phone,Department,Graduation Year,CGPA,Active Backlogs,Placement Status,Highest Offered CTC\n';
      rows.forEach(r => {
        csv += `"${r.student_id}","${r.usn}","${r.full_name}","${r.email}","${r.phone || ''}","${r.department_code}","${r.graduation_year}","${r.degree_cgpa}","${r.active_backlogs}","${r.placement_status}","${r.highest_offered_ctc || 0}"\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="PlacementPro_Students_Report.csv"');
      return res.send(csv);
    } else if (type === 'companies') {
      const [rows] = await pool.query('SELECT * FROM v_company_recruitment_summary');
      let csv = 'Company ID,Company Name,Industry,Location,Status,Total Jobs,Total Applicants,Shortlisted,Selected,Offers Released,Avg CTC\n';
      rows.forEach(r => {
        csv += `"${r.company_id}","${r.company_name}","${r.industry || ''}","${r.location || ''}","${r.company_status}","${r.total_job_postings}","${r.total_applicants}","${r.shortlisted_count}","${r.selected_count}","${r.offers_issued}","${r.average_offered_ctc || 0}"\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="PlacementPro_Companies_Report.csv"');
      return res.send(csv);
    } else if (type === 'departments') {
      const [rows] = await pool.query('SELECT * FROM v_department_placement_summary');
      let csv = 'Dept ID,Dept Code,Dept Name,Total Students,Eligible Students,Applications,Placed Students,Placement Rate %,Avg CTC,Max CTC\n';
      rows.forEach(r => {
        csv += `"${r.department_id}","${r.department_code}","${r.department_name}","${r.total_students}","${r.eligible_students_count}","${r.total_applications_submitted}","${r.placed_students_count}","${r.placement_percentage}%","${r.average_department_ctc || 0}","${r.highest_department_ctc || 0}"\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="PlacementPro_Departments_Report.csv"');
      return res.send(csv);
    }

    res.status(400).json({ success: false, message: 'Invalid report type specified. Allowed: students, companies, departments.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPlacementAnalytics,
  exportReport
};
