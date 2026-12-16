import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug")?.trim().toLowerCase();
    const schoolId = request.nextUrl.searchParams.get("schoolId")?.trim();

    if (!slug && !schoolId) {
      return NextResponse.json([]);
    }

    const slides = await prisma.carouselSlide.findMany({
      where: schoolId ? { schoolId } : { school: { slug } },
      orderBy: { order: "asc" },
    });
    return NextResponse.json(slides);
  } catch (error) {
    console.error("GET /api/public/carousel:", error);
    return NextResponse.json(
      { error: "Failed to fetch carousel" },
      { status: 500 },
    );
  }
}
