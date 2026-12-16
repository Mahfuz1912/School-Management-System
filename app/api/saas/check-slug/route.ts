import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isReservedSlug, sanitizeSlug } from "@/lib/tenant";

export async function GET(request: NextRequest) {
  try {
    const rawSlug = request.nextUrl.searchParams.get("slug") ?? "";
    const rawEiin = request.nextUrl.searchParams.get("eiin") ?? "";

    const slug = sanitizeSlug(rawSlug);
    let slugAvailable = false;
    let slugReason: string | null = null;

    if (rawSlug) {
      if (slug.length < 3) {
        slugReason = "Slug must be at least 3 characters";
      } else if (isReservedSlug(slug)) {
        slugReason = "This URL slug is reserved";
      } else {
        const existing = await prisma.school.findUnique({
          where: { slug },
          select: { id: true },
        });
        slugAvailable = !existing;
        if (existing) slugReason = "This school URL is already taken";
      }
    }

    let eiinAvailable = true;
    if (rawEiin.trim()) {
      const existingEiin = await prisma.school.findUnique({
        where: { eiin: rawEiin.trim() },
        select: { id: true },
      });
      eiinAvailable = !existingEiin;
    }

    return NextResponse.json({
      slug,
      slugAvailable,
      slugReason,
      eiinAvailable,
    });
  } catch (error) {
    console.error("GET /api/saas/check-slug:", error);
    return NextResponse.json(
      { error: "Failed to check availability" },
      { status: 500 },
    );
  }
}
