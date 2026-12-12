const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../app');
const { pool } = require('../config/db');

describe('PlacementPro End-to-End Acceptance Test', () => {
  let adminToken;
  let adminRefreshToken;
  let studentToken;
  let rejectedStudentToken;
  let studentUser;
  let recruiterToken;
  let recruiterUser;
  let createdCompanyId;
  let createdJobId;
  let createdDriveId;
  let round1Id;
  let round2Id;
  let round3Id;
  let round4Id;
  let round5Id;
  let createdApplicationId;
  let rejectedApplicationId;
  let createdOfferId;

  const testTimestamp = Date.now();
  const testStudentEmail = `e2e.student.${testTimestamp}@placementpro.edu`;
  const testRecruiterEmail = `e2e.recruiter.${testTimestamp}@techcorp.com`;
  const testAdditionalRecruiterEmail = `e2e.recruiter.extra.${testTimestamp}@techcorp.com`;
  const testRejectedStudentEmail = `e2e.rejected.student.${testTimestamp}@placementpro.edu`;
  const testRejectedStudentUSN = `1PP22IS${Math.floor(100 + Math.random() * 900)}`;
  const testCompanyName = `TechCorp AI Global ${testTimestamp}`;
  const testUSN = `1PP22CS${Math.floor(100 + Math.random() * 900)}`;

  afterAll(async () => {
    await pool.end();
  });

  // STEP 1: Admin logs in
  test('STEP 1: Admin logs in successfully', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@placementpro.edu', password: 'Admin@123' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('ADMIN');
    adminToken = res.body.data.accessToken;
    adminRefreshToken = res.body.data.refreshToken;
    expect(adminToken).toBeDefined();
    expect(adminRefreshToken).toBeDefined();
  });

  test('STEP 1A: Refresh tokens rotate and logout revokes the current refresh token', async () => {
    const refresh = await request(app).post('/api/auth/refresh-token').send({ token: adminRefreshToken });
    expect(refresh.status).toBe(200);
    adminToken = refresh.body.data.accessToken;
    adminRefreshToken = refresh.body.data.refreshToken;
    const logout = await request(app).post('/api/auth/logout').send({ token: adminRefreshToken });
    expect(logout.status).toBe(200);
    const revoked = await request(app).post('/api/auth/refresh-token').send({ token: adminRefreshToken });
    expect(revoked.status).toBe(401);
  });

  // STEP 2: Admin creates departments and configures policies
  test('STEP 2: Admin verifies departments & updates placement policies', async () => {
    const deptRes = await request(app)
      .get('/api/admin/departments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deptRes.status).toBe(200);
    expect(deptRes.body.data.length).toBeGreaterThan(0);

    const policyRes = await request(app)
      .get('/api/admin/policies')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(policyRes.status).toBe(200);
    expect(policyRes.body.data.length).toBeGreaterThan(0);
  });

  // STEP 3 & 4: Student registers and academic details are saved in MySQL
  test('STEP 3 & 4: Student registers with profile & academic record saved in MySQL', async () => {
    const registerPayload = {
      fullName: 'David Matrix',
      usn: testUSN,
      email: testStudentEmail,
      password: 'Student@123',
      phone: '+91 99887 76655',
      departmentId: 1, // CSE
      graduationYear: 2026,
      currentSemester: 7,
      degreeCgpa: 8.85,
      tenthPercentage: 91.5,
      twelfthPercentage: 89.0,
      activeBacklogs: 0,
      totalBacklogs: 0
    };

    const res = await request(app)
      .post('/api/auth/register-student')
      .send(registerPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    studentToken = res.body.data.accessToken;
    studentUser = res.body.data.user;

    // Verify record in MySQL database
    const [dbStudent] = await pool.query('SELECT * FROM students WHERE usn = ?', [testUSN]);
    expect(dbStudent.length).toBe(1);
    const [dbUser] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [studentUser.id]);
    expect(dbUser[0].password_hash).not.toBe(registerPayload.password);
    expect(await bcrypt.compare(registerPayload.password, dbUser[0].password_hash)).toBe(true);

    const [dbAcademic] = await pool.query('SELECT * FROM academic_records WHERE student_id = ?', [dbStudent[0].id]);
    expect(dbAcademic.length).toBe(1);
    expect(parseFloat(dbAcademic[0].degree_cgpa)).toBe(8.85);

    // Upload a test resume
    const [resumeRes] = await pool.query(
      `INSERT INTO resumes (student_id, title, file_path, file_size, is_primary)
       VALUES (?, 'David_Matrix_Resume.pdf', 'uploads/resumes/david_resume.pdf', 1048576, 1)`,
      [dbStudent[0].id]
    );
    expect(resumeRes.insertId).toBeDefined();
  });

  // STEP 5: Recruiter registers a company
  test('STEP 5: Recruiter registers company (status initially PENDING)', async () => {
    const res = await request(app)
      .post('/api/auth/register-recruiter')
      .send({
        companyName: testCompanyName,
        industry: 'Cloud Infrastructure & AI',
        location: 'Bengaluru, India',
        email: testRecruiterEmail,
        password: 'Recruiter@123',
        designation: 'Head of Campus Talent',
        officialPhone: '+91 80 4455 6677',
        website: ''
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    recruiterToken = res.body.data.accessToken;
    recruiterUser = res.body.data.user;
    createdCompanyId = recruiterUser.companyId;

    // Verify in MySQL that status is PENDING
    const [dbComp] = await pool.query('SELECT status FROM companies WHERE id = ?', [createdCompanyId]);
    expect(dbComp[0].status).toBe('PENDING');
  });

  // STEP 6: Admin approves the company
  test('STEP 6: Admin approves company registration', async () => {
    const res = await request(app)
      .put(`/api/admin/companies/${createdCompanyId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED', remarks: 'Verified corporate partner credentials' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify company status in MySQL is now APPROVED
    const [dbComp] = await pool.query('SELECT status FROM companies WHERE id = ?', [createdCompanyId]);
    expect(dbComp[0].status).toBe('APPROVED');
  });

  // STEP 7, 8, 9: Recruiter creates job posting with eligibility and drive
  test('STEP 7, 8 & 9: Recruiter creates job posting with criteria and drive', async () => {
    const jobPayload = {
      title: 'Full Stack Cloud Engineer',
      description: 'Build enterprise microservices and scalable distributed applications.',
      location: 'Bengaluru',
      employmentType: 'FULL_TIME',
      ctc: 21.0,
      vacancies: 4,
      applicationDeadline: '2026-12-31 23:59:59',
      responsibilities: 'Design and deploy scalable APIs and responsive UIs.',
      eligibility: {
        minCgpa: 8.0,
        maxActiveBacklogs: 0,
        maxHistoryBacklogs: 0,
        minTenthPercentage: 75.0,
        minTwelfthPercentage: 75.0,
        graduationYear: 2026,
        departmentIds: [1] // CSE
      },
      drive: {
        title: `${testCompanyName} Campus Hiring 2026`,
        driveDate: '2026-12-24',
        venue: 'Auditorium Hall 1 & Online Assessment',
        rounds: [
          { roundNumber: 1, name: 'Resume Screening', roundType: 'CUSTOM', maxMarks: 100, qualifyingMarks: 60 },
          { roundNumber: 2, name: 'Aptitude Test', roundType: 'APTITUDE', maxMarks: 100, qualifyingMarks: 60 },
          { roundNumber: 3, name: 'Technical Interview', roundType: 'TECHNICAL_INTERVIEW', maxMarks: 100, qualifyingMarks: 70 },
          { roundNumber: 4, name: 'Coding Assessment', roundType: 'CODING', maxMarks: 100, qualifyingMarks: 65 },
          { roundNumber: 5, name: 'HR Interview', roundType: 'HR_INTERVIEW', maxMarks: 50, qualifyingMarks: 30 }
        ]
      }
    };

    const res = await request(app)
      .post('/api/recruiters/jobs')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send(jobPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    createdJobId = res.body.data.jobId;
    createdDriveId = res.body.data.driveId;

    const approval = await request(app)
      .put(`/api/admin/jobs/${createdJobId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVE', remarks: 'Reviewed for the end-to-end test.' });
    expect(approval.status).toBe(200);
    const [jobRows] = await pool.query('SELECT status FROM job_postings WHERE id = ?', [createdJobId]);
    expect(jobRows[0].status).toBe('PUBLISHED');

    // Fetch rounds from database
    const [rounds] = await pool.query(
      'SELECT id, round_number, name FROM recruitment_rounds WHERE drive_id = ? ORDER BY round_number ASC',
      [createdDriveId]
    );
    expect(rounds.length).toBe(5);
    round1Id = rounds[0].id;
    round2Id = rounds[1].id;
    round3Id = rounds[2].id;
    round4Id = rounds[3].id;
    round5Id = rounds[4].id;
    expect(rounds.map(round => round.name)).toEqual([
      'Resume Screening', 'Aptitude Test', 'Technical Interview', 'Coding Assessment', 'HR Interview'
    ]);
  });

  test('STEP 9A: Editing a published posting sends it back for admin review', async () => {
    const edit = await request(app)
      .put(`/api/recruiters/jobs/${createdJobId}`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ description: 'Updated role description submitted for approval.' });
    expect(edit.status).toBe(200);
    const [editedJob] = await pool.query('SELECT status FROM job_postings WHERE id = ?', [createdJobId]);
    expect(editedJob[0].status).toBe('PENDING_APPROVAL');
    const approve = await request(app)
      .put(`/api/admin/jobs/${createdJobId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVE', remarks: 'Updated description reviewed.' });
    expect(approve.status).toBe(200);
  });

  // STEP 10 & 11: Student views job and backend verifies eligibility
  test('STEP 10 & 11: Student views job & automatic eligibility engine checks criteria', async () => {
    const res = await request(app)
      .get(`/api/jobs/${createdJobId}/check-eligibility`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isEligible).toBe(true);
    expect(res.body.data.breakdown.length).toBeGreaterThanOrEqual(6);
  });

  // STEP 12 & 13: Student submits application & saved in MySQL
  test('STEP 12 & 13: Student submits application (saved in MySQL with APPLIED status)', async () => {
    const res = await request(app)
      .post(`/api/jobs/${createdJobId}/apply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    createdApplicationId = res.body.data.applicationId;

    const [dbApp] = await pool.query('SELECT status FROM applications WHERE id = ?', [createdApplicationId]);
    expect(dbApp[0].status).toBe('APPLIED');
  });

  test('STEP 13A: A second eligible student applies for the rejection-path check', async () => {
    const registration = await request(app)
      .post('/api/auth/register-student')
      .send({
        fullName: 'Taylor Rejected Candidate', usn: testRejectedStudentUSN,
        email: testRejectedStudentEmail, password: 'RejectedStudent@123',
        departmentId: 1, graduationYear: 2026, currentSemester: 7,
        degreeCgpa: 9.1, tenthPercentage: 91, twelfthPercentage: 90,
        activeBacklogs: 0, totalBacklogs: 0
      });
    expect(registration.status).toBe(201);
    rejectedStudentToken = registration.body.data.accessToken;
    const studentId = registration.body.data.user.studentId;
    const [resume] = await pool.query(
      `INSERT INTO resumes (student_id, title, file_path, file_size, is_primary)
       VALUES (?, 'Rejection_Test_Resume.pdf', 'uploads/resumes/rejection_test.pdf', 1000, 1)`,
      [studentId]
    );
    const application = await request(app)
      .post(`/api/jobs/${createdJobId}/apply`)
      .set('Authorization', `Bearer ${rejectedStudentToken}`)
      .send({});
    expect(application.status).toBe(201);
    rejectedApplicationId = application.body.data.applicationId;
    expect(resume.insertId).toBeDefined();
  });

  // STEP 14 & 15: Recruiter views application and shortlists candidate
  test('STEP 14 & 15: Recruiter views applicants and shortlists student into Round 1', async () => {
    const listRes = await request(app)
      .get(`/api/recruiters/jobs/${createdJobId}/applicants`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThan(0);

    const shortlistRes = await request(app)
      .post(`/api/recruiters/applications/${createdApplicationId}/shortlist`)
      .set('Authorization', `Bearer ${recruiterToken}`);

    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.success).toBe(true);

    const rejectedShortlist = await request(app)
      .post(`/api/recruiters/applications/${rejectedApplicationId}/shortlist`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(rejectedShortlist.status).toBe(200);

    // Verify candidate is now enrolled in Round 1
    const [roundCands] = await pool.query(
      'SELECT id, status FROM round_candidates WHERE round_id = ? AND application_id = ?',
      [round1Id, createdApplicationId]
    );
    expect(roundCands.length).toBe(1);
    expect(roundCands[0].status).toBe('INVITED');
  });

  // STEP 16, 17, 18, 19: Evaluate Resume Screening and verify rejection stops progression
  test('STEP 16–19: Round results progress qualified students and stop rejected students', async () => {
    // Fetch candidate record for Round 1
    const [roundCands] = await pool.query(
      'SELECT id FROM round_candidates WHERE round_id = ? AND application_id = ?',
      [round1Id, createdApplicationId]
    );
    const rc1Id = roundCands[0].id;

    // Evaluate Round 1 (Score 90 / 100 -> Pass)
    const evalRes = await request(app)
      .post(`/api/rounds/${round1Id}/evaluate`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        roundCandidateId: rc1Id,
        applicationId: createdApplicationId,
        marksObtained: 90.0,
        isQualified: true,
        feedback: 'Excellent algorithmic efficiency and speed.'
      });
    expect(evalRes.status).toBe(200);

    const [rejectedRoundCandidate] = await pool.query(
      'SELECT id FROM round_candidates WHERE round_id = ? AND application_id = ?',
      [round1Id, rejectedApplicationId]
    );
    const rejectRes = await request(app)
      .post(`/api/rounds/${round1Id}/evaluate`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        roundCandidateId: rejectedRoundCandidate[0].id,
        applicationId: rejectedApplicationId,
        marksObtained: 20,
        isQualified: false,
        feedback: 'Did not meet the screening threshold.'
      });
    expect(rejectRes.status).toBe(200);

    // Publish Round 1 Results
    const pubRes = await request(app)
      .post(`/api/rounds/${round1Id}/publish-results`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.progressedCount).toBe(1);

    // Candidate should now automatically exist in Round 2!
    const [round2Cands] = await pool.query(
      'SELECT id, status FROM round_candidates WHERE round_id = ? AND application_id = ?',
      [round2Id, createdApplicationId]
    );
    expect(round2Cands.length).toBe(1);
    expect(round2Cands[0].status).toBe('INVITED');
    const [rejectedApp] = await pool.query('SELECT status FROM applications WHERE id = ?', [rejectedApplicationId]);
    expect(rejectedApp[0].status).toBe('REJECTED');
    const [rejectedLaterRound] = await pool.query(
      'SELECT id FROM round_candidates WHERE application_id = ? AND round_id <> ?',
      [rejectedApplicationId, round1Id]
    );
    expect(rejectedLaterRound).toHaveLength(0);
  });

  // STEP 20 & 21: Aptitude -> Technical -> Coding -> HR -> Final Selection
  test('STEP 20 & 21: Progress through all configured rounds and report final selection', async () => {
    const progression = [
      { id: round2Id, marks: 85, feedback: 'Passed aptitude assessment.' },
      { id: round3Id, marks: 85, feedback: 'Strong technical interview.' },
      { id: round4Id, marks: 88, feedback: 'Passed coding assessment.' },
      { id: round5Id, marks: 45, feedback: 'Strong HR interview.' }
    ];
    for (const stage of progression) {
      const [candidate] = await pool.query(
        'SELECT id FROM round_candidates WHERE round_id = ? AND application_id = ?',
        [stage.id, createdApplicationId]
      );
      expect(candidate).toHaveLength(1);
      if (stage.id === round3Id) {
        const interview = await request(app)
          .post('/api/interviews/schedule')
          .set('Authorization', `Bearer ${recruiterToken}`)
          .send({ roundId: stage.id, applicationId: createdApplicationId,
            scheduledDate: '2026-12-24', startTime: '10:00:00', endTime: '11:00:00',
            mode: 'ONLINE', meetingLink: 'https://meet.google.com/test-room' });
        expect(interview.status).toBe(201);
      }
      const evaluation = await request(app)
        .post(`/api/rounds/${stage.id}/evaluate`)
        .set('Authorization', `Bearer ${recruiterToken}`)
        .send({ roundCandidateId: candidate[0].id, applicationId: createdApplicationId,
          marksObtained: stage.marks, isQualified: true, feedback: stage.feedback });
      expect(evaluation.status).toBe(200);
      const published = await request(app)
        .post(`/api/rounds/${stage.id}/publish-results`)
        .set('Authorization', `Bearer ${recruiterToken}`);
      expect(published.status).toBe(200);
    }
    const [dbApp] = await pool.query('SELECT status FROM applications WHERE id = ?', [createdApplicationId]);
    expect(dbApp[0].status).toBe('SELECTED');
    const studentApplications = await request(app)
      .get('/api/students/applications')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentApplications.status).toBe(200);
    const tracked = studentApplications.body.data.find(app => Number(app.applicationId) === Number(createdApplicationId));
    expect(tracked.applicationStatus).toBe('SELECTED');
    expect(tracked.rounds.map(round => round.roundName)).toEqual([
      'Resume Screening', 'Aptitude Test', 'Technical Interview', 'Coding Assessment', 'HR Interview'
    ]);
  }, 30000);

  // STEP 22 & 23: Recruiter generates an offer
  test('STEP 22 & 23: Recruiter releases formal placement offer to selected student', async () => {
    const offerPayload = {
      applicationId: createdApplicationId,
      designation: 'Cloud Software Engineer - I',
      ctc: 21.0,
      salaryBreakdown: { base: '16.0 LPA', bonus: '2.5 LPA', esops: '2.5 LPA' },
      acceptanceDeadline: '2026-12-31'
    };

    const res = await request(app)
      .post('/api/offers')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send(offerPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    createdOfferId = res.body.data.offerId;

    // Application status should now be OFFERED
    const [dbApp] = await pool.query('SELECT status FROM applications WHERE id = ?', [createdApplicationId]);
    expect(dbApp[0].status).toBe('OFFERED');
  });

  // STEP 24: Student views and accepts offer
  test('STEP 24: Student accepts offer via portal (verifies placement policy)', async () => {
    const res = await request(app)
      .post(`/api/students/offers/${createdOfferId}/decision`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ decision: 'ACCEPTED', remarks: 'Delighted to accept this campus placement offer!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify in MySQL
    const [dbOffer] = await pool.query('SELECT status FROM offers WHERE id = ?', [createdOfferId]);
    expect(dbOffer[0].status).toBe('ACCEPTED');

    const [dbApp] = await pool.query('SELECT status FROM applications WHERE id = ?', [createdApplicationId]);
    expect(dbApp[0].status).toBe('OFFER_ACCEPTED');
  });

  // STEP 25: Admin views updated placement statistics
  test('STEP 25: Admin views updated real-time placement statistics from MySQL views', async () => {
    const res = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.metrics.placedStudents).toBeGreaterThan(0);
  });

  // STEP 26: All important activities are visible in audit logs
  test('STEP 26: Audit logs verify full lifecycle traceability', async () => {
    const res = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const actions = res.body.data.map(l => l.action);
    expect(actions).toContain('STUDENT_REGISTER');
    expect(actions).toContain('RECRUITER_REGISTER');
    expect(actions).toContain('COMPANY_APPROVED');
    expect(actions).toContain('JOB_APPLICATION');
    expect(actions).toContain('CANDIDATE_SHORTLIST');
    expect(actions).toContain('OFFER_ACCEPTED');
  });

  test('STEP 27: Admin edits a drive and revokes then restores recruiter authorization', async () => {
    const driveList = await request(app)
      .get('/api/admin/drives')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(driveList.status).toBe(200);
    const testDrive = driveList.body.data.find(drive => Number(drive.id) === Number(createdDriveId));
    expect(testDrive).toBeDefined();
    const driveUpdate = await request(app)
      .put(`/api/admin/drives/${createdDriveId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: `${testCompanyName} Admin Updated Drive`, driveDate: '2026-12-25' });
    expect(driveUpdate.status).toBe(200);

    const recruiterList = await request(app)
      .get('/api/admin/recruiters')
      .set('Authorization', `Bearer ${adminToken}`);
    const testRecruiter = recruiterList.body.data.find(item => item.email === testRecruiterEmail);
    expect(testRecruiter).toBeDefined();
    const revoke = await request(app)
      .put(`/api/admin/recruiters/${testRecruiter.id}/access`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isAuthorized: false });
    expect(revoke.status).toBe(200);
    const blocked = await request(app)
      .get('/api/recruiters/dashboard')
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(blocked.status).toBe(403);
    const restore = await request(app)
      .put(`/api/admin/recruiters/${testRecruiter.id}/access`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isAuthorized: true });
    expect(restore.status).toBe(200);
  });

  test('STEP 28: New recruiter joining an existing company needs separate admin authorization', async () => {
    const registration = await request(app)
      .post('/api/auth/register-recruiter')
      .send({
        companyName: testCompanyName,
        industry: 'Cloud Infrastructure & AI',
        location: 'Bengaluru, India',
        email: testAdditionalRecruiterEmail,
        password: 'RecruiterExtra@123',
        designation: 'Additional Campus Recruiter',
        officialPhone: '+91 80 4455 6678',
        website: ''
      });
    expect(registration.status).toBe(201);
    expect(registration.body.data.user.companyStatus).toBe('APPROVED');
    expect(registration.body.data.user.isAuthorized).toBe(false);
    const blocked = await request(app)
      .get('/api/recruiters/dashboard')
      .set('Authorization', `Bearer ${registration.body.data.accessToken}`);
    expect(blocked.status).toBe(403);
    const deniedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: testAdditionalRecruiterEmail, password: 'RecruiterExtra@123' });
    expect(deniedLogin.status).toBe(403);

    const recruiterList = await request(app)
      .get('/api/admin/recruiters')
      .set('Authorization', `Bearer ${adminToken}`);
    const pendingRecruiter = recruiterList.body.data.find(item => item.email === testAdditionalRecruiterEmail);
    expect(pendingRecruiter).toBeDefined();
    const authorization = await request(app)
      .put(`/api/admin/recruiters/${pendingRecruiter.id}/access`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isAuthorized: true });
    expect(authorization.status).toBe(200);
    const recruiterLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: testAdditionalRecruiterEmail, password: 'RecruiterExtra@123' });
    expect(recruiterLogin.status).toBe(200);
    const allowed = await request(app)
      .get('/api/recruiters/dashboard')
      .set('Authorization', `Bearer ${recruiterLogin.body.data.accessToken}`);
    expect(allowed.status).toBe(200);
  });
});
