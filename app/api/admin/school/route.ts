import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  sanitizeSlug,
  isReservedSlug,
  requireActiveStaffSession,
} from "@/lib/tenant";
import { isSafeHttpUrl } from "@/lib/utils";

export async function GET() {
  const auth = await requireActiveStaffSession(await getSession(), ["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const school = await prisma.school.findUnique({
      where: { id: auth.schoolId },
    });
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
  const auth = await requireActiveStaffSession(await getSession(), ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const schoolId = auth.schoolId;

  try {
    const body = await request.json();
    const {
      name,
      eiin,
      slug,
      address,
      logoUrl,
      phone,
      email,
      website,
      principalName,
      motto,
      establishedYear,
      isPublicListed,
    } = body as {
      name?: string;
      eiin?: string;
      slug?: string;
      address?: string;
      logoUrl?: string;
      phone?: string;
      email?: string;
      website?: string;
      principalName?: string;
      motto?: string;
      establishedYear?: number;
      isPublicListed?: boolean;
    };

    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name.trim();
    if (eiin !== undefined) {
      const cleanedEiin = eiin.trim();
      if (!cleanedEiin) {
        return NextResponse.json(
          { error: "EIIN / School code cannot be empty" },
          { status: 400 },
        );
      }
      const dupEiin = await prisma.school.findFirst({
        where: { eiin: cleanedEiin, id: { not: schoolId } },
        select: { id: true },
      });
      if (dupEiin) {
        return NextResponse.json(
          { error: "A school with this EIIN already exists" },
          { status: 409 },
        );
      }
      data.eiin = cleanedEiin;
    }
    if (slug !== undefined) {
      const cleaned = sanitizeSlug(slug);
      if (!cleaned || cleaned.length < 3 || isReservedSlug(cleaned)) {
        return NextResponse.json(
          { error: "Invalid or reserved school URL slug" },
          { status: 400 },
        );
      }
      const dupSlug = await prisma.school.findFirst({
        where: { slug: cleaned, id: { not: schoolId } },
        select: { id: true },
      });
      if (dupSlug) {
        return NextResponse.json(
          { error: "This school URL slug is already taken" },
          { status: 409 },
        );
      }
      data.slug = cleaned;
    }
    if (address !== undefined) data.address = address.trim();
    if (logoUrl !== undefined) {
      if (logoUrl && !isSafeHttpUrl(logoUrl)) {
        return NextResponse.json({ error: "Invalid logo URL" }, { status: 400 });
      }
      data.logoUrl = logoUrl || null;
    }
    if (phone !== undefined) data.phone = phone || null;
    if (email !== undefined) data.email = email || null;
    if (website !== undefined) {
      if (website && !isSafeHttpUrl(website)) {
        return NextResponse.json(
          { error: "Website must start with http:// or https://" },
          { status: 400 },
        );
      }
      data.website = website || null;
    }
    if (principalName !== undefined) data.principalName = principalName || null;
    if (motto !== undefined) data.motto = motto || null;
    if (establishedYear !== undefined)
      data.establishedYear = establishedYear || null;
    if (isPublicListed !== undefined) data.isPublicListed = isPublicListed;

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/school:", error);
    return NextResponse.json(
      { error: "Failed to update school" },
      { status: 500 },
    );
  }
}
