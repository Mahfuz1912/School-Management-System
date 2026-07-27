ALTER TABLE "Student" ADD COLUMN "classRoll" INTEGER;
ALTER TABLE "Student" ADD COLUMN "renewed" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "Student_renewed_idx" ON "Student"("renewed");
CREATE INDEX IF NOT EXISTS "Student_classRoll_idx" ON "Student"("classRoll");
