import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [
      totalSchools,
      pendingSchools,
      trialSchools,
      activeSchools,
      suspendedSchools,
      totalStudents,
      totalStaff,
      pendingApprovals,
      pendingPurchases,
      recentSchools,
    ] = await Promise.all([
      prisma.school.count(),
      prisma.school.count({ where: { status: "PENDING" } }),
      prisma.school.count({ where: { status: "TRIAL" } }),
      prisma.school.count({ where: { status: "ACTIVE" } }),
      prisma.school.count({ where: { status: "SUSPENDED" } }),
      prisma.student.count({ where: { deletedAt: null } }),
      prisma.user.count({
        where: {
          deletedAt: null,
          role: { in: ["ADMIN", "HEADTEACHER", "TEACHER"] },
        },
      }),
      prisma.school.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "desc" },
        include: {
          users: {
            where: { role: "ADMIN", deletedAt: null },
            select: { fullName: true, googleEmail: true },
            take: 1,
          },
        },
      }),
      prisma.schoolPurchase.findMany({
        where: {
          status: "PENDING",
          purchaseType: { in: ["UPGRADE", "RENEWAL"] },
        },
        orderBy: { createdAt: "desc" },
        include: {
          school: { select: { id: true, name: true, slug: true, eiin: true } },
          buyer: { select: { fullName: true, googleEmail: true } },
        },
      }),
      prisma.school.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          _count: {
            select: {
              students: { where: { deletedAt: null } },
              users: { where: { deletedAt: null } },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalSchools,
        pendingSchools,
        trialSchools,
        activeSchools,
        suspendedSchools,
        totalStudents,
        totalStaff,
      },
      pendingApprovals: pendingApprovals.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        eiin: s.eiin,
        requestedPlan: s.requestedPlan ?? s.planTier,
        billingCycle: s.billingCycle,
        monthlyPrice: s.monthlyPrice,
        paymentNote: s.paymentNote,
        createdAt: s.createdAt,
        buyerName: s.users[0]?.fullName ?? null,
        buyerEmail: s.users[0]?.googleEmail ?? s.email ?? null,
      })),
      pendingPurchases: pendingPurchases.map((p) => ({
        id: p.id,
        schoolId: p.school.id,
        schoolName: p.school.name,
        schoolSlug: p.school.slug,
        schoolEiin: p.school.eiin,
        planTier: p.planTier,
        billingCycle: p.billingCycle,
        amount: p.amount,
        purchaseType: p.purchaseType,
        paymentNote: p.paymentNote,
        createdAt: p.createdAt,
        buyerName: p.buyer.fullName,
        buyerEmail: p.buyer.googleEmail,
      })),
      recentSchools: recentSchools.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        eiin: s.eiin,
        status: s.status,
        planTier: s.planTier,
        monthlyPrice: s.monthlyPrice,
        maxStudents: s.maxStudents,
        maxTeachers: s.maxTeachers,
        trialEndsAt: s.trialEndsAt,
        createdAt: s.createdAt,
        studentCount: s._count.students,
        staffCount: s._count.users,
      })),
    });
  } catch (error) {
    console.error("GET /api/super-admin/dashboard:", error);
    return NextResponse.json(
      { error: "Failed to load platform metrics" },
      { status: 500 },
    );
  }
}
