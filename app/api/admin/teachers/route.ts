import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const VALID_ROLES = ["ADMIN", "HEADTEACHER", "TEACHER"] as const;

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );
    const search = searchParams.get("search") ?? undefined;
    const role = searchParams.get("role") ?? undefined;

    const where = {
      deletedAt: null,
      ...(role
        ? { role: role as (typeof VALID_ROLES)[number] }
        : { role: { in: [...VALID_ROLES] as (typeof VALID_ROLES)[number][] } }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" as const } },
          { googleEmail: { contains: search, mode: "insensitive" as const } },
          { phone: { contains: search, mode: "insensitive" as const } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fullName: true,
          phone: true,
          googleEmail: true,
          role: true,
          passwordHash: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    // Strip passwordHash, expose registered boolean
    const safeData = data.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      phone: u.phone,
      googleEmail: u.googleEmail,
      role: u.role,
      registered: !!u.passwordHash,
    }));

    return NextResponse.json({
      data: safeData,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/teachers:", error);
    return NextResponse.json(
      { error: "Failed to fetch teachers" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { fullName, phone, googleEmail, role } = body as {
      fullName: string;
      phone: string;
      googleEmail: string;
      role: string;
    };

    if (!fullName?.trim() || !phone?.trim() || !googleEmail?.trim() || !role) {
      return NextResponse.json(
        { error: "Name, phone, email, and role are required" },
        { status: 400 },
      );
    }

    if (!(VALID_ROLES as readonly string[]).includes(role)) {
      return NextResponse.json(
        { error: "Role must be ADMIN, HEADTEACHER, or TEACHER" },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findFirst({
      where: { googleEmail: googleEmail.trim(), deletedAt: null },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 },
      );
    }

    const created = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        googleEmail: googleEmail.trim(),
        role: role as (typeof VALID_ROLES)[number],
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/teachers:", error);
    return NextResponse.json(
      { error: "Failed to create teacher" },
      { status: 500 },
    );
  }
}
