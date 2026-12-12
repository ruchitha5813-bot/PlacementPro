-- ============================================================
-- PlacementPro – Development Sample Data
-- Target: placementpro_db (MySQL 8.0)
-- Credentials note: All sample passwords are encrypted with bcrypt
-- Admin: Admin@123 | Recruiter: Recruiter@123 | Student: Student@123
-- ============================================================

-- 1. Placement Policies
INSERT INTO placement_policies (policy_key, policy_name, policy_value, description) VALUES
('MAX_ACTIVE_OFFERS_ALLOWED', 'Maximum Active Offers Allowed', '2', 'Number of simultaneous offers a student can hold before accepting one.'),
('APPLICATION_WITHDRAWAL_ALLOWED', 'Allow Application Withdrawal', 'true', 'Allows students to withdraw applications prior to shortlist stage.'),
('MIN_STUDENT_PROFILE_COMPLETION_FOR_APPLY', 'Min Profile Completion Percentage', '75', 'Minimum profile percentage required to submit job applications.'),
('DEFAULT_OFFER_ACCEPTANCE_WINDOW_DAYS', 'Default Offer Acceptance Window (Days)', '7', 'Number of calendar days a student has to accept an issued offer.')
ON DUPLICATE KEY UPDATE policy_value = VALUES(policy_value);

-- 2. Departments
INSERT INTO departments (id, code, name, description) VALUES
(1, 'CSE', 'Computer Science and Engineering', 'Department of Computer Science & Engineering'),
(2, 'ISE', 'Information Science and Engineering', 'Department of Information Science & Engineering'),
(3, 'ECE', 'Electronics and Communication Engineering', 'Department of Electronics & Communication'),
(4, 'EEE', 'Electrical and Electronics Engineering', 'Department of Electrical & Electronics'),
(5, 'MECH', 'Mechanical Engineering', 'Department of Mechanical Engineering'),
(6, 'CIVIL', 'Civil Engineering', 'Department of Civil Engineering')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 3. Skills
INSERT INTO skills (name, category) VALUES
('Data Structures & Algorithms', 'TECHNICAL'),
('Python', 'LANGUAGE'),
('JavaScript', 'LANGUAGE'),
('Java', 'LANGUAGE'),
('C++', 'LANGUAGE'),
('React.js', 'TECHNICAL'),
('Node.js', 'TECHNICAL'),
('MySQL / SQL', 'TECHNICAL'),
('Cloud Computing / AWS', 'TECHNICAL'),
('Docker / Kubernetes', 'TOOL'),
('Machine Learning', 'TECHNICAL'),
('System Design', 'TECHNICAL'),
('Effective Communication', 'SOFT_SKILL'),
('Problem Solving', 'SOFT_SKILL')
ON DUPLICATE KEY UPDATE category = VALUES(category);

-- 4. Announcements
INSERT INTO announcements (title, content, target_role)
SELECT 'Campus Placement Season 2026 Commences', 'All eligible final year students are requested to complete profile verification and upload updated resumes before upcoming Tier-1 company drives.', 'ALL'
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE title = 'Campus Placement Season 2026 Commences');

INSERT INTO announcements (title, content, target_role)
SELECT 'Google Campus Recruitment Drive Announced', 'Google India has published SDE-1 opportunities for CSE and ISE branches. Review eligibility requirements and register before the deadline.', 'STUDENT'
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE title = 'Google Campus Recruitment Drive Announced');

INSERT INTO announcements (title, content, target_role)
SELECT 'Placement Drive Schedule Notice for Recruiters', 'Please submit your recruitment round structures and interviewer allocations 48 hours before drive dates.', 'RECRUITER'
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE title = 'Placement Drive Schedule Notice for Recruiters');
