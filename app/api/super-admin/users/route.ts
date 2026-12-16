import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { omitPasswordHash } from "@/lib/utils";

const createSuperAdminSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(1).max(100),
  password: z.string().min(6),
});

export async function GET() {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        role: { in: ["SUPER_ADMIN", "ADMIN"] },
      },
      include: {
        school: { select: { id: true, name: true, slug: true, status: true } },
      },
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json(users.map(omitPasswordHash));
  } catch (error) {
    console.error("GET /api/super-admin/users:", error);
    return NextResponse.json(
      { error: "Failed to load platform users" },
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
    const parsed = createSuperAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const exists = await prisma.user.findFirst({
      where: {
        googleEmail: { equals: parsed.data.email, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json(
        { error: "This email is already registered" },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({
      data: {
        schoolId: null,
        role: "SUPER_ADMIN",
        googleEmail: parsed.data.email,
        fullName: parsed.data.fullName,
        passwordHash,
      },
    });

    return NextResponse.json(omitPasswordHash(user), { status: 201 });
  } catch (error) {
    console.error("POST /api/super-admin/users:", error);
    return NextResponse.json(
      { error: "Failed to create super admin" },
      { status: 500 },
    );
  }
}
