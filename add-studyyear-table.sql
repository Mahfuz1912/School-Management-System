CREATE TABLE IF NOT EXISTS "StudyYear" (
  "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "name" TEXT NOT NULL,
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "isCurrent" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "StudyYear_name_key" ON "StudyYear"("name");
CREATE INDEX IF NOT EXISTS "StudyYear_isCurrent_idx" ON "StudyYear"("isCurrent");
