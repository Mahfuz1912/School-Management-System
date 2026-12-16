-- =============================================================================
-- Multi-Tenant SaaS Migration SQL for PostgreSQL / Supabase
-- Run this safely in Supabase SQL Editor if migrating an existing single-school DB.
-- =============================================================================

-- 1. Create / extend enums OUTSIDE transaction so PostgreSQL commits them immediately
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';

DO $$ BEGIN
  CREATE TYPE "SchoolStatus" AS ENUM ('PENDING', 'TRIAL', 'ACTIVE', 'SUSPENDED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "SchoolStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "SchoolStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

DO $$ BEGIN
  CREATE TYPE "PlanTier" AS ENUM ('TRIAL', 'BASIC', 'PRO', 'ENTERPRISE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

BEGIN;

-- 2. Extend School table
ALTER TABLE "School"
  ADD COLUMN IF NOT EXISTS "slug" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "SchoolStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "planTier" "PlanTier" NOT NULL DEFAULT 'PRO',
  ADD COLUMN IF NOT EXISTS "requestedPlan" "PlanTier",
  ADD COLUMN IF NOT EXISTS "billingCycle" TEXT NOT NULL DEFAULT 'MONTHLY',
  ADD COLUMN IF NOT EXISTS "monthlyPrice" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "paymentNote" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "maxStudents" INTEGER NOT NULL DEFAULT 150,
  ADD COLUMN IF NOT EXISTS "maxTeachers" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "isPublicListed" BOOLEAN NOT NULL DEFAULT true;

-- Backfill slug on existing School rows using sanitized name + eiin
UPDATE "School"
SET "slug" = LOWER(REGEXP_REPLACE(COALESCE(NULLIF("eiin", ''), 'school-' || LEFT("id", 6)), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE "slug" IS NULL;

ALTER TABLE "School" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "School_slug_key" ON "School"("slug");
CREATE INDEX IF NOT EXISTS "School_status_idx" ON "School"("status");

-- 3. Add nullable schoolId to tenant tables & backfill with first existing School id
DO $$
DECLARE
  default_school_id TEXT;
BEGIN
  SELECT "id" INTO default_school_id FROM "School" ORDER BY "createdAt" ASC LIMIT 1;

  ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  IF default_school_id IS NOT NULL THEN
    UPDATE "User" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL AND "role"::text <> 'SUPER_ADMIN';
  END IF;

  ALTER TABLE "StudyYear" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Class" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Section" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Subject" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "TeacherSubjectClass" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Attendance" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "TeacherAttendance" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Exam" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "ExamType" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "GradeSystem" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "ExamMark" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "ClassRoutine" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "Notice" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "FeeInvoice" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "LeaveApplication" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "AttendanceLog" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "ExamMarkLog" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;
  ALTER TABLE "CarouselSlide" ADD COLUMN IF NOT EXISTS "schoolId" TEXT;

  IF default_school_id IS NOT NULL THEN
    UPDATE "StudyYear" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Student" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Class" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Section" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Subject" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "TeacherSubjectClass" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Attendance" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "TeacherAttendance" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Exam" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "ExamType" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "GradeSystem" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "ExamMark" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "ClassRoutine" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "Notice" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "FeeInvoice" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "LeaveApplication" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "AttendanceLog" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "ExamMarkLog" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
    UPDATE "CarouselSlide" SET "schoolId" = default_school_id WHERE "schoolId" IS NULL;
  END IF;
END $$;

-- 4. Enforce NOT NULL (except User.schoolId which is nullable for SUPER_ADMIN)
ALTER TABLE "StudyYear" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Student" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Class" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Section" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Subject" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "TeacherSubjectClass" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Attendance" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "TeacherAttendance" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Exam" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "ExamType" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "GradeSystem" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "ExamMark" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "ClassRoutine" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "Notice" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "FeeInvoice" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "LeaveApplication" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "AttendanceLog" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "ExamMarkLog" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "CarouselSlide" ALTER COLUMN "schoolId" SET NOT NULL;

-- 5. Replace global unique constraints with tenant-scoped composite uniques
ALTER TABLE "StudyYear" DROP CONSTRAINT IF EXISTS "StudyYear_name_key";
ALTER TABLE "Student" DROP CONSTRAINT IF EXISTS "Student_studentIdNumber_key";
ALTER TABLE "Class" DROP CONSTRAINT IF EXISTS "Class_name_key";
ALTER TABLE "ExamType" DROP CONSTRAINT IF EXISTS "ExamType_name_key";
ALTER TABLE "GradeSystem" DROP CONSTRAINT IF EXISTS "GradeSystem_type_key";
ALTER TABLE "FeeInvoice" DROP CONSTRAINT IF EXISTS "FeeInvoice_receiptNo_key";

DROP INDEX IF EXISTS "StudyYear_name_key";
DROP INDEX IF EXISTS "Student_studentIdNumber_key";
DROP INDEX IF EXISTS "Class_name_key";
DROP INDEX IF EXISTS "ExamType_name_key";
DROP INDEX IF EXISTS "GradeSystem_type_key";
DROP INDEX IF EXISTS "FeeInvoice_receiptNo_key";

CREATE UNIQUE INDEX IF NOT EXISTS "StudyYear_schoolId_name_key" ON "StudyYear"("schoolId", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "Student_schoolId_studentIdNumber_key" ON "Student"("schoolId", "studentIdNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "Class_schoolId_name_key" ON "Class"("schoolId", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "ExamType_schoolId_name_key" ON "ExamType"("schoolId", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "GradeSystem_schoolId_type_key" ON "GradeSystem"("schoolId", "type");
CREATE UNIQUE INDEX IF NOT EXISTS "FeeInvoice_schoolId_receiptNo_key" ON "FeeInvoice"("schoolId", "receiptNo");

-- 6. Tenant foreign keys & indexes (matching Prisma schema)
CREATE INDEX IF NOT EXISTS "User_schoolId_idx" ON "User"("schoolId");
CREATE INDEX IF NOT EXISTS "StudyYear_schoolId_idx" ON "StudyYear"("schoolId");
CREATE INDEX IF NOT EXISTS "Student_schoolId_idx" ON "Student"("schoolId");
CREATE INDEX IF NOT EXISTS "Class_schoolId_idx" ON "Class"("schoolId");
CREATE INDEX IF NOT EXISTS "Section_schoolId_idx" ON "Section"("schoolId");
CREATE INDEX IF NOT EXISTS "Subject_schoolId_idx" ON "Subject"("schoolId");
CREATE INDEX IF NOT EXISTS "TeacherSubjectClass_schoolId_idx" ON "TeacherSubjectClass"("schoolId");
CREATE INDEX IF NOT EXISTS "Attendance_schoolId_idx" ON "Attendance"("schoolId");
CREATE INDEX IF NOT EXISTS "TeacherAttendance_schoolId_idx" ON "TeacherAttendance"("schoolId");
CREATE INDEX IF NOT EXISTS "Exam_schoolId_idx" ON "Exam"("schoolId");
CREATE INDEX IF NOT EXISTS "ExamType_schoolId_idx" ON "ExamType"("schoolId");
CREATE INDEX IF NOT EXISTS "GradeSystem_schoolId_idx" ON "GradeSystem"("schoolId");
CREATE INDEX IF NOT EXISTS "ExamMark_schoolId_idx" ON "ExamMark"("schoolId");
CREATE INDEX IF NOT EXISTS "ClassRoutine_schoolId_idx" ON "ClassRoutine"("schoolId");
CREATE INDEX IF NOT EXISTS "Notice_schoolId_createdAt_idx" ON "Notice"("schoolId", "createdAt");
CREATE INDEX IF NOT EXISTS "FeeInvoice_schoolId_idx" ON "FeeInvoice"("schoolId");
CREATE INDEX IF NOT EXISTS "LeaveApplication_schoolId_idx" ON "LeaveApplication"("schoolId");
CREATE INDEX IF NOT EXISTS "AttendanceLog_schoolId_idx" ON "AttendanceLog"("schoolId");
CREATE INDEX IF NOT EXISTS "ExamMarkLog_schoolId_idx" ON "ExamMarkLog"("schoolId");
CREATE INDEX IF NOT EXISTS "CarouselSlide_schoolId_order_idx" ON "CarouselSlide"("schoolId", "order");

COMMIT;
