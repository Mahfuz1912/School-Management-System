import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const school = await prisma.school.findFirst();
    return NextResponse.json(school ?? null);
  } catch (error) {
    console.error("GET /api/admin/school:", error);
    return NextResponse.json(
      { error: "Failed to fetch school" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      name,
      eiin,
      address,
      logoUrl,
      phone,
      email,
      website,
      principalName,
      motto,
      establishedYear,
    } = body as {
      name?: string;
      eiin?: string;
      address?: string;
      logoUrl?: string;
      phone?: string;
      email?: string;
      website?: string;
      principalName?: string;
      motto?: string;
      establishedYear?: number;
    };

    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name;
    if (eiin !== undefined) data.eiin = eiin;
    if (address !== undefined) data.address = address;
    if (logoUrl !== undefined) data.logoUrl = logoUrl || null;
    if (phone !== undefined) data.phone = phone || null;
    if (email !== undefined) data.email = email || null;
    if (website !== undefined) data.website = website || null;
    if (principalName !== undefined) data.principalName = principalName || null;
    if (motto !== undefined) data.motto = motto || null;
    if (establishedYear !== undefined)
      data.establishedYear = establishedYear || null;

    const existing = await prisma.school.findFirst();

    if (existing) {
      const updated = await prisma.school.update({
        where: { id: existing.id },
        data,
      });
      return NextResponse.json(updated);
    }

    const created = await prisma.school.create({
      data: {
        name: name ?? "New School",
        eiin: "EIIN-PLACEHOLDER",
        address: address ?? "",
        ...data,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("PUT /api/admin/school:", error);
    return NextResponse.json(
      { error: "Failed to update school" },
      { status: 500 },
    );
  }
}
