const bcrypt = require('bcryptjs');
const { pool, getDbConfig } = require('../config/db');

async function seed() {
  const config = getDbConfig();
  if (process.env.SEED_ALLOW_WRITES !== 'true' || !/(?:_test|_demo)$/i.test(config.database)) {
    throw new Error('Seeding is blocked. Set SEED_ALLOW_WRITES=true and use a disposable DB_NAME ending in _test or _demo.');
  }
  const connection = await pool.getConnection();

  console.log('Starting seed process for PlacementPro...');

  try {
    // Hash passwords
    const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
    const recruiterPasswordHash = await bcrypt.hash('Recruiter@123', 10);
    const studentPasswordHash = await bcrypt.hash('Student@123', 10);

    // 1. Placement PoliciesS
    console.log('Seeding placement policies...');
    const policies = [
      ['MAX_ACTIVE_OFFERS_ALLOWED', 'Maximum Active Offers Allowed', '2', 'Number of simultaneous offers a student can hold before accepting one.'],
      ['APPLICATION_WITHDRAWAL_ALLOWED', 'Allow Application Withdrawal', 'true', 'Allows students to withdraw applications prior to shortlist stage.'],
      ['MIN_STUDENT_PROFILE_COMPLETION_FOR_APPLY', 'Min Profile Completion Percentage', '75', 'Minimum profile percentage required to submit job applications.'],
      ['DEFAULT_OFFER_ACCEPTANCE_WINDOW_DAYS', 'Default Offer Acceptance Window (Days)', '7', 'Number of calendar days a student has to accept an issued offer.']
    ];
    for (const [key, name, val, desc] of policies) {
      await connection.query(
        `INSERT INTO placement_policies (policy_key, policy_name, policy_value, description)
         VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE policy_value = VALUES(policy_value), description = VALUES(description)`,
        [key, name, val, desc]
      );
    }

    // 2. Departments
    console.log('Seeding departments...');
    const depts = [
      ['CSE', 'Computer Science and Engineering', 'Department of Computer Science & Engineering'],
      ['ISE', 'Information Science and Engineering', 'Department of Information Science & Engineering'],
      ['ECE', 'Electronics and Communication Engineering', 'Department of Electronics & Communication'],
      ['EEE', 'Electrical and Electronics Engineering', 'Department of Electrical & Electronics'],
      ['MECH', 'Mechanical Engineering', 'Department of Mechanical Engineering'],
      ['CIVIL', 'Civil Engineering', 'Department of Civil Engineering']
    ];
    for (const [code, name, desc] of depts) {
      await connection.query(
        `INSERT INTO departments (code, name, description) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
        [code, name, desc]
      );
    }
    const [deptRows] = await connection.query('SELECT id, code FROM departments');
    const deptMap = Object.fromEntries(deptRows.map(r => [r.code, r.id]));

    // 3. Skills
    console.log('Seeding skills...');
    const skillsList = [
      ['Data Structures & Algorithms', 'TECHNICAL'],
      ['Python', 'LANGUAGE'],
      ['JavaScript', 'LANGUAGE'],
      ['Java', 'LANGUAGE'],
      ['C++', 'LANGUAGE'],
      ['React.js', 'TECHNICAL'],
      ['Node.js', 'TECHNICAL'],
      ['MySQL / SQL', 'TECHNICAL'],
      ['Cloud Computing / AWS', 'TECHNICAL'],
      ['Docker / Kubernetes', 'TOOL'],
      ['Machine Learning', 'TECHNICAL'],
      ['System Design', 'TECHNICAL'],
      ['Effective Communication', 'SOFT_SKILL'],
      ['Problem Solving', 'SOFT_SKILL']
    ];
    for (const [name, cat] of skillsList) {
      await connection.query(
        `INSERT INTO skills (name, category) VALUES (?, ?) ON DUPLICATE KEY UPDATE category = VALUES(category)`,
        [name, cat]
      );
    }
    const [skillRows] = await connection.query('SELECT id, name FROM skills');
    const skillMap = Object.fromEntries(skillRows.map(r => [r.name, r.id]));

    // 4. Admin User
    console.log('Seeding admin user...');
    await connection.query(
      `INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, 'ADMIN', 1)
       ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
      ['admin@placementpro.edu', adminPasswordHash]
    );

    // 5. Companies
    console.log('Seeding companies...');
    const companiesData = [
      ['Google India', 'https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?w=128&q=80', 'Multinational technology company specializing in internet-related services.', 'https://google.com', 'Technology / Software', 'Bengaluru, Karnataka', 'campus-india@google.com', '+91 80 6721 8000', 'APPROVED'],
      ['Microsoft India', 'https://images.unsplash.com/photo-1642132652806-932d0ff0c7c3?w=128&q=80', 'Global leader in software, cloud computing and personal computing.', 'https://microsoft.com', 'Cloud & Enterprise', 'Hyderabad, Telangana', 'university-recruiting@microsoft.com', '+91 40 6695 0000', 'APPROVED'],
      ['Amazon Web Services', 'https://images.unsplash.com/photo-1523474255658-4061674702cd?w=128&q=80', 'World most comprehensive and broadly adopted cloud platform.', 'https://aws.amazon.com', 'Cloud Infrastructure', 'Bengaluru, Karnataka', 'aws-campus-india@amazon.com', '+91 80 4335 3000', 'APPROVED'],
      ['Infosys Limited', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=128&q=80', 'Global leader in next-generation digital services and consulting.', 'https://infosys.com', 'IT Services & Consulting', 'Bengaluru, Karnataka', 'talent.acquisition@infosys.com', '+91 80 2852 0261', 'APPROVED'],
      ['NextGen Robotics AI', 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=128&q=80', 'Autonomous robotics and industrial computer vision startup.', 'https://nextgenrobotics.io', 'Robotics & AI', 'Pune, Maharashtra', 'careers@nextgenrobotics.io', '+91 20 6688 1122', 'PENDING']
    ];

    const companyMap = {};
    for (const [name, logo, desc, web, ind, loc, email, phone, status] of companiesData) {
      await connection.query(
        `INSERT INTO companies (name, logo, description, website, industry, location, official_email, contact_phone, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE description = VALUES(description), status = VALUES(status), location = VALUES(location)`,
        [name, logo, desc, web, ind, loc, email, phone, status]
      );
    }
    const [compRows] = await connection.query('SELECT id, name FROM companies');
    compRows.forEach(c => { companyMap[c.name] = c.id; });

    // 6. Recruiters
    console.log('Seeding recruiters...');
    const recruitersData = [
      ['recruiter.google@placementpro.edu', 'Google India', 'Lead Campus Talent Acquisition', '+91 98450 11223'],
      ['recruiter.msft@placementpro.edu', 'Microsoft India', 'University Relations Manager', '+91 98450 44556'],
      ['recruiter.amzn@placementpro.edu', 'Amazon Web Services', 'Senior Technical Recruiter', '+91 98450 77889'],
      ['recruiter.infosys@placementpro.edu', 'Infosys Limited', 'Regional Campus Hiring Lead', '+91 98450 99001']
    ];

    const recruiterMap = {};
    for (const [email, compName, desig, phone] of recruitersData) {
      await connection.query(
        `INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, 'RECRUITER', 1)
         ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
        [email, recruiterPasswordHash]
      );
      const [[user]] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
      await connection.query(
        `INSERT INTO recruiters (user_id, company_id, designation, official_phone, is_authorized)
         VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE designation = VALUES(designation), is_authorized = 1`,
        [user.id, companyMap[compName], desig, phone]
      );
      const [[recruiter]] = await connection.query('SELECT id FROM recruiters WHERE user_id = ?', [user.id]);
      recruiterMap[compName] = recruiter.id;
    }

    // 7. Students & Academic Records
    console.log('Seeding students & academic records...');
    const studentsData = [
      {
        email: 'alex.cse@placementpro.edu',
        usn: '1PP21CS001',
        name: 'Alex Johnson',
        dept: 'CSE',
        gradYear: 2026,
        sem: 7,
        cgpa: 8.95,
        tenth: 92.50,
        twelfth: 91.00,
        backlogs: 0,
        totalBacklogs: 0,
        phone: '+91 91234 56780',
        skills: ['Data Structures & Algorithms', 'Python', 'React.js', 'Node.js', 'MySQL / SQL']
      },
      {
        email: 'priya.ise@placementpro.edu',
        usn: '1PP21IS042',
        name: 'Priya Sharma',
        dept: 'ISE',
        gradYear: 2026,
        sem: 7,
        cgpa: 8.40,
        tenth: 88.00,
        twelfth: 86.50,
        backlogs: 0,
        totalBacklogs: 0,
        phone: '+91 91234 56781',
        skills: ['Java', 'Cloud Computing / AWS', 'Data Structures & Algorithms', 'System Design']
      },
      {
        email: 'rohan.ece@placementpro.edu',
        usn: '1PP21EC088',
        name: 'Rohan Verma',
        dept: 'ECE',
        gradYear: 2026,
        sem: 7,
        cgpa: 7.60,
        tenth: 84.00,
        twelfth: 82.00,
        backlogs: 0,
        totalBacklogs: 0,
        phone: '+91 91234 56782',
        skills: ['C++', 'Python', 'Problem Solving', 'Effective Communication']
      },
      {
        email: 'ananya.cse@placementpro.edu',
        usn: '1PP21CS015',
        name: 'Ananya Iyer',
        dept: 'CSE',
        gradYear: 2026,
        sem: 7,
        cgpa: 9.30,
        tenth: 96.00,
        twelfth: 95.00,
        backlogs: 0,
        totalBacklogs: 0,
        phone: '+91 91234 56783',
        skills: ['Data Structures & Algorithms', 'Machine Learning', 'Python', 'React.js']
      },
      {
        email: 'vikram.mech@placementpro.edu',
        usn: '1PP21ME050',
        name: 'Vikram Patel',
        dept: 'MECH',
        gradYear: 2026,
        sem: 7,
        cgpa: 6.80,
        tenth: 76.50,
        twelfth: 74.00,
        backlogs: 1,
        totalBacklogs: 1,
        phone: '+91 91234 56784',
        skills: ['Problem Solving', 'Effective Communication']
      }
    ];

    const studentMap = {};
    for (const s of studentsData) {
      await connection.query(
        `INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, 'STUDENT', 1)
         ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
        [s.email, studentPasswordHash]
      );
      const [[user]] = await connection.query('SELECT id FROM users WHERE email = ?', [s.email]);

      await connection.query(
        `INSERT INTO students (user_id, usn, full_name, phone, department_id, graduation_year, current_semester, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), is_verified = 1`,
        [user.id, s.usn, s.name, s.phone, deptMap[s.dept], s.gradYear, s.sem]
      );
      const [[student]] = await connection.query('SELECT id FROM students WHERE user_id = ?', [user.id]);
      studentMap[s.email] = student.id;

      await connection.query(
        `INSERT INTO academic_records (student_id, tenth_percentage, twelfth_percentage, degree_cgpa, active_backlogs, total_backlogs, verified_by_admin)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE degree_cgpa = VALUES(degree_cgpa), active_backlogs = VALUES(active_backlogs)`,
        [student.id, s.tenth, s.twelfth, s.cgpa, s.backlogs, s.totalBacklogs]
      );

      // Student Resumes
      await connection.query(
        `INSERT INTO resumes (student_id, title, file_path, file_size, mime_type, is_primary)
         VALUES (?, 'Primary Technical Resume.pdf', 'uploads/resumes/sample_resume.pdf', 1048576, 'application/pdf', 1)`,
        [student.id]
      );

      // Student Skills
      for (const skillName of s.skills) {
        if (skillMap[skillName]) {
          await connection.query(
            `INSERT INTO student_skills (student_id, skill_id, proficiency_level) VALUES (?, ?, 'ADVANCED')
             ON DUPLICATE KEY UPDATE proficiency_level = 'ADVANCED'`,
            [student.id, skillMap[skillName]]
          );
        }
      }
    }

    // 8. Job Postings & Eligibility Criteria & Placement Drives
    console.log('Seeding job postings & drives...');
    const jobsData = [
      {
        company: 'Google India',
        title: 'Software Development Engineer (SDE-1)',
        desc: 'Design, develop, test, and deploy robust, high-performance distributed software systems.',
        location: 'Bengaluru / Hyderabad',
        empType: 'FULL_TIME',
        ctc: 24.50,
        vacancies: 6,
        deadline: '2026-12-30 23:59:59',
        status: 'PUBLISHED',
        minCgpa: 8.0,
        maxBacklogs: 0,
        tenth: 80.0,
        twelfth: 80.0,
        gradYear: 2026,
        eligibleDepts: ['CSE', 'ISE'],
        driveVenue: 'College Auditorium & Online Assessment Portal',
        driveDate: '2026-12-15'
      },
      {
        company: 'Microsoft India',
        title: 'Cloud Solution Engineer / SDE',
        desc: 'Build next-generation Azure enterprise cloud systems and intelligent distributed services.',
        location: 'Bengaluru / Noida',
        empType: 'FULL_TIME',
        ctc: 18.00,
        vacancies: 10,
        deadline: '2026-12-28 23:59:59',
        status: 'PUBLISHED',
        minCgpa: 7.5,
        maxBacklogs: 0,
        tenth: 75.0,
        twelfth: 75.0,
        gradYear: 2026,
        eligibleDepts: ['CSE', 'ISE', 'ECE'],
        driveVenue: 'Campus Placement Center Hall 2',
        driveDate: '2026-12-18'
      },
      {
        company: 'Amazon Web Services',
        title: 'Systems Development Engineer (Cloud)',
        desc: 'Maintain, automate, scale, and optimize mission-critical cloud infrastructure services.',
        location: 'Hyderabad / Chennai',
        empType: 'FULL_TIME',
        ctc: 16.50,
        vacancies: 8,
        deadline: '2026-12-25 23:59:59',
        status: 'PUBLISHED',
        minCgpa: 7.0,
        maxBacklogs: 0,
        tenth: 70.0,
        twelfth: 70.0,
        gradYear: 2026,
        eligibleDepts: ['CSE', 'ISE', 'ECE', 'EEE'],
        driveVenue: 'Online Virtual Campus Drive',
        driveDate: '2026-12-20'
      },
      {
        company: 'Infosys Limited',
        title: 'Specialist Programmer (Digital)',
        desc: 'Full stack development, cloud microservices and agile software engineering.',
        location: 'Pan India',
        empType: 'FULL_TIME',
        ctc: 6.50,
        vacancies: 25,
        deadline: '2026-12-22 23:59:59',
        status: 'PUBLISHED',
        minCgpa: 6.0,
        maxBacklogs: 1,
        tenth: 60.0,
        twelfth: 60.0,
        gradYear: 2026,
        eligibleDepts: ['CSE', 'ISE', 'ECE', 'EEE', 'MECH', 'CIVIL'],
        driveVenue: 'Infosys Campus Connect Virtual',
        driveDate: '2026-12-12'
      }
    ];

    const jobMap = {};
    const driveMap = {};

    for (const j of jobsData) {
      const companyId = companyMap[j.company];
      const recruiterId = recruiterMap[j.company];

      const [res] = await connection.query(
        `INSERT INTO job_postings (company_id, recruiter_id, title, description, location, employment_type, ctc, vacancies, application_deadline, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [companyId, recruiterId, j.title, j.desc, j.location, j.empType, j.ctc, j.vacancies, j.deadline, j.status]
      );
      const jobId = res.insertId;
      jobMap[j.title] = jobId;

      // Eligibility Criteria
      const [eligRes] = await connection.query(
        `INSERT INTO eligibility_criteria (job_id, min_cgpa, max_active_backlogs, max_history_backlogs, min_tenth_percentage, min_twelfth_percentage, graduation_year)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [jobId, j.minCgpa, j.maxBacklogs, j.maxBacklogs, j.tenth, j.twelfth, j.gradYear]
      );
      const eligId = eligRes.insertId;

      for (const deptCode of j.eligibleDepts) {
        await connection.query(
          `INSERT INTO eligibility_departments (eligibility_id, department_id) VALUES (?, ?)`,
          [eligId, deptMap[deptCode]]
        );
      }

      // Placement Drive
      const [driveRes] = await connection.query(
        `INSERT INTO placement_drives (job_id, company_id, title, drive_date, start_time, end_time, venue, status, instructions)
         VALUES (?, ?, ?, ?, '09:00:00', '18:00:00', ?, 'UPCOMING', 'Please bring your college ID card, formal attire, and 2 hard copies of your primary resume.')`,
        [jobId, companyId, `${j.company} Campus Recruitment 2026`, j.driveDate, j.driveVenue]
      );
      const driveId = driveRes.insertId;
      driveMap[j.title] = driveId;

      // Dynamic Recruitment Rounds for each drive
      const rounds = [
        [driveId, 1, 'Online Aptitude & Coding Test', 'CODING', 'Automated HackerRank assessment with 2 coding problems and 20 CS fundamentals MCQs.', '2026-12-15', '09:30:00', '11:00:00', 'Online Test Portal', 100, 60],
        [driveId, 2, 'Technical Interview Round 1', 'TECHNICAL_INTERVIEW', 'In-depth evaluation of DSA, Core Operating Systems, DBMS and Project Architecture.', '2026-12-15', '13:00:00', '15:30:00', 'Google Meet Room A', 100, 70],
        [driveId, 3, 'HR & Leadership Evaluation', 'HR_INTERVIEW', 'Behavioral round examining culture fit, teamwork, adaptability and communication.', '2026-12-15', '16:00:00', '17:30:00', 'Google Meet Room B', 50, 30],
        [driveId, 4, 'Final Selection & Offer Release', 'FINAL_SELECTION', 'Executive confirmation and release of formal campus placement offer letter.', '2026-12-16', '10:00:00', '11:00:00', 'Placement Hall 1', 100, 50]
      ];

      for (const r of rounds) {
        await connection.query(
          `INSERT INTO recruitment_rounds (drive_id, round_number, name, round_type, description, round_date, start_time, end_time, venue_or_link, max_marks, qualifying_marks, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...r, r[1] === 1 ? 1 : 0]
        );
      }
    }

    // 9. Applications & Progression
    console.log('Seeding applications & pipeline progression...');
    const sdeJobId = jobMap['Software Development Engineer (SDE-1)'];
    const sdeDriveId = driveMap['Software Development Engineer (SDE-1)'];

    // Get resume ids for students
    const [resumes] = await connection.query('SELECT id, student_id FROM resumes');
    const resumeMap = Object.fromEntries(resumes.map(r => [r.student_id, r.id]));

    // Student Alex applies for Google SDE
    const alexStudentId = studentMap['alex.cse@placementpro.edu'];
    const priyaStudentId = studentMap['priya.ise@placementpro.edu'];
    const ananyaStudentId = studentMap['ananya.cse@placementpro.edu'];

    // Alex Application -> Shortlisted -> Round 1 -> Round 2 -> Round 3 -> Offer
    const [alexApp] = await connection.query(
      `INSERT INTO applications (student_id, job_id, resume_id, status) VALUES (?, ?, ?, 'OFFER_ACCEPTED')`,
      [alexStudentId, sdeJobId, resumeMap[alexStudentId]]
    );
    const alexAppId = alexApp.insertId;

    // Priya Application -> Shortlisted -> Round 1 -> Round 2 -> In Progress
    const [priyaApp] = await connection.query(
      `INSERT INTO applications (student_id, job_id, resume_id, status) VALUES (?, ?, ?, 'IN_PROGRESS')`,
      [priyaStudentId, sdeJobId, resumeMap[priyaStudentId]]
    );
    const priyaAppId = priyaApp.insertId;

    // Ananya Application -> Shortlisted -> Round 1 -> Round 2 -> Round 3 -> Selected -> Offered
    const [ananyaApp] = await connection.query(
      `INSERT INTO applications (student_id, job_id, resume_id, status) VALUES (?, ?, ?, 'OFFERED')`,
      [ananyaStudentId, sdeJobId, resumeMap[ananyaStudentId]]
    );
    const ananyaAppId = ananyaApp.insertId;

    // Get rounds for Google Drive
    const [googleRounds] = await connection.query('SELECT id, round_number FROM recruitment_rounds WHERE drive_id = ? ORDER BY round_number ASC', [sdeDriveId]);
    const r1 = googleRounds.find(r => r.round_number === 1).id;
    const r2 = googleRounds.find(r => r.round_number === 2).id;
    const r3 = googleRounds.find(r => r.round_number === 3).id;

    // Round 1 Candidates
    const [alexRc1] = await connection.query(`INSERT INTO round_candidates (round_id, application_id, status) VALUES (?, ?, 'SHORTLISTED')`, [r1, alexAppId]);
    const [priyaRc1] = await connection.query(`INSERT INTO round_candidates (round_id, application_id, status) VALUES (?, ?, 'SHORTLISTED')`, [r1, priyaAppId]);
    const [ananyaRc1] = await connection.query(`INSERT INTO round_candidates (round_id, application_id, status) VALUES (?, ?, 'SHORTLISTED')`, [r1, ananyaAppId]);

    // Round 1 Results
    await connection.query(
      `INSERT INTO round_results (round_candidate_id, round_id, application_id, marks_obtained, is_qualified, feedback, technical_score, communication_score, decision_remarks, is_published)
       VALUES (?, ?, ?, 92.00, 1, 'Outstanding DSA problem solving and clean time complexity analysis.', 95.0, 90.0, 'Progressed to Technical Interview', 1)`,
      [alexRc1.insertId, r1, alexAppId]
    );
    await connection.query(
      `INSERT INTO round_results (round_candidate_id, round_id, application_id, marks_obtained, is_qualified, feedback, technical_score, communication_score, decision_remarks, is_published)
       VALUES (?, ?, ?, 85.00, 1, 'Solved both coding questions within time limit.', 85.0, 85.0, 'Progressed to Technical Interview', 1)`,
      [priyaRc1.insertId, r1, priyaAppId]
    );
    await connection.query(
      `INSERT INTO round_results (round_candidate_id, round_id, application_id, marks_obtained, is_qualified, feedback, technical_score, communication_score, decision_remarks, is_published)
       VALUES (?, ?, ?, 98.00, 1, 'Flawless optimal solution in record time.', 100.0, 95.0, 'Top percentile score', 1)`,
      [ananyaRc1.insertId, r1, ananyaAppId]
    );

    // Round 2 Candidates
    const [alexRc2] = await connection.query(`INSERT INTO round_candidates (round_id, application_id, status) VALUES (?, ?, 'SHORTLISTED')`, [r2, alexAppId]);
    const [priyaRc2] = await connection.query(`INSERT INTO round_candidates (round_id, application_id, status) VALUES (?, ?, 'ATTENDED')`, [r2, priyaAppId]);
    const [ananyaRc2] = await connection.query(`INSERT INTO round_candidates (round_id, application_id, status) VALUES (?, ?, 'SHORTLISTED')`, [r2, ananyaAppId]);

    // Round 2 Results
    await connection.query(
      `INSERT INTO round_results (round_candidate_id, round_id, application_id, marks_obtained, is_qualified, feedback, technical_score, communication_score, decision_remarks, is_published)
       VALUES (?, ?, ?, 88.00, 1, 'Solid systems and database design fundamentals.', 90.0, 86.0, 'Strong hire recommendation', 1)`,
      [alexRc2.insertId, r2, alexAppId]
    );
    await connection.query(
      `INSERT INTO round_results (round_candidate_id, round_id, application_id, marks_obtained, is_qualified, feedback, technical_score, communication_score, decision_remarks, is_published)
       VALUES (?, ?, ?, 94.00, 1, 'Exceptional modular code design and concurrency handling.', 96.0, 92.0, 'Progressed to leadership round', 1)`,
      [ananyaRc2.insertId, r2, ananyaAppId]
    );

    // Offers
    console.log('Seeding campus placement offers...');
    const googleCompId = companyMap['Google India'];
    // Offer for Alex
    await connection.query(
      `INSERT INTO offers (application_id, student_id, job_id, company_id, designation, ctc, salary_breakdown, issue_date, acceptance_deadline, status, decision_timestamp, decision_remarks)
       VALUES (?, ?, ?, ?, 'Software Development Engineer - I', 24.50, ?, '2026-11-20', '2026-12-05', 'ACCEPTED', CURRENT_TIMESTAMP, 'Accepted offer formally via PlacementPro portal.')`,
      [alexAppId, alexStudentId, sdeJobId, googleCompId, JSON.stringify({ base: '18.00 LPA', joiningBonus: '3.00 LPA', esops: '3.50 LPA' })]
    );

    // Offer for Ananya
    await connection.query(
      `INSERT INTO offers (application_id, student_id, job_id, company_id, designation, ctc, salary_breakdown, issue_date, acceptance_deadline, status, decision_timestamp, decision_remarks)
       VALUES (?, ?, ?, ?, 'Software Development Engineer - I', 24.50, ?, '2026-11-25', '2026-12-10', 'ISSUED', NULL, 'Offer letter released, awaiting student acceptance.')`,
      [ananyaAppId, ananyaStudentId, sdeJobId, googleCompId, JSON.stringify({ base: '18.00 LPA', joiningBonus: '3.00 LPA', esops: '3.50 LPA' })]
    );

    // 10. Announcements & Notifications
    console.log('Seeding announcements and notifications...');
    await connection.query(
      `INSERT INTO announcements (title, content, target_role) VALUES
       ('Campus Placement Season 2026 Commences', 'All eligible final year students are requested to complete profile verification and upload updated resumes before upcoming Tier-1 company drives.', 'ALL'),
       ('Google Campus Recruitment Drive Announced', 'Google India has published SDE-1 opportunities for CSE and ISE branches. Review eligibility requirements and register before the deadline.', 'STUDENT'),
       ('Placement Drive Schedule Notice for Recruiters', 'Please submit your recruitment round structures and interviewer allocations 48 hours before drive dates.', 'RECRUITER')`
    );

    // Notifications for Alex
    const [[alexUser]] = await connection.query('SELECT user_id FROM students WHERE id = ?', [alexStudentId]);
    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type, is_read, link) VALUES
       (?, 'Congratulations on your Google Offer!', 'You have formally accepted the offer for Software Development Engineer - I at Google India.', 'OFFER', 0, '/student/offers'),
       (?, 'Round 2 Results Published', 'Your Technical Interview Round 1 evaluation has been published with score 88/100.', 'ROUND', 1, '/student/applications')`,
      [alexUser.user_id, alexUser.user_id]
    );

    console.log('\n=== Seeding Completed Successfully! ===\n');
    console.log('Seed completed. Demo passwords are intentionally not printed.');

  } catch (err) {
    console.error(`[Seed] Failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error(`[Seed] Refused: ${error.message}`);
  process.exitCode = 1;
});
