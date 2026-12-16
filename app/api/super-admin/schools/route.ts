import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isReservedSlug, sanitizeSlug } from "@/lib/tenant";

const createSchoolSchema = z.object({
  name: z.string().trim().min(2).max(120),
  eiin: z.string().trim().min(2).max(40),
  slug: z.string().trim().min(2).max(48).optional(),
  address: z.string().trim().min(2).max(250),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().optional().nullable(),
  planTier: z.enum(["TRIAL", "BASIC", "PRO", "ENTERPRISE"]).default("TRIAL"),
  status: z.enum(["TRIAL", "ACTIVE", "SUSPENDED"]).default("TRIAL"),
  maxStudents: z.coerce.number().int().min(10).max(50000).default(150),
  maxTeachers: z.coerce.number().int().min(1).max(5000).default(25),
  adminEmail: z.string().trim().email(),
  adminName: z.string().trim().min(1).max(100).optional(),
  adminPassword: z.string().min(6).optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() || "";
    const status = request.nextUrl.searchParams.get("status")?.trim() || "";

    const schools = await prisma.school.findMany({
      where: {
        ...(status &&
        ["PENDING", "TRIAL", "ACTIVE", "SUSPENDED", "REJECTED"].includes(status)
          ? {
              status: status as
                | "PENDING"
                | "TRIAL"
                | "ACTIVE"
                | "SUSPENDED"
                | "REJECTED",
            }
          : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
                { eiin: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        users: {
          where: { role: "ADMIN", deletedAt: null },
          select: { id: true, fullName: true, googleEmail: true },
          take: 1,
        },
        _count: {
          select: {
            students: { where: { deletedAt: null } },
            users: {
              where: {
                deletedAt: null,
                role: { in: ["HEADTEACHER", "TEACHER"] },
              },
            },
          },
        },
      },
    });

    return NextResponse.json(
      schools.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        eiin: s.eiin,
        address: s.address,
        status: s.status,
        planTier: s.planTier,
        requestedPlan: s.requestedPlan,
        billingCycle: s.billingCycle,
        monthlyPrice: s.monthlyPrice,
        paymentNote: s.paymentNote,
        approvedAt: s.approvedAt,
        maxStudents: s.maxStudents,
        maxTeachers: s.maxTeachers,
        trialEndsAt: s.trialEndsAt,
        isPublicListed: s.isPublicListed,
        createdAt: s.createdAt,
        studentCount: s._count.students,
        teacherCount: s._count.users,
        admin: s.users[0] ?? null,
      })),
    );
  } catch (error) {
    console.error("GET /api/super-admin/schools:", error);
    return NextResponse.json(
      { error: "Failed to load schools" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const slug = sanitizeSlug(d.slug || d.name);
    if (!slug || slug.length < 3 || isReservedSlug(slug)) {
      return NextResponse.json(
        { error: "Invalid or reserved school slug" },
        { status: 400 },
      );
    }

    const [dupSlug, dupEiin, dupAdmin] = await Promise.all([
      prisma.school.findUnique({ where: { slug }, select: { id: true } }),
      prisma.school.findUnique({ where: { eiin: d.eiin }, select: { id: true } }),
      prisma.user.findFirst({
        where: { googleEmail: { equals: d.adminEmail, mode: "insensitive" } },
        select: { id: true },
      }),
    ]);

    if (dupSlug) {
      return NextResponse.json(
        { error: "Slug is already in use" },
        { status: 409 },
      );
    }
    if (dupEiin) {
      return NextResponse.json(
        { error: "EIIN is already registered" },
        { status: 409 },
      );
    }
    if (dupAdmin) {
      return NextResponse.json(
        { error: "Admin email is already registered" },
        { status: 409 },
      );
    }

    const passwordHash = d.adminPassword
      ? await bcrypt.hash(d.adminPassword, 12)
      : null;
    const trialEndsAt =
      d.status === "TRIAL"
        ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        : null;

    const created = await prisma.$transaction(async (tx) => {
      const school = await tx.school.create({
        data: {
          slug,
          name: d.name,
          eiin: d.eiin,
          address: d.address,
          phone: d.phone ?? null,
          email: d.email ?? null,
          status: d.status,
          planTier: d.planTier,
          maxStudents: d.maxStudents,
          maxTeachers: d.maxTeachers,
          trialEndsAt,
        },
      });

      await tx.user.create({
        data: {
          schoolId: school.id,
          role: "ADMIN",
          googleEmail: d.adminEmail,
          fullName: d.adminName ?? null,
          passwordHash,
        },
      });

      const currentYear = new Date().getUTCFullYear();
      await tx.studyYear.create({
        data: {
          schoolId: school.id,
          name: String(currentYear),
          startDate: new Date(Date.UTC(currentYear, 0, 1)),
          endDate: new Date(Date.UTC(currentYear, 11, 31)),
          isCurrent: true,
        },
      });

      await tx.gradeSystem.create({
        data: {
          schoolId: school.id,
          type: "GPA",
          rules: {
            create: [
              { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: 5.0 },
              { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: 4.0 },
              { letter: "A-", minMarks: 60, maxMarks: 69.99, gpaPoints: 3.5 },
              { letter: "B", minMarks: 50, maxMarks: 59.99, gpaPoints: 3.0 },
              { letter: "C", minMarks: 40, maxMarks: 49.99, gpaPoints: 2.0 },
              { letter: "D", minMarks: 33, maxMarks: 39.99, gpaPoints: 1.0 },
              { letter: "F", minMarks: 0, maxMarks: 32.99, gpaPoints: 0.0 },
            ],
          },
        },
      });

      return school;
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/super-admin/schools:", error);
    return NextResponse.json(
      { error: "Failed to create school" },
      { status: 500 },
    );
  }
}
