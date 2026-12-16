-- SaaS Buyer Dashboard & Package Purchase History Migration
-- Run this in Supabase SQL Editor (safe & idempotent).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PurchaseType') THEN
    CREATE TYPE "PurchaseType" AS ENUM ('NEW_SCHOOL', 'UPGRADE', 'RENEWAL');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PurchaseStatus') THEN
    CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
  END IF;
END $$;

ALTER TABLE "School"
  ADD COLUMN IF NOT EXISTS "ownerUserId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'School_ownerUserId_fkey'
  ) THEN
    ALTER TABLE "School"
      ADD CONSTRAINT "School_ownerUserId_fkey"
      FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "School_ownerUserId_idx" ON "School"("ownerUserId");

CREATE TABLE IF NOT EXISTS "SchoolPurchase" (
  "id" TEXT NOT NULL,
  "buyerUserId" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "planTier" "PlanTier" NOT NULL,
  "billingCycle" TEXT NOT NULL DEFAULT 'MONTHLY',
  "amount" INTEGER NOT NULL DEFAULT 0,
  "paymentNote" TEXT,
  "purchaseType" "PurchaseType" NOT NULL DEFAULT 'NEW_SCHOOL',
  "status" "PurchaseStatus" NOT NULL DEFAULT 'PENDING',
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SchoolPurchase_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SchoolPurchase_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SchoolPurchase_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "SchoolPurchase_buyerUserId_idx" ON "SchoolPurchase"("buyerUserId");
CREATE INDEX IF NOT EXISTS "SchoolPurchase_schoolId_idx" ON "SchoolPurchase"("schoolId");
CREATE INDEX IF NOT EXISTS "SchoolPurchase_status_idx" ON "SchoolPurchase"("status");

-- Backfill ownerUserId for existing schools from their ADMIN user
UPDATE "School" s
SET "ownerUserId" = u."id"
FROM "User" u
WHERE u."schoolId" = s."id"
  AND u."role" = 'ADMIN'
  AND u."deletedAt" IS NULL
  AND s."ownerUserId" IS NULL;

-- Backfill initial SchoolPurchase history for existing schools that have none
INSERT INTO "SchoolPurchase" (
  "id", "buyerUserId", "schoolId", "planTier", "billingCycle", "amount",
  "paymentNote", "purchaseType", "status", "approvedAt", "createdAt"
)
SELECT
  'pur_' || s."id",
  s."ownerUserId",
  s."id",
  COALESCE(s."requestedPlan", s."planTier"),
  COALESCE(s."billingCycle", 'MONTHLY'),
  COALESCE(s."monthlyPrice", 0),
  s."paymentNote",
  'NEW_SCHOOL'::"PurchaseType",
  CASE
    WHEN s."status" IN ('ACTIVE', 'TRIAL') THEN 'APPROVED'::"PurchaseStatus"
    WHEN s."status" = 'REJECTED' THEN 'REJECTED'::"PurchaseStatus"
    ELSE 'PENDING'::"PurchaseStatus"
  END,
  s."approvedAt",
  s."createdAt"
FROM "School" s
WHERE s."ownerUserId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "SchoolPurchase" sp WHERE sp."schoolId" = s."id"
  );
