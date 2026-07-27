-- Add personal profile fields to User table
ALTER TABLE "User" ADD COLUMN "fullName"   TEXT;
ALTER TABLE "User" ADD COLUMN "phone"      TEXT;
ALTER TABLE "User" ADD COLUMN "photoUrl"   TEXT;
ALTER TABLE "User" ADD COLUMN "dateOfBirth" TIMESTAMPTZ;
ALTER TABLE "User" ADD COLUMN "address"    TEXT;

-- Add personal detail fields to Student table
ALTER TABLE "Student" ADD COLUMN "fatherName"  TEXT;
ALTER TABLE "Student" ADD COLUMN "motherName"  TEXT;
ALTER TABLE "Student" ADD COLUMN "dateOfBirth" TIMESTAMPTZ;
ALTER TABLE "Student" ADD COLUMN "bloodGroup"  TEXT;
ALTER TABLE "Student" ADD COLUMN "gender"      TEXT;
ALTER TABLE "Student" ADD COLUMN "phone"       TEXT;
ALTER TABLE "Student" ADD COLUMN "address"     TEXT;
ALTER TABLE "Student" ADD COLUMN "photoUrl"    TEXT;
