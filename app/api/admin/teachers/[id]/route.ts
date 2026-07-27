import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const VALID_ROLES = ["ADMIN", "HEADTEACHER", "TEACHER"] as const;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const teacher = await prisma.user.findFirst({
      where: { id, deletedAt: null },
    });

    if (!teacher) {
      return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
    }

    return NextResponse.json(teacher);
  } catch (error) {
    console.error("GET /api/admin/teachers/[id]:", error);
    return NextResponse.json(
      { error: "Failed to fetch teacher" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { fullName, phone, googleEmail, role } = body as {
      fullName?: string;
      phone?: string;
      googleEmail?: string;
      role?: string;
    };

    const data: Record<string, unknown> = {};

    if (fullName !== undefined) data.fullName = fullName.trim() || null;
    if (phone !== undefined) data.phone = phone.trim() || null;
    if (googleEmail !== undefined) data.googleEmail = googleEmail.trim() || null;
    if (role !== undefined) {
      if (!(VALID_ROLES as readonly string[]).includes(role)) {
        return NextResponse.json(
          { error: "Role must be ADMIN, HEADTEACHER, or TEACHER" },
          { status: 400 },
        );
      }
      data.role = role;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 },
      );
    }

    if (googleEmail && googleEmail.trim()) {
      const existing = await prisma.user.findFirst({
        where: { googleEmail: googleEmail.trim(), deletedAt: null, id: { not: id } },
      });
      if (existing) {
        return NextResponse.json(
          { error: "A user with this email already exists" },
          { status: 409 },
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/admin/teachers/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update teacher" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    await prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/teachers/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete teacher" },
      { status: 500 },
    );
  }
}
