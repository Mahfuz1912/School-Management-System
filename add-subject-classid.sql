-- Add classId to Subject table so subjects are per-class
-- First drop the old unique constraint on name alone
ALTER TABLE "Subject" DROP CONSTRAINT IF EXISTS "Subject_name_key";

-- Add classId column (nullable initially for existing data)
ALTER TABLE "Subject" ADD COLUMN "classId" TEXT;

-- For any existing subjects without a classId, assign them to first class (fallback)
-- In production you'd handle this manually. Here we just set a default.
UPDATE "Subject" SET "classId" = (SELECT "id" FROM "Class" LIMIT 1) WHERE "classId" IS NULL;

-- Make classId NOT NULL
ALTER TABLE "Subject" ALTER COLUMN "classId" SET NOT NULL;

-- Add FK constraint
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add new composite unique constraint
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_name_classId_key" UNIQUE ("name", "classId");
