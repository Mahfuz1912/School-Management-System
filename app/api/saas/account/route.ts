import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSessionCookie, getSession, type SessionPayload } from "@/lib/auth";
import { isSchoolAccessible } from "@/lib/tenant";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.authType !== "staff" || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        googleEmail: true,
        schoolId: true,
        createdAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 401 });
    }

    const [schools, purchases] = await Promise.all([
      prisma.school.findMany({
        where: {
          OR: [
            { ownerUserId: user.id },
            ...(user.schoolId ? [{ id: user.schoolId }] : []),
          ],
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          slug: true,
          name: true,
          eiin: true,
          status: true,
          planTier: true,
          requestedPlan: true,
          billingCycle: true,
          monthlyPrice: true,
          maxStudents: true,
          maxTeachers: true,
          trialEndsAt: true,
          approvedAt: true,
          createdAt: true,
          _count: {
            select: {
              students: { where: { deletedAt: null } },
              users: { where: { deletedAt: null } },
            },
          },
        },
      }),
      prisma.schoolPurchase.findMany({
        where: { buyerUserId: user.id },
        orderBy: { createdAt: "desc" },
        include: {
          school: {
            select: { id: true, name: true, slug: true, eiin: true },
          },
        },
      }),
    ]);

    const approvedPurchases = purchases.filter((p) => p.status === "APPROVED");
    const totalSpent = approvedPurchases.reduce((sum, p) => sum + p.amount, 0);
    const totalPurchases = purchases.length;
    const activeSchoolsCount = schools.filter(
      (s) => s.status === "ACTIVE" || s.status === "TRIAL",
    ).length;
    const pendingPurchasesCount = purchases.filter(
      (p) => p.status === "PENDING",
    ).length;

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.googleEmail,
        createdAt: user.createdAt,
      },
      summary: {
        totalSpent,
        totalPurchases,
        approvedPurchasesCount: approvedPurchases.length,
        activeSchoolsCount,
        pendingPurchasesCount,
      },
      schools: schools.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        eiin: s.eiin,
        status: s.status,
        planTier: s.planTier,
        requestedPlan: s.requestedPlan,
        billingCycle: s.billingCycle,
        monthlyPrice: s.monthlyPrice,
        maxStudents: s.maxStudents,
        maxTeachers: s.maxTeachers,
        trialEndsAt: s.trialEndsAt,
        approvedAt: s.approvedAt,
        createdAt: s.createdAt,
        studentCount: s._count.students,
        staffCount: s._count.users,
      })),
      purchases: purchases.map((p) => ({
        id: p.id,
        schoolId: p.schoolId,
        schoolName: p.school.name,
        schoolSlug: p.school.slug,
        schoolEiin: p.school.eiin,
        planTier: p.planTier,
        billingCycle: p.billingCycle,
        amount: p.amount,
        paymentNote: p.paymentNote,
        purchaseType: p.purchaseType,
        status: p.status,
        approvedAt: p.approvedAt,
        createdAt: p.createdAt,
      })),
    });
  } catch (error) {
    console.error("GET /api/saas/account:", error);
    return NextResponse.json(
      { error: "Failed to load buyer account" },
      { status: 500 },
    );
  }
}

const switchSchoolSchema = z.object({
  schoolId: z.string().min(1, "School ID is required"),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.authType !== "staff" || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = switchSchoolSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid school ID" },
        { status: 400 },
      );
    }

    const user = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: { id: true, schoolId: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 401 });
    }

    const school = await prisma.school.findFirst({
      where: {
        id: parsed.data.schoolId,
        OR: [
          { ownerUserId: user.id },
          ...(user.schoolId ? [{ id: user.schoolId }] : []),
        ],
      },
      select: { id: true, slug: true, status: true, trialEndsAt: true },
    });

    if (!school) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    const access = isSchoolAccessible(school);
    if (!access.ok) {
      return NextResponse.json({ error: access.reason }, { status: 403 });
    }

    if (user.schoolId !== school.id) {
      await prisma.user.update({
        where: { id: user.id },
        data: { schoolId: school.id },
      });
    }

    const updatedSession: SessionPayload = {
      userId: user.id,
      role: "ADMIN",
      authType: "staff",
      schoolId: school.id,
      schoolSlug: school.slug,
    };
    await createSessionCookie(updatedSession);

    return NextResponse.json({
      success: true,
      redirect: `/${school.slug}/admin/dashboard`,
    });
  } catch (error) {
    console.error("POST /api/saas/account:", error);
    return NextResponse.json(
      { error: "Failed to switch school" },
      { status: 500 },
    );
  }
}
