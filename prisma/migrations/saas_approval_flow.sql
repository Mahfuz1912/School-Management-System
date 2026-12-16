-- =============================================================================
-- SaaS Package Pricing & Super Admin Approval Migration SQL
-- Run this in Supabase SQL Editor after multi_tenant_saas.sql
-- =============================================================================

ALTER TYPE "SchoolStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "SchoolStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

BEGIN;

ALTER TABLE "School"
  ADD COLUMN IF NOT EXISTS "requestedPlan" "PlanTier",
  ADD COLUMN IF NOT EXISTS "billingCycle" TEXT NOT NULL DEFAULT 'MONTHLY',
  ADD COLUMN IF NOT EXISTS "monthlyPrice" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "paymentNote" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);

COMMIT;
