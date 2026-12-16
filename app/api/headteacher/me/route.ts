import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["HEADTEACHER"]);
  if (!auth.ok) return auth.response;
  const session = auth.session;

  try {
    const user = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Headteacher not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      fullName: user.fullName ?? user.googleEmail ?? "Headteacher",
      email: user.googleEmail,
      phone: user.phone,
      photoUrl: user.photoUrl,
      dateOfBirth: user.dateOfBirth,
      address: user.address,
      role: user.role,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error("GET /api/headteacher/me:", error);
    return NextResponse.json(
      { error: "Failed to fetch headteacher profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireActiveStaffSession(await getSession(), ["HEADTEACHER"]);
  if (!auth.ok) return auth.response;
  const session = auth.session;

  try {
    const body = await request.json();
    const { fullName, phone, dateOfBirth, address } = body as {
      fullName?: string;
      phone?: string;
      dateOfBirth?: string;
      address?: string;
    };

    const data: Record<string, unknown> = {};
    if (fullName !== undefined) data.fullName = fullName || null;
    if (phone !== undefined) data.phone = phone || null;
    if (dateOfBirth !== undefined)
      data.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
    if (address !== undefined) data.address = address || null;

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Headteacher not found" },
        { status: 404 },
      );
    }

    const updated = await prisma.user.update({
      where: { id: session.userId },
      data,
    });

    return NextResponse.json({
      fullName: updated.fullName ?? updated.googleEmail ?? "Headteacher",
      email: updated.googleEmail,
      phone: updated.phone,
      photoUrl: updated.photoUrl,
      dateOfBirth: updated.dateOfBirth,
      address: updated.address,
      role: updated.role,
      createdAt: updated.createdAt,
    });
  } catch (error) {
    console.error("PATCH /api/headteacher/me:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 },
    );
  }
}
