# PlacementPro – Development Progress Tracker

## Project Overview
**PlacementPro** – Campus Recruitment Multi-Round Selection Pipeline System.
Production-grade full-stack web application with React + Vite frontend, Node.js + Express.js backend, and a fully normalized MySQL 8 database with views, stored procedures, triggers, indexes, and transactions.

---

## Current Status & Summary
- **Current Phase:** Phase 6 – Frontend React SaaS Application Development
- **MySQL Server Status:** Dedicated MySQL 8.0 Server running on port `3307`, data directory `mysql-data/`
- **Database `placementpro_db`:** Initialized with all 29 normalized tables, 5 analytical views, 4 stored procedures, 4 triggers, performance indexes, and seed data.
- **Backend REST API:** Fully implemented with Express, Helmet, CORS, Multer, JWT, RBAC, Rate Limiting, Audit logs, In-app & Email notifications.
- **Backend Integration Tests:** 12/12 passing (`tests/api.test.js`).

---

## Modules Status

| Module | Status | Details |
|---|---|---|
| Workspace & Environment Setup | Completed | Node.js v26.13.1, MySQL 8 on port 3307 |
| Database Schema (3NF, InnoDB) | Completed | 29 tables, foreign keys, check constraints, unique keys |
| Views, Procedures, Triggers, Indexes | Completed | 5 views, 4 stored procedures, 4 triggers, performance indexes |
| Database Seed Data | Completed | Fully realistic seed data for Admin, Recruiters, Students, Jobs |
| Backend Core & Auth (JWT, RBAC) | Completed | JWT authentication, role-based protection, refresh tokens |
| Student Profile & Documents | Completed | Academic records, skills, multi-resume management, authenticated download |
| Company & Recruiter Management | Completed | Profile, verification, job creation with eligibility |
| Job Postings & Placement Drives | Completed | Drives, vacancies, deadlines, branch rules |
| Automatic Eligibility Engine | Completed | Stored procedure `sp_evaluate_student_eligibility` with condition breakdown |
| Student Application Management | Completed | Unique student-job constraint, application tracker, withdrawal |
| Multi-Round Recruitment Pipeline | Completed | Dynamic rounds, candidate progression, sequence enforcement |
| Interview Scheduling & Evaluation | Completed | Conflict detection, marks validation (0 <= marks <= max), feedback |
| Final Selection & Offer Management | Completed | Offer generation, student acceptance window, college offer limits |
| Notifications & Announcements | Completed | In-app notification center, announcements, email hooks |
| Admin Dashboard & System Control | Completed | Student verification, company review, policies, audit log |
| Reports & Analytics Engine | Completed | MySQL view aggregations, salary chart, funnel, CSV export |
| Frontend React SaaS Application | In Progress | React + Vite, Tailwind CSS, Lucide icons, Recharts |
| End-to-End Integration & Tests | Pending | Critical E2E Acceptance test workflow |

---

## Next Immediate Steps
1. Initialize frontend with `package.json` (Vite, React, Tailwind CSS, Lucide React, Recharts, Axios, React Router DOM).
2. Install frontend packages.
3. Configure Tailwind CSS and Vite proxy.
4. Implement API service layer, AuthContext, NotificationContext, and responsive layout.
5. Implement Student, Recruiter, Admin, and Landing views.

## Verified Inspection and Current Work (2026-11-27)

The checklist above is stale: the listed frontend dependencies, Vite/Tailwind configuration, API client, auth/notification contexts, public landing page, and student/recruiter/admin page files already exist. Inspection confirmed that route and controller files are present for authentication, jobs/applications, student records, recruiter tools, configurable rounds, interviews, offers, notifications, administration, and analytics. The SQL directory contains schema definitions for 29 tables, five views, four procedures, and four triggers. File presence does not confirm database connectivity or that every workflow works end to end.

Prioritized remaining work:

1. Fix confirmed frontend/backend integration mismatches and remove displayed sample credentials or fabricated metrics.
2. Review each frontend API call against backend response shapes and role permissions; fix broken interactions.
3. Review security-sensitive backend access and data ownership, then verify builds and safe API checks.
4. Run the full database-backed end-to-end flow only against a disposable test database, after confirming its configuration.

Changes made in this pass:

- Removed unused fabricated public dashboard figures and hard-coded demo usernames/passwords from the landing page.
- Added authenticated `GET /api/announcements`; it filters notices using the role from the verified JWT. The student dashboard now uses this endpoint instead of the admin-only announcement route, which previously caused its `Promise.all` data load to fail with 403.
- Removed sample fallback CGPA and profile-completion values from the student dashboard.
- Corrected CORS handling so origins outside the configured allowlist are rejected instead of silently allowed.

Validation status: `npm.cmd run build` succeeded after rerunning with the required filesystem access. Vite reported a large JavaScript chunk (863.48 kB), which is a performance improvement opportunity rather than a build failure. `node --check` succeeded for `backend/app.js` and the new announcement route. Backend integration/E2E suites have not been run: the E2E suite writes records and updates application state in MySQL, so it must only be run with an explicitly disposable test database. Never run `db:init` or seed scripts against the existing database as part of routine verification.

## Frontend / Backend Integration Audit (continued 2026-11-27)

Audited all 74 frontend Axios call sites against the backend routers and controller handlers, plus native download/navigation requests. Fixed mismatches found:

- Session handling now persists both access and refresh tokens for login and registration. Expired access tokens trigger the existing refresh endpoint and retry the original request. Invalid refresh tokens clear the session, and the login screen explains an expired session.
- Protected resume downloads (student profile, recruiter applicant review, and pipeline) and analytics CSV exports now use the Axios client so JWT headers are sent. Download errors show a toast.
- The recruiter offer form initializes the salary from the selected candidate's actual job CTC and sends only compensation components the recruiter entered. It no longer supplies invented salary breakdown amounts.
- Removed hard-coded demo account autofill controls from login.
- Added `backend/tests/safeRoutes.test.js`; it verifies the health endpoint, unauthenticated notification access, and the CORS allowlist without querying MySQL.

Verification performed:

- Frontend production build passed after allowing the required Vite filesystem access. Vite still warns that the JS bundle is approximately 866 kB minified.
- Database-free API tests passed: 3 tests in `tests/safeRoutes.test.js`.
- Node syntax checks passed for `app.js`, `announcementRoutes.js`, `authController.js`, and `middleware/auth.js`.
- A scan found no remaining native `/api/...` resume links or `window.open` API requests.

Files modified across these passes: `backend/app.js`, `backend/routes/announcementRoutes.js`, `backend/routes/recruiterRoutes.js`, `backend/controllers/jobController.js`, `backend/controllers/recruiterController.js`, `backend/tests/safeRoutes.test.js`, `frontend/src/App.jsx`, `frontend/src/services/api.js`, `frontend/src/context/AuthContext.jsx`, `frontend/src/pages/LandingPage.jsx`, `frontend/src/pages/auth/LoginPage.jsx`, `frontend/src/pages/auth/RegisterStudentPage.jsx`, `frontend/src/pages/auth/RegisterRecruiterPage.jsx`, `frontend/src/pages/admin/PlacementAnalyticsPage.jsx`, `frontend/src/pages/recruiter/CreateJobPage.jsx`, `frontend/src/pages/recruiter/JobApplicantsPage.jsx`, `frontend/src/pages/recruiter/ManageJobsPage.jsx`, `frontend/src/pages/recruiter/OfferManagementPage.jsx`, `frontend/src/pages/recruiter/RecruitmentPipelinePage.jsx`, `frontend/src/pages/student/StudentDashboard.jsx`, and `frontend/src/pages/student/StudentProfile.jsx`.

Known gaps from the audit:

- The existing `tests/api.test.js` is not safe to run against an unknown database: its application call assumes the newest job already has an application, but if it does not, the endpoint can create one. The end-to-end suite creates users, resumes, jobs, applications, interviews, rounds, offers, and status changes. Database configuration is loaded from the ignored local environment file with a development database fallback; it was not inspected, and no isolated test database has been confirmed. Neither suite was run.
- Job editing, an admin job-approval workflow, recruiter access management, and placement-drive editing do not have matching frontend/backend endpoints in the current route inventory.
- Full browser flows and response-shape verification against a live API/database remain incomplete. The build and safe route tests do not prove those workflows work.

Exact next step: continue the route-by-route response and form audit, then implement the next missing admin workflow. Before database-backed tests, create and verify an isolated disposable test database without changing `placementpro_db` or `mysql-data`.

## TiDB Cloud Compatibility and Safe Initialization (2026-11-27)

Prepared the backend for TiDB Cloud's MySQL-compatible endpoint without connecting to or changing a database:

- Replaced local MySQL defaults with required `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`; port defaults to 4000 and TLS is mandatory. Optional CA path is supported. Startup checks the selected database and requires TiDB CHECK constraints to be enabled. Database health is available at `GET /api/health/database` and returns only a generic status.
- Reworked `backend/seeders/initDb.js` to target only the configured database, and apply only tables, views, and indexes. It never runs procedures, triggers, or seed data, and closes its pool on completion.
- Made the 29 schema table declarations additive (`CREATE TABLE IF NOT EXISTS`) and removed database selection, foreign-key toggling, and all table drops. Views use `CREATE OR REPLACE`; indexes use `CREATE INDEX IF NOT EXISTS`.
- Marked stored procedure and trigger SQL as reference-only for TiDB. Added application-level eligibility evaluation and explicit lifecycle audit/history writes for application, offer, and round-result changes. Offer revocation now checks recruiter company ownership and performs updates in a transaction.
- Made the SQL sample announcement inserts rerunnable. The JavaScript demo seeder now uses the configured TLS pool, requires an explicit write opt-in and a `_test` or `_demo` database name, and no longer prints demo passwords. Its broader demo dataset is not fully idempotent; do not rerun it on an already seeded database.
- Added an offline database-health test.

Verification actually run:

- `node --check` passed for the 12 changed backend JavaScript files.
- `npm.cmd test -- --runInBand tests/safeRoutes.test.js` passed: 4 database-free tests. It did not open a database connection.
- Frontend production build passed. Vite reports the main JavaScript chunk is 868.56 kB minified.
- Static schema scan found 29 additive table declarations and no database/table reset directives.

Not verified against TiDB: no TiDB credentials/configuration have been provided in the local environment, no network/database connection was attempted, and no initialization or seed script was run. The existing local `backend/.env` was left untouched. Update it locally with the TiDB endpoint/user/password/database and TLS settings; do not paste credentials into chat. The cluster's `tidb_enable_check_constraint` setting must be enabled before application startup or initialization.

Known remaining work: live TiDB compatibility/initialization verification after connection details are configured; verify all existing production records and migration compatibility before any schema apply; make the JavaScript demo seeder fully idempotent; finish the previously identified admin job approval and placement-drive management workflows; continue frontend form/button and live response-shape verification. No database-backed or end-to-end suite was run because a separate disposable test database has not been configured and verified.

Files changed in this pass: `backend/config/db.js`, `backend/server.js`, `backend/app.js`, `backend/.env.example`, `backend/seeders/initDb.js`, `backend/seeders/seed.js`, `backend/services/eligibilityService.js`, `backend/services/lifecycleService.js`, `backend/controllers/jobController.js`, `backend/controllers/recruiterController.js`, `backend/controllers/roundController.js`, `backend/controllers/offerController.js`, `backend/controllers/studentController.js`, `backend/tests/safeRoutes.test.js`, `database/schema.sql`, `database/views.sql`, `database/indexes.sql`, `database/procedures.sql`, `database/triggers.sql`, and `database/seed_data.sql`.

Exact next development step: set TiDB Cloud connection settings in the local ignored `backend/.env`, enable CHECK constraints in the TiDB cluster, then verify a read-only connection using the database health/startup check. Only after confirming a separately disposable test database should database-backed migration and E2E checks be considered.

## Admin Dashboard Completion Follow-up (2026-11-28)

Continued from the existing implementation without resetting or changing database records:

- Fixed missing `UserCheck` and `Calendar` icon imports on the admin overview and removed duplicated summary cards. The remaining dashboard cards and charts use the existing overview and analytics APIs.
- Added a visible job-review filter for pending, approved, rejected, and all postings. The page now shows eligibility criteria and only offers review actions for pending jobs. Rejecting requires a reason in the UI and API.
- Completed admin placement-drive creation using existing approved/published jobs that do not already have a drive. The UI explains that application deadlines and eligibility remain controlled by the job posting; backend validation now checks date/time formats and job approval status. Existing drive edit behavior remains available.
- Added a useful connection error when login cannot reach the API while retaining server-provided login messages.

Verification this follow-up:

- Frontend production build passed (Vite reports the existing 910.03 kB minified JavaScript chunk warning).
- Database-free API checks passed (4 tests); admin controller and routes passed `node --check`.
- A read-only TLS metadata query guarded on the configured database name ending in `_test`/`_demo` confirmed the selected database identity and exact match of all 29 schema table declarations. No records, schema, or migrations were changed.
- Database-writing E2E/API suites were not rerun in this follow-up. The prior section records their earlier results; newly added drive creation and historical job filters have not been exercised through a browser or database-backed API test in this pass.
- Browser automation remains unavailable. The admin UI is production-build verified, not browser-flow verified.
- Final live checks: `/api/health` and `/api/health/database` returned HEALTHY/connected; the Vite `/api/health` proxy returned HTTP 200, and `/login` returned HTTP 200. The backend was already listening on port 5000 (a second startup correctly hit `EADDRINUSE` after confirming TiDB connection).

## Admin Login HTTP 500 Follow-up (2026-11-28)

Root cause reproduced and fixed:

- The reported browser origin is `http://localhost:5174`, while the backend CORS allowlist previously allowed `localhost:5173` but not `localhost:5174`.
- A browser-style `OPTIONS /api/auth/login` preflight from port 5174 returned HTTP 500 before the login controller was reached. A request without an Origin header succeeded, isolating the failure to CORS rather than the account lookup, bcrypt, JWT, or refresh-token insert.
- Added localhost and 127.0.0.1 port 5174 to the existing allowlist. Disallowed CORS origins now return HTTP 403 and safe structured server logs include request method/path and error code/message without request bodies or tokens.
- The supplied admin exists in the connected test-named database, is active, has role ADMIN, and the supplied password matches its bcrypt hash. No account creation/reset was needed.

Verification:

- Read-only account/auth table checks passed; no account or existing record was updated.
- `OPTIONS` through the live Vite proxy at port 5174 now returns 204 with `Access-Control-Allow-Origin: http://localhost:5174`.
- Admin `POST /api/auth/login` through that proxy, with the browser Origin header, returned 200, success=true, role ADMIN, and both tokens present. Authenticated `GET /api/auth/me` returned ADMIN. The test refresh token was revoked immediately afterward.
- Backend syntax checks passed. `tests/safeRoutes.test.js` passed 5/5, including allowed 5174 preflight and rejected external origin behavior.
- Frontend production build passed; the existing ~910 kB minified bundle warning remains. The React login code stores tokens and routes ADMIN to `/admin/dashboard`; an actual browser redirect was not automated.
- Backend and database health both returned HEALTHY after restarting the backend with the fix.

## Follow-up: Recruiter Job Editing

Implemented the previously missing job-edit flow. The recruiter jobs page links to a prefilled edit form; the form updates the job, eligibility criteria/departments, and placement-drive details. The backend update runs in a transaction and checks that the posting belongs to the authenticated recruiter’s company. Existing rounds are left intact. The single-job endpoint now limits unpublished job details to the owning recruiter or an admin.

The frontend build passed after this change; backend syntax checks and the database-free API suite passed again. The flow has not been exercised against MySQL because the development database must remain untouched. The remaining inventory gaps are admin job approval, recruiter access management, and placement-drive editing. Keep the database-backed workflow gated on a separately verified disposable database.

## Admin Workflows, Authentication, and Pipeline Verification (2026-11-28)

This section supersedes the earlier unverified-gap notes above. The configured test-named TiDB target was checked and all listed workflows below were tested there.

Implemented without schema changes:

- Admin job review: recruiter-created jobs wait in `PENDING_APPROVAL`; approval publishes them and rejection returns them to drafts with the admin note in the recruiter notification and audit log. Editing a published job sends it back for review.
- Admin recruiter access page for account activation and recruiter authorization. New recruiters joining an existing company require separate admin authorization; login gives a pending-access response and disabled authorization is enforced on protected API requests.
- Admin placement-drive listing and editing for date, time, venue, instructions, and status.
- Admin routes/pages/sidebar links for the three workflows.
- Removed fallback JWT signing secrets; startup now requires configured signing keys of at least 32 characters. Refresh tokens are stored as SHA-256 hashes, rotated on refresh, and revoked on logout. New/reset passwords require at least eight characters.
- Blank optional recruiter website values are normalized before URL validation.

Verification:

- Read-only TiDB check connected over TLS. All 29 expected tables and all expected schema columns were present; 42 foreign-key references, 132 index entries, and enabled CHECK constraints were reported. No migration, reset, or record deletion was run.
- `npm test -- --runInBand`: 36 tests passed across safe routes, API integration, and E2E workflows. E2E covered authentication and bcrypt hashing, refresh rotation/logout, recruiter registration with a blank website, company/job approval, job editing, recruiter access revocation/restoration, drive editing, and the full five-stage sequence (Resume Screening → Aptitude Test → Technical Interview → Coding Assessment → HR Interview → Selected → Offer Accepted). A second candidate was rejected at screening and had no later-round record.
- Frontend production build passed; the minified JavaScript bundle is about 886 kB and Vite warns it exceeds 500 kB. There is no frontend test script, and browser automation was unavailable. The Vite server returned HTTP 200 during a local check.
- The existing server on port 5000 reported healthy API/database endpoints. The updated backend also started on port 5001 and reported healthy; temporary test servers were then stopped.

Database-backed test suites append uniquely named test users and workflow records and do not clean them up. They targeted the configured `_test`/`_demo` database only. Production records were not targeted or deleted; no credentials were printed.

To run after stopping any old process occupying port 5000, use two terminals:

1. `cd backend` then `npm start`
2. `cd frontend` then `npm run dev`

The frontend runs at `http://localhost:5173` and proxies API requests to port 5000. Check `/api/health` and `/api/health/database` before using the site.
