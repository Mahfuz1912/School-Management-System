-- Add ExamType table
CREATE TABLE IF NOT EXISTS "ExamType" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExamType_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ExamType_name_key" ON "ExamType"("name");

-- Add GradeSystem table
CREATE TABLE IF NOT EXISTS "GradeSystem" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GradeSystem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GradeSystem_type_key" ON "GradeSystem"("type");

-- Add GradeRule table
CREATE TABLE IF NOT EXISTS "GradeRule" (
  "id" TEXT NOT NULL,
  "gradeSystemId" TEXT NOT NULL,
  "letter" TEXT NOT NULL,
  "minMarks" DOUBLE PRECISION NOT NULL,
  "maxMarks" DOUBLE PRECISION NOT NULL,
  "gpaPoints" DOUBLE PRECISION,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GradeRule_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GradeRule_gradeSystemId_fkey" FOREIGN KEY ("gradeSystemId")
    REFERENCES "GradeSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "GradeRule_gradeSystemId_letter_key" ON "GradeRule"("gradeSystemId", "letter");
CREATE INDEX IF NOT EXISTS "GradeRule_gradeSystemId_idx" ON "GradeRule"("gradeSystemId");

-- Add examTypeId column to Exam table
ALTER TABLE "Exam" ADD COLUMN "examTypeId" TEXT;
ALTER TABLE "Exam" ADD CONSTRAINT "Exam_examTypeId_fkey"
  FOREIGN KEY ("examTypeId") REFERENCES "ExamType"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "Exam_examTypeId_idx" ON "Exam"("examTypeId");
