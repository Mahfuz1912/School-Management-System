ALTER TABLE "Student" DROP CONSTRAINT IF EXISTS "Student_studyYearId_fkey";
DROP INDEX IF EXISTS "Student_studyYearId_idx";
ALTER TABLE "Student" RENAME COLUMN "studyYearId" TO "yearId";
ALTER TABLE "Student"
  ADD CONSTRAINT "Student_yearId_fkey"
  FOREIGN KEY ("yearId") REFERENCES "StudyYear"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "Student_yearId_idx" ON "Student"("yearId");
