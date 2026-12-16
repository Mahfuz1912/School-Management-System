# SUPA Campus — Multi-Tenant SaaS School Management System

A full-stack, multi-tenant **SaaS School Management System** built with **Next.js 16 (App Router + `proxy.ts`)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, **Prisma ORM**, **PostgreSQL (Supabase)**, **Supabase Auth & Storage**, and **Microsoft Playwright** for end-to-end testing.

Every approved school receives an isolated workspace, custom quota limits, role-scoped portals, and a dedicated root-level public portal (`/<school-slug>`).

---

## Tech Stack

- **Framework:** Next.js `16.2.12` (App Router, `proxy.ts` middleware, webpack production build)
- **Language & Validation:** TypeScript `5`, Zod `4`
- **UI & Styling:** React `19`, Tailwind CSS `v4`, shadcn/ui (Radix UI), Lucide icons, Sonner toasts
- **Database & ORM:** PostgreSQL (Supabase) + Prisma `5.22`
- **Auth & Sessions:**
  - App-level HS256 HTTP-only `session` JWT (`jose`)
  - Supabase Google OAuth PKCE (Super Admin, Buyer/Admin, Staff)
  - Supabase Phone SMS OTP (Parent / Guardian)
  - `bcryptjs` password hashing + student account lockout protection
- **Storage & Email:** Supabase Storage (`profile-photos`, `school-logos`, `carousel-slides`), Resend transactional email (`RESEND_API_KEY` optional)
- **Rate Limiting:** Upstash Redis REST (`UPSTASH_REDIS_REST_*`) with automatic in-memory fallback
- **Testing:** Node built-in test runner (`npm test`) & Microsoft Playwright (`npm run test:e2e`)

---

## SaaS Packages & Core Workflows

### 1. Main Landing Page (`/`)
- **Navbar Controls:**
  - **Logged out:** Shows only **2** entry logins — **Super Admin** (`/super-admin/login`) and **Buyer Login** (`/onboarding`), plus mobile hamburger drawer (`MobileLandingNav`).
  - **Logged in:** Automatically toggles to **Profile Icon** (linking `ADMIN` buyers to `/account` and `SUPER_ADMIN` to `/super-admin/dashboard`) and **Logout** (clears both Supabase browser auth and `session` cookie).
- **Hero Section:**
  - Left column: CTA buttons (**Choose a Package** → `#plans`, **Buyer Login** → `/onboarding`, **Super Admin** → `/super-admin/login`) and live platform counters (`Approved Schools`, `Active Students`, `Teachers & Admins`).
  - Right column: Quick-access launchpad cards (**Purchase School Portal**, **Super Admin Console**) and platform feature snapshot.
- **Interactive Sections:**
  - **3-Step Onboarding (`#how-it-works`)** & **6-Card Capabilities (`#features`)**
  - **Role Showcase (`#roles`):** Interactive tabs (`School Admin`, `Headteacher`, `Teacher`, `Student`, `Parent / Guardian`) with role-specific capabilities and login link.
  - **Pricing (`#plans`):** `Monthly Billing` / `Yearly Billing` (`2 Months Free`) toggle across **14-Day Free Trial** (`৳0`), **Starter Campus** (`৳1,500/mo` · `৳15,000/yr`), **Pro Campus** (`৳3,500/mo` · `৳35,000/yr`), and **Enterprise Group** (`৳7,500/mo` · `৳75,000/yr`), passing `?plan=<TIER>&billing=<CYCLE>` to `/onboarding`.
  - **Approved Schools Directory (`#schools`):** Live search by school name, EIIN, address, or slug, with direct **Portal** (`/<slug>`), **Sign In** (`/<slug>/login`), and **Results** (`/<slug>/result-lookup`) buttons.
  - **FAQ (`#faq`):** Expandable accordion.

### 2. Buyer Onboarding (`/onboarding`) & SaaS Buyer Dashboard (`/account`)
- **Mandatory Buyer Auth (`/onboarding`):** Buyers must sign in via **Continue with Google** (Google `G` icon) or **Create Account / Existing Account** (Full Name, Email, Password `min 6 chars`) before submitting a school application.
- **One School Per Email Rule:** Each buyer email can register **1 school** (`POST /api/saas/onboarding` enforces `409 Conflict` if an email already owns a school). Additional package changes are handled as **Upgrades** or **Renewals** on that school.
- **School Application Inputs:** School Name, EIIN / School Code, live availability-checked Portal URL Slug (`/<slug>`, blocking reserved words), Address, Phone, Principal Name, Package & Billing Cycle selector, and Payment Reference Note.
- **SaaS Buyer Dashboard (`/account`):**
  - **KPI Summary:** `Total Approved Spend (৳)`, `Total Packages Bought`, `Active Schools`, `Pending Approvals`.
  - **My Registered School:** Status badge (`PENDING`, `TRIAL`, `ACTIVE`, `SUSPENDED`, `REJECTED`), active plan, student/staff quota usage, **Open School Admin** (sets active school session & navigates to `/<slug>/admin/dashboard`), **Public Portal** (`/<slug>`), and **Upgrade / Renew** modal (`POST /api/saas/upgrade`).
  - **Package Purchase & Billing History:** Full ledger of every `NEW_SCHOOL`, `UPGRADE`, and `RENEWAL` order (`SchoolPurchase` model) with printable **Receipt** dialog.

### 3. Root-Level School Portals (`/<slug>`) & School-Scoped URLs
- **Public Microsite (`/<slug>`):** Branded campus page showing school logo, EIIN, motto, principal, image carousel, public `ALL` notices, contact details, **Login** (`/<slug>/login`), and **Check Results** (`/<slug>/result-lookup`). Legacy `/s/<slug>` URLs redirect automatically to `/<slug>`.
- **School-Scoped Role URLs (`proxy.ts` rewrite):** All tenant role dashboards work under the school slug (e.g., `/<slug>/admin/dashboard`, `/<slug>/headteacher/dashboard`, `/<slug>/teacher/dashboard`, `/<slug>/student/dashboard`, `/<slug>/parent/dashboard`). `DashboardShell` prefixes sidebar links automatically and `proxy.ts` blocks cross-school slug access.
- **School-Locked Result Lookup:** Clicking **Results / Check Results** from `/<slug>` opens `/result-lookup?school=<slug>`, which locks the view strictly to that school (no dropdown listing other schools). Direct `/result-lookup` shows the global school selector dropdown.

---

## All Page Routes, Inputs & Actions

### Public, Auth & Onboarding Pages
| Route | Purpose | Key Inputs & Buttons |
| --- | --- | --- |
| `/` | SaaS Landing Page | Billing toggle (`Monthly` / `Yearly`), Role tabs, School search input, FAQ accordion, `Super Admin` & `Buyer Login` (or `Profile` + `Logout`) |
| `/onboarding` | Buyer Auth & School Setup | `Continue with Google`, `Create Account` / `Existing Account` (`Full Name`, `Email`, `Password`), Package/Cycle cards, `School Name`, `EIIN`, `Slug` (live check), `Address`, `Phone`, `Principal`, `Payment Note`, `Submit` |
| `/account` | Buyer Account & Billing | `Upgrade / Renew` modal (`Type`, `Cycle`, `Package`, `Payment Reference`), `Open School Admin` → `/<slug>/admin/dashboard`, `Public Portal`, `Receipt` → `Print`, `Logout` |
| `/login` | Unified 5-Role Portal Login | Role selector (`Admin`, `Headteacher`, `Teacher`, `Student`, `Parent`). **Admin:** Google OAuth (direct login for existing admins, EIIN modal for new) + Email/Password. **Headteacher/Teacher:** Sign In / Register (Google or Email+Password). **Student:** `School Code`, `Student ID`, `Password` + forced first-login password change modal. **Parent:** `Phone (+880/01...)` → `Send OTP` → `Verify OTP` |
| `/super-admin/login` | Super Admin Login | `Sign in with Google (Super Admin)`, `Email`, `Password`, `Sign In to Super Admin` |
| `/register` | Staff Password Setup | `Verify with Google`, `Email`, `Continue`, `Full Name`, `Phone`, `Password` |
| `/result-lookup` | Guardian Result Portal | Locked school badge (if `?school=<slug>`) or `School` select (global), `Guardian Phone Number`, `Student ID`, `Class`, `Section`, `Search` → report card + monthly attendance |
| `/[slug]` | School Public Microsite | Carousel, public notices, `Login` (`/[slug]/login`), `Check Results` (`/[slug]/result-lookup`) |
| `/[slug]/login` | School Login Redirect | Redirects to `/login?school=<slug>` (if school is `TRIAL`/`ACTIVE`) |
| `/[slug]/result-lookup` | School Result Redirect | Redirects to `/result-lookup?school=<slug>` |
| `/s/[slug]/*` | Legacy Redirects | Redirects `/s/[slug]` → `/[slug]`, `/s/[slug]/login` → `/[slug]/login`, `/s/[slug]/result-lookup` → `/[slug]/result-lookup` |

### Super Admin Console (`/super-admin/*`)
| Route | Purpose | Key Inputs & Buttons |
| --- | --- | --- |
| `/super-admin` | Entry redirect | Redirects to `/super-admin/dashboard` |
| `/super-admin/dashboard` | Platform Overview | KPI stats, **Pending School Approvals** (`Approve` / `Reject`), **Pending Package Upgrades & Renewals** (`Approve` / `Reject`), Recent Schools table |
| `/super-admin/schools` | Tenant Management | Search/status filter, manual `Approve` / `Reject` / `Suspend` / `Activate`, `Plan Tier`, `Max Students`, `Max Teachers`, `Public Listing` toggle |
| `/super-admin/users` | Platform Users | Search/role filter across all tenant admins, headteachers, teachers, and super admins |

### School Admin Portal (`/admin/*` or `/<slug>/admin/*`)
| Route | Purpose | Key Inputs & Buttons |
| --- | --- | --- |
| `/admin` | Entry redirect | Redirects to `/admin/dashboard` |
| `/admin/dashboard` | School KPIs | Student/staff/class/exam/fee summaries, attendance snapshots, recent notices |
| `/admin/school-setup` | School Profile & Branding | `Name`, `EIIN`, `Slug`, `Address`, `Phone`, `Email`, `Website`, `Principal`, `Motto`, `Established Year`, `Public Directory` toggle, `Logo` upload |
| `/admin/study-year` | Academic Years | Create study year (`Name`, `Start Date`, `End Date`), `Set Current` |
| `/admin/carousel` | Homepage Slides | Upload slide image (`JPEG/PNG/WebP/GIF < 5MB`), `Title`, `Paragraph`, `Order`, `Edit`, `Delete` |
| `/admin/classes` | Classes & Sections | Add/edit/soft-delete `Class`; add/edit/soft-delete `Section` per class |
| `/admin/subjects` | Subjects | Add/edit/delete `Subject` mapped to a class |
| `/admin/students` | Student Directory | Search/filter, `Enroll Student` (auto-generates `STU-YYYY-XXXX` & default password), `Bulk CSV Import`, `Edit`, `Photo Upload`, `Soft Delete` |
| `/admin/renew-students` | Class Promotion | Filter unrenewed students, select target `Class`/`Section`/`Study Year`, `Renew Selected` |
| `/admin/old-students` | Archived / Deleted Students | Search soft-deleted students, `Restore` |
| `/admin/teachers` | Staff Management | Search/role filter, `Add Staff` (`Full Name`, `Phone`, `Google Email`, `Role`), `Edit`, `Soft Delete` |
| `/admin/assign-teachers` | Subject Allocation | Assign `Teacher` → `Class` + `Section` + `Subject` (`Add` / `Remove`) |
| `/admin/routine` | Class Timetable | `Class`, `Section`, `Day of Week`, `Start Time`, `End Time`, `Subject`, `Teacher`, conflict validation |
| `/admin/exam-grade` | Exam Types & Grading | Manage `ExamType` (`Midterm`, `Final`, etc.) and `GradeSystem` (`GPA` / `CGPA` / `TOTAL_MARK`) rules (`Letter`, `Min`, `Max`, `GPA`) |
| `/admin/exams` | Exam Management | Create `Exam` (`Name`, `Date`, `Class`, `Exam Type`), toggle `Published` / `Unpublished` |
| `/admin/result-making` | Tabulation & Merit Rank | Filter `Class`, `Section`, `Exam`, `Grade System` → computed totals, percentages, GPA, `Merit Rank`, printable marksheet |
| `/admin/fees` | Fee Invoicing | Create single or class-wide `FeeInvoice` (`Title`, `Amount`, `Due Date`), `Mark Paid` / `Delete`, printable payment receipt |
| `/admin/notices` | Notice Board | Create/edit/delete `Notice` (`Title`, `Body`, `Target Role`: `ALL`, `STAFF`, `TEACHER`, `STUDENT`) |

### Headteacher Portal (`/headteacher/*` or `/<slug>/headteacher/*`)
| Route | Purpose |
| --- | --- |
| `/headteacher/dashboard` | School attendance rate, teacher check-ins, pending leave count, recent notices + editable profile |
| `/headteacher/attendance` | 30-day student & teacher attendance analytics dashboard |
| `/headteacher/leave` | Review teacher leave requests (`Approve` / `Reject` with leave balance tracking) |
| `/headteacher/results` & `/headteacher/results/[studentId]` | Search students and inspect/print detailed exam report cards |
| `/headteacher/teachers` | View campus teachers & subject assignments |
| `/headteacher/notices` | Publish and manage school notices |

### Teacher Portal (`/teacher/*` or `/<slug>/teacher/*`)
| Route | Purpose |
| --- | --- |
| `/teacher/dashboard` | Assigned classes count, today's schedule, check-in status, pending leave, profile editor |
| `/teacher/attendance` | Mark/update `PRESENT` / `ABSENT` / `LATE` for assigned classes (audit logged) |
| `/teacher/check-in` | Daily teacher self-attendance check-in |
| `/teacher/exam-marks` | Enter/edit exam marks for assigned subjects (audit logged) |
| `/teacher/routine` | View personal weekly teaching schedule |
| `/teacher/leave` | Submit (`Start Date`, `End Date`, `Reason`) and cancel `PENDING` leave applications |
| `/teacher/notices` | View `ALL`, `STAFF`, and `TEACHER` notices |

### Student (`/student/*`) & Parent (`/parent/*`) Portals
| Route | Purpose |
| --- | --- |
| `/student/dashboard` | Monthly attendance %, published GPA summary, pending fees, today's schedule, editable `Phone` & `Address` |
| `/student/attendance` | Month-filtered attendance calendar & status breakdown |
| `/student/results` | Published exam results, grades, GPA, printable report card |
| `/student/fees` | Paid vs. pending fee invoices & printable receipts |
| `/student/routine` | Weekly class timetable |
| `/student/notices` | `ALL` and `STUDENT` announcements |
| `/parent/dashboard` | Switch between all linked children (matched by verified guardian phone), view marks, attendance, routine, and fees |
| `/parent/notices` | School notices for linked children |

---

## API Routes Summary (69 Endpoints)

- **Health:** `GET /api`
- **SaaS & Onboarding:** `GET/POST /api/saas/buyer-auth`, `GET /api/saas/check-slug`, `POST /api/saas/onboarding`, `GET/POST /api/saas/account`, `POST /api/saas/upgrade`
- **Auth:** `POST /api/auth/google/callback`, `POST /api/auth/admin/check-email`, `POST /api/auth/admin/register`, `POST /api/auth/staff/login`, `POST /api/auth/staff/verify-email`, `POST /api/auth/staff/register`, `POST /api/auth/student/login`, `POST /api/auth/student/change-password`, `POST /api/auth/parent/login`, `POST /api/auth/signout`
- **Public:** `GET /api/public/school`, `GET /api/public/classes`, `GET /api/public/carousel`, `POST /api/result-lookup`
- **Super Admin (`/api/super-admin/*`):** `dashboard`, `schools`, `schools/[id]`, `users`
- **Admin (`/api/admin/*`):** `dashboard`, `school`, `school/logo`, `study-year`, `carousel`, `carousel/[id]`, `classes`, `classes/[id]`, `sections`, `sections/[id]`, `subjects`, `subjects/[id]`, `students`, `students/[id]`, `students/import`, `students/renew`, `students/old`, `students/old/[id]`, `teachers`, `teachers/[id]`, `teachers/all`, `teacher-assignments`, `routine`, `routine/[id]`, `exam-types`, `grade-systems`, `exams`, `result-making`, `fees`, `fees/[id]`, `notices`, `notices/[id]`
- **Headteacher (`/api/headteacher/*`):** `dashboard`, `me`, `attendance/dashboard`, `leave`, `leave/[id]/approve`, `notices`, `notices/[id]`, `results`, `results/[studentId]`, `teachers`
- **Teacher (`/api/teacher/*`):** `dashboard`, `me`, `assignments`, `attendance`, `attendance/self`, `exams`, `exam-marks`, `leave`, `notices`, `routine`
- **Student (`/api/student/*`):** `dashboard`, `me`, `attendance`, `results`, `fees`, `notices`, `routine`
- **Parent (`/api/parent/*`):** `students`, `student/[studentId]`, `notices`
- **Uploads:** `POST /api/upload/photo`

---

## Database & Supabase Setup

1. **Install & configure environment variables:**
   Copy `.env.example` to `.env.local` and set:
   - `DATABASE_URL` (use Supabase Pooler URL for serverless/Vercel)
   - `SESSION_SECRET` (strong random secret for HS256 JWT cookies)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only — never prefix with `NEXT_PUBLIC_`)
   - Optional: `RESEND_API_KEY`, `EMAIL_FROM`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

2. **Push schema / Run Supabase SQL migrations:**
   Run the SQL files in Supabase Dashboard → **SQL Editor** in order if upgrading an existing DB:
   - [`prisma/migrations/multi_tenant_saas.sql`](prisma/migrations/multi_tenant_saas.sql)
   - [`prisma/migrations/saas_approval_flow.sql`](prisma/migrations/saas_approval_flow.sql)
   - [`supabase/migrations/saas_buyer_dashboard.sql`](supabase/migrations/saas_buyer_dashboard.sql)

   Or initialize a fresh database with Prisma:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

3. **Configure Supabase Auth Redirect URLs:**
   In **Supabase Dashboard → Authentication → URL Configuration**, add wildcard Redirect URLs:
   - `http://localhost:3000/**`
   - `https://<your-vercel-domain>/**`

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server (`http://localhost:3000`) |
| `npm run build` | Run `prisma generate && next build --webpack` for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run Node unit tests (`tests/core.test.ts`) |
| `npm run test:e2e` | Run Microsoft Playwright E2E suite (`tests/e2e/*.spec.ts`) |
| `npm run format` | Format codebase with Prettier |
